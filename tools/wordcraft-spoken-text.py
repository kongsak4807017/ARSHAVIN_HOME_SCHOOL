"""Deterministic spoken forms for Wordcraft's reviewed Thai number contexts.

Pure standard-library code: no speech client, network, audio, or file writes.
Display text and the ``lang|text`` lookup key are retained byte-for-byte.

Scope: nonnegative cardinal quantities up to 999,999, explicit 24-hour clocks,
and the curriculum labels AI, 5R, A and B. Written Thai math operators and
units are retained. Ambiguous IDs, ranges, fractions and decimals are rejected
for review instead of being guessed. English text is unchanged.

Number reading follows the Royal Society's units-one / เอ็ด convention:
https://www.orst.go.th/iwfm_list.asp?i=0040002104011001/63ERK0020019$@0001
Hours followed by minutes use the primary-school นาฬิกา / นาที convention:
https://dltv.ac.th/teachplan/episode/65549

These are text-reading rules, not evidence that any synthesized voice has
passed a human pronunciation review. Bump VERSION when a spoken form changes.
"""
import hashlib
import json
import re

VERSION = "th-spoken-v1"
DIGITS = "0123456789๐๑๒๓๔๕๖๗๘๙"
THAI_DIGITS = str.maketrans("๐๑๒๓๔๕๖๗๘๙", "0123456789")
WORDS = ("ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า")
PLACES = ("", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน")
ACRONYMS = {"AI": "เอไอ", "A": "เอ", "B": "บี"}
_TOKEN = re.compile(
    rf"(?P<five_r>(?<![A-Za-z0-9๐-๙_])[5๕]\s*R(?![A-Za-z0-9๐-๙_]))"
    rf"|(?P<clock>[{DIGITS}]{{1,2}}\s*:\s*[{DIGITS}]{{2}}(?![{DIGITS}]))"
    r"|(?P<acronym>(?<![A-Za-z0-9๐-๙_])(?:AI|A|B)(?![A-Za-z0-9๐-๙_]))"
    rf"|(?P<number>[{DIGITS}]+)"
)
_CLOCK = re.compile(rf"([{DIGITS}]{{1,2}})\s*:\s*([{DIGITS}]{{2}})")
_CLOCK_CUE = re.compile(r"(?:เวลา|ประชุม)\s*$")
_SYMBOL_MATH = re.compile(rf"[{DIGITS}]\s*[+\-−–—×÷*/=<>]\s*[{DIGITS}]")


class UnsupportedSpokenText(ValueError):
    """An unreviewed numeric format must be resolved before synthesis."""


def thai_cardinal(number):
    """Read a quantity as Thai words, never as a string of digit names."""
    if type(number) is not int:
        raise TypeError("Thai cardinal requires an integer")
    if not 0 <= number <= 999_999:
        raise UnsupportedSpokenText("Reviewed Thai cardinal range is 0..999999")
    if number == 0:
        return WORDS[0]
    result = []
    for place in range(5, -1, -1):
        digit = number // (10 ** place) % 10
        if not digit:
            continue
        if place == 1:
            result.append(("" if digit == 1 else "ยี่" if digit == 2 else WORDS[digit]) + "สิบ")
        elif place == 0:
            result.append("เอ็ด" if digit == 1 and number > 1 else WORDS[digit])
        else:
            result.append(WORDS[digit] + PLACES[place])
    return "".join(result)


def thai_clock(value):
    """Read HH:MM explicitly in 24-hour notation; zero minutes are omitted."""
    match = _CLOCK.fullmatch(value) if isinstance(value, str) else None
    if not match:
        raise UnsupportedSpokenText("Expected an explicit HH:MM clock")
    hour, minute = (int(part.translate(THAI_DIGITS)) for part in match.groups())
    if hour > 23 or minute > 59:
        raise UnsupportedSpokenText("Clock hour/minute is outside 00:00..23:59")
    return thai_cardinal(hour) + "นาฬิกา" + (" " + thai_cardinal(minute) + "นาที" if minute else "")


def _integer_context(text, match):
    start, end = match.span()
    left, right = text[start - 1:start] if start else "", text[end:end + 1]
    if (left and (left.isascii() and (left.isalnum() or left == "_") or left in "+-−–—/:") or
            right and (right.isascii() and (right.isalnum() or right == "_") or right in "/:")):
        raise UnsupportedSpokenText("Unreviewed number/identifier context: " + text)
    if (left in (".", ",") and start >= 2 and text[start - 2] in DIGITS or
            right in (".", ",") and end + 1 < len(text) and text[end + 1] in DIGITS):
        raise UnsupportedSpokenText("Decimals/grouped digits need an explicit reading rule: " + text)
    value = match.group().translate(THAI_DIGITS)
    if len(value) > 1 and value.startswith("0"):
        raise UnsupportedSpokenText("Leading-zero identifiers are not cardinal quantities: " + text)
    return thai_cardinal(int(value))


def _terminal_text(text):
    # Match the existing builder exactly, preserving unchanged cache entries.
    return text if text[-1] in ".!?。ฯ" else text + "."


def prepare_spoken_text(lang, text):
    """Return original identity, spoken input and auditable transformation data.

    ``spokenText`` excludes the builder's terminal full stop; ``synthesisText``
    is the exact string to submit to the normal speech client. No answer,
    definition, or explanatory words are inserted into a learning prompt.
    """
    if lang not in ("th", "en") or not isinstance(text, str) or not text.strip():
        raise ValueError("Expected nonempty Thai or English curriculum text")
    changes = []
    if lang == "th":
        if _SYMBOL_MATH.search(text):
            raise UnsupportedSpokenText("Use reviewed written Thai math operators: " + text)

        def replace(match):
            kind, source = match.lastgroup, match.group()
            if kind == "clock":
                if not (_CLOCK_CUE.search(text[:match.start()]) or text.strip() == source):
                    raise UnsupportedSpokenText("Colon notation needs an explicit clock context: " + text)
                spoken = thai_clock(source)
            elif kind == "number":
                spoken = _integer_context(text, match)
            elif kind == "five_r":
                spoken = "ห้า อาร์"
            else:
                spoken = ACRONYMS[source]
            changes.append({"kind": kind, "source": source, "spoken": spoken,
                            "start": match.start(), "end": match.end()})
            # Clear boundaries also separate AI/5R from a following Thai word
            # in source strings assembled from adjacent reading chunks.
            return " " + spoken + " "

        spoken = _TOKEN.sub(replace, text)
        if changes:
            spoken = re.sub(r"\s+", " ", spoken).strip()
        else:
            spoken = text
    else:
        spoken = text
    return {"key": lang + "|" + text, "lang": lang, "text": text,
            "spokenText": spoken, "synthesisText": _terminal_text(spoken),
            "normalizationVersion": VERSION, "normalized": spoken != text,
            "normalizationRules": list(dict.fromkeys(change["kind"] for change in changes)),
            "normalizationChanges": changes, "humanPronunciationReviewed": False}


def normalize_spoken_text(lang, text):
    """Convenience wrapper for callers that only need the spoken words."""
    return prepare_spoken_text(lang, text)["spokenText"]


def cache_token(prepared, voice, rate="-8%", pitch="+0Hz"):
    """Reuse unchanged clips; changed spoken input gets a distinct 24-hex token.

    The legacy identity is retained only when the actual request text matches
    the previous builder and pitch is its original +0Hz. A normalized clip is
    keyed by its exact spoken request, original lookup key, version and voice
    settings. Changing the displayed key never aliases another lesson's clip.
    """
    if not all(isinstance(value, str) and value for value in (voice, rate, pitch)):
        raise ValueError("Voice, rate and pitch must be nonempty strings")
    if (prepared["spokenText"] == prepared["text"] and
            prepared["synthesisText"] == _terminal_text(prepared["text"]) and pitch == "+0Hz"):
        identity = prepared["key"] + "|" + voice + "|" + rate
    else:
        identity = json.dumps(["wordcraft-spoken-input-v1", prepared["normalizationVersion"],
                               prepared["key"], prepared["synthesisText"], voice, rate, pitch],
                              ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(identity.encode("utf-8")).hexdigest()[:24]
