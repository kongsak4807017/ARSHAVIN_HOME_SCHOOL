"""Build static teaching audio with the unmodified, pinned edge-tts client.

Only public curriculum text is submitted. Access denials stop the build; the
script never changes client authentication or service fingerprints. Numeric
audio checks are not a human pronunciation review.
"""
import argparse
import asyncio
import hashlib
import json
import pathlib
from datetime import datetime, timezone

import edge_tts
from edge_tts.exceptions import ConnectionClosedBeforeAudio
from mutagen.mp3 import MP3

ROOT = pathlib.Path(__file__).resolve().parents[1]
VOICES = {"th": "th-TH-PremwadeeNeural", "en": "en-US-AriaNeural"}
RATE = "-8%"
PROBE = [
    {"lang": "th", "text": text} for text in
    ["กา", "ปลา", "กล้วย", "กรอบ", "ขวา", "หมา", "หนู", "เหนื่อย", "ฉันขอน้ำหน่อย"]
] + [{"lang": "en", "text": text} for text in
     ["cat", "pig", "hen", "log", "Please help me.", "I would like some water."]]


async def build(args):
    rows = PROBE if args.probe else json.loads((ROOT / args.corpus).read_text(encoding="utf-8"))
    output = ROOT / ("qa/speech-natural-probe" if args.probe else "wordcraft/speech-natural")
    output.mkdir(parents=True, exist_ok=True)
    voices = {voice["ShortName"] for voice in await edge_tts.list_voices()}
    if not set(VOICES.values()) <= voices:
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
        key = lang + "|" + text
        token = hashlib.sha256((key + "|" + VOICES[lang] + "|" + RATE).encode()).hexdigest()[:24]
        target = output / lang / (token + ".mp3")
        target.parent.mkdir(parents=True, exist_ok=True)
        async with semaphore:
            if failed.is_set():
                raise RuntimeError("Speech build stopped after a service error")
            try:
                generated = not target.exists()
                if generated:
                    spoken_text = text if text[-1] in ".!?。ฯ" else text + "."
                    # The client owns the supported service protocol. Do not patch it.
                    temporary = target.with_suffix('.partial')
                    for attempt in range(2):
                        try:
                            await edge_tts.Communicate(spoken_text, VOICES[lang], rate=RATE, pitch="+0Hz").save(str(temporary))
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
                record = {"key": key, "lang": lang, "text": text, "voice": VOICES[lang],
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
    meta = {"schemaVersion": 2, "engine": "edge-tts", "clientVersion": "7.4.2", "voices": VOICES,
            "rate": RATE, "pitch": "+0Hz", "recordings": len(records),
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
