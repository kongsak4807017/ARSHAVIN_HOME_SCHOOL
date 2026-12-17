"""Decode and measure the complete generated pack; not a pronunciation test.

Requires ffmpeg and numpy. Reads public teaching assets only. The summary is
kept separate from the generator's provenance records.
"""
import concurrent.futures
import hashlib
import importlib.util
import json
import pathlib
import re
import subprocess

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[1]
_spoken_spec = importlib.util.spec_from_file_location("wordcraft_spoken_text", ROOT / "tools/wordcraft-spoken-text.py")
spoken_helper = importlib.util.module_from_spec(_spoken_spec)
_spoken_spec.loader.exec_module(spoken_helper)
PACK = ROOT / "wordcraft/speech-natural"
rows = json.loads((PACK / "audit.json").read_text(encoding="utf-8"))
corpus = json.loads((ROOT / "tools/wordcraft-speech-corpus.json").read_text(encoding="utf-8"))
expected = {row["lang"] + "|" + row["text"] for row in corpus}
if len(rows) != len(expected) or {row["key"] for row in rows} != expected:
    raise ValueError("The audio pack does not match the complete public speech corpus")

meta = json.loads((PACK / "meta.json").read_text(encoding="utf-8"))
manifest_text = (ROOT / "wordcraft/speech-manifest.js").read_text(encoding="utf-8")
manifest_match = re.fullmatch(r"window\.WORDCRAFT_SPEECH_META = (.*);\nwindow\.WORDCRAFT_SPEECH = ([\s\S]*);\n?", manifest_text)
if not manifest_match:
    raise ValueError("Unexpected speech manifest format")
manifest_meta = json.loads(manifest_match[1])
manifest = json.loads(manifest_match[2])
if manifest_meta != meta or manifest != {row["key"]: row["path"] for row in rows}:
    raise ValueError("Runtime speech manifest differs from audited recordings")
if meta.get("schemaVersion") != 2 or meta.get("engine") != "edge-tts" or meta.get("recordings") != len(rows):
    raise ValueError("Speech pack identity/count metadata is invalid")
actual_voices = {lang: sorted({row["voice"] for row in rows if row["lang"] == lang}) for lang in ("th", "en")}
assignments = {row["path"]: row["voice"] for row in rows if row["voice"] != meta["voices"][row["lang"]]}
if meta.get("voicesUsed") != actual_voices or meta.get("voiceAssignments") != assignments:
    raise ValueError("Runtime per-recording voice attribution does not match synthesis provenance")


def inspect(row):
    allowed_voices = {"th": {"th-TH-PremwadeeNeural", "th-TH-NiwatNeural"}, "en": {"en-US-AriaNeural"}}
    if row["voice"] not in allowed_voices.get(row["lang"], set()):
        raise ValueError("Unapproved or wrong-language voice: " + row["key"])
    prepared = spoken_helper.prepare_spoken_text(row["lang"], row["text"])
    token = spoken_helper.cache_token(prepared, row["voice"], "-8%", "+0Hz")
    for field in ("key", "spokenText", "synthesisText", "normalizationVersion", "normalizationRules", "normalizationChanges"):
        if row.get(field) != prepared[field]:
            raise ValueError("Spoken input/provenance mismatch: " + row["key"] + " / " + field)
    if row["path"] != f"speech-natural/{row['lang']}/{token}.mp3" or row["sampleRate"] != 24000:
        raise ValueError("Language, voice or format metadata mismatch: " + row["key"])
    path = ROOT / "wordcraft" / row["path"]
    data = path.read_bytes()
    if len(data) != row["bytes"] or hashlib.sha256(data).hexdigest() != row["sha256"]:
        raise ValueError("Audio integrity mismatch: " + row["key"])
    decoded = subprocess.check_output([
        "ffmpeg", "-v", "error", "-threads", "1", "-i", str(path),
        "-f", "f32le", "-ac", "1", "-ar", "24000", "-"
    ], timeout=20)
    samples = np.frombuffer(decoded, dtype=np.float32)
    if not len(samples) or not np.isfinite(samples).all():
        raise ValueError("Empty or invalid audio: " + row["key"])
    peak = float(np.abs(samples).max())
    rms = float(np.sqrt(np.mean(np.square(samples, dtype=np.float64))))
    active = np.flatnonzero(np.abs(samples) > max(.01, peak * .025))
    active_ms = float((active[-1] - active[0] + 1) / 24) if len(active) else 0
    if peak < .01 or rms < .001 or active_ms < 80:
        raise ValueError("Unexpectedly quiet/short waveform: " + row["key"])
    if peak > 1.0001:
        raise ValueError("Out-of-range audio amplitude: " + row["key"])
    return {"key": row["key"], "durationSeconds": len(samples) / 24000,
            "activeMilliseconds": round(active_ms, 2), "peak": round(peak, 6),
            "rms": round(rms, 6)}


with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    measurements = list(pool.map(inspect, rows))
summary = {
    "passed": True,
    "filesDecoded": len(measurements),
    "textLanguageAndSHA256Validated": True,
    "runtimeManifestAndVoiceAssignmentsValidated": True,
    "voicesUsed": actual_voices,
    "nonEmptyFiniteWaveforms": len(measurements),
    "sampleRate": 24000,
    "spokenTextRulesValidated": spoken_helper.VERSION,
    "normalizedReadings": sum(bool(row["normalizationChanges"]) for row in rows),
    "minimumActiveMilliseconds": min(row["activeMilliseconds"] for row in measurements),
    "maximumPeak": max(row["peak"] for row in measurements),
    "minimumRMS": min(row["rms"] for row in measurements),
    "totalDurationSeconds": round(sum(row["durationSeconds"] for row in measurements), 2),
    "examples": [row for row in measurements if row["key"] in
                 ["en|cat", "en|pig", "en|hen", "en|log", "th|กา", "th|ปลา", "th|หนู", "th|เหนื่อย"]],
    "humanPronunciationReviewed": False,
    "scope": "Signal and integrity checks only; not a human listening or pronunciation assessment."
}
target = ROOT / "qa/wordcraft-daily/audio-signal-report.json"
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps(summary, ensure_ascii=False, indent=2))
