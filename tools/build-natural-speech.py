"""Build static teaching audio with the unmodified, pinned edge-tts client.

Only public curriculum text is submitted. Access denials stop the build; the
script never changes client authentication or service fingerprints. Numeric
audio checks are not a human pronunciation review.
"""
import argparse
import asyncio
import hashlib
import importlib.util
import json
import pathlib
from datetime import datetime, timezone

import edge_tts
from edge_tts.exceptions import ConnectionClosedBeforeAudio
from mutagen.mp3 import MP3

ROOT = pathlib.Path(__file__).resolve().parents[1]
_spoken_spec = importlib.util.spec_from_file_location("wordcraft_spoken_text", ROOT / "tools/wordcraft-spoken-text.py")
spoken_helper = importlib.util.module_from_spec(_spoken_spec)
_spoken_spec.loader.exec_module(spoken_helper)
VOICES = {"th": "th-TH-PremwadeeNeural", "en": "en-US-AriaNeural"}
NEW_VOICES = {"th": "th-TH-NiwatNeural", "en": VOICES["en"]}
RATE = "-8%"
PROBE = [
    {"lang": "th", "text": text} for text in
    ["กา", "ปลา", "กล้วย", "กรอบ", "ขวา", "หมา", "หนู", "เหนื่อย", "ฉันขอน้ำหน่อย",
     "4 หน่วย", "6 ชั่วโมง", "12 หน่วย", "นอนเวลา 20:30", "ตามหลัก 5R", "AI",
     "ทำไมเราควรล้างมือก่อนกินอาหาร"]
] + [{"lang": "en", "text": text} for text in
     ["cat", "pig", "hen", "log", "Please help me.", "I would like some water."]]


async def build(args):
    rows = PROBE if args.probe else json.loads((ROOT / args.corpus).read_text(encoding="utf-8"))
    output = ROOT / ("qa/speech-natural-probe" if args.probe else "wordcraft/speech-natural")
    output.mkdir(parents=True, exist_ok=True)
    voices = {voice["ShortName"] for voice in await edge_tts.list_voices()}
    if not set(NEW_VOICES.values()) <= voices:
        raise RuntimeError("Required Thai and English voices are unavailable")
    # Keep bulk synthesis serial and leave space between requests. A closed
    # connection must reduce service pressure, never increase retry volume.
    semaphore = asyncio.Semaphore(1)
    failed = asyncio.Event()
    records = []
    recovery_budget = 3

    async def one(row):
        nonlocal recovery_budget
        lang, text = row["lang"], row["text"]
        if lang not in VOICES or not isinstance(text, str) or not text.strip():
            raise ValueError("Invalid speech corpus entry")
        prepared = spoken_helper.prepare_spoken_text(lang, text)
        key = prepared["key"]
        # Preserve existing reviewed-provenance recordings. New Thai lesson
        # clips use the normally listed alternate Thai voice; no protocol,
        # network identity or authentication changes are made.
        voice = NEW_VOICES[lang]
        token = spoken_helper.cache_token(prepared, voice, RATE, "+0Hz")
        target = output / lang / (token + ".mp3")
        if not args.probe:
            for previous_voice in dict.fromkeys([VOICES[lang], NEW_VOICES[lang]]):
                previous_token = spoken_helper.cache_token(prepared, previous_voice, RATE, "+0Hz")
                previous = output / lang / (previous_token + ".mp3")
                if previous.exists() and previous.stat().st_size >= 1500:
                    voice, target = previous_voice, previous
                    break
        target.parent.mkdir(parents=True, exist_ok=True)
        async with semaphore:
            if failed.is_set():
                raise RuntimeError("Speech build stopped after a service error")
            try:
                generated = not target.exists()
                if generated:
                    spoken_text = prepared["synthesisText"]
                    # The client owns the supported service protocol. Do not patch it.
                    temporary = target.with_suffix('.partial')
                    for attempt in range(2):
                        try:
                            await edge_tts.Communicate(spoken_text, voice, rate=RATE, pitch="+0Hz").save(str(temporary))
                            info = MP3(temporary).info
                            if info.length < .35 or temporary.stat().st_size < 1500:
                                raise RuntimeError('Unexpectedly short recording for ' + key)
                            temporary.replace(target)
                            break
                        except (ConnectionClosedBeforeAudio, asyncio.TimeoutError):
                            temporary.unlink(missing_ok=True)
                            if attempt or recovery_budget <= 0:
                                raise
                            recovery_budget -= 1
                            print('Temporary connection closure; one delayed retry for ' + key, flush=True)
                            await asyncio.sleep(45)
                        except Exception:
                            temporary.unlink(missing_ok=True)
                            raise
                info = MP3(target).info
                duration = info.length
                data = target.read_bytes()
                if duration < .35 or len(data) < 1500:
                    raise RuntimeError("Unexpectedly short or empty recording for " + key)
                record = {"key": key, "lang": lang, "text": text, "voice": voice,
                          "spokenText": prepared["spokenText"], "synthesisText": prepared["synthesisText"],
                          "normalizationVersion": prepared["normalizationVersion"],
                          "normalizationRules": prepared["normalizationRules"],
                          "normalizationChanges": prepared["normalizationChanges"],
                          "path": "speech-natural/" + lang + "/" + target.name,
                          "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
                          "durationSeconds": round(duration, 4),
                          "sampleRate": info.sample_rate,
                          "humanPronunciationReviewed": False}
                records.append(record)
                if len(records) % 50 == 0 or args.probe:
                    print(f"Built {len(records)}/{len(rows)}: {key}", flush=True)
                if generated:
                    await asyncio.sleep(1)
            except Exception:
                failed.set()
                if target.exists() and target.stat().st_size < 1500:
                    target.unlink()
                raise

    try:
        await asyncio.gather(*(one(row) for row in rows))
    finally:
        (output / "audit.json").write_text(json.dumps(sorted(records, key=lambda r: r["key"]),
            ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if len(records) != len(rows) or len({r["key"] for r in records}) != len(rows):
        raise RuntimeError("Incomplete or duplicate speech corpus")
    default_voices = NEW_VOICES if args.probe else VOICES
    meta = {"schemaVersion": 2, "engine": "edge-tts", "clientVersion": "7.4.2", "voices": default_voices,
            "voicesUsed": {lang: sorted({r["voice"] for r in records if r["lang"] == lang}) for lang in VOICES},
            "voiceAssignments": {r["path"]: r["voice"] for r in records if r["voice"] != default_voices[r["lang"]]},
            "rate": RATE, "pitch": "+0Hz", "recordings": len(records), "spokenTextRules": spoken_helper.VERSION,
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "humanPronunciationReviewed": False}
    (output / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if not args.probe:
        manifest = {r["key"]: r["path"] for r in sorted(records, key=lambda r: r["key"])}
        (ROOT / "wordcraft/speech-manifest.js").write_text(
            "window.WORDCRAFT_SPEECH_META = " + json.dumps(meta, ensure_ascii=False) + ";\n" +
            "window.WORDCRAFT_SPEECH = " + json.dumps(manifest, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    print(f"Completed {len(records)} recordings; human pronunciation review remains pending.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--probe", action="store_true")
    parser.add_argument("--corpus", default="tools/wordcraft-speech-corpus.json")
    asyncio.run(build(parser.parse_args()))
