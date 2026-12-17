# Natural speech pack — Wordcraft 1.2

This pack synthesizes the project's public Thai and English learning text with
Microsoft neural text-to-speech voices through the unmodified `edge-tts` 7.4.2
client. It contains computer-generated speech, not recordings of a teacher.

- Thai voice: `th-TH-PremwadeeNeural`
- English voice: `en-US-AriaNeural`
- Generation: rate `-8%`, pitch `+0Hz`
- Format: MP3, mono, 24 kHz
- Generator: `tools/build-natural-speech.py`
- Exact corpus: `tools/wordcraft-speech-corpus.json`
- File hashes, durations, voice assignments and sample rates: `audit.json`
- Client documentation: https://github.com/rany2/edge-tts
- Pinned release: https://pypi.org/project/edge-tts/7.4.2/

The library license applies to the client code; it is not presented as a license
for Microsoft's service or generated speech. No model weights or credentials
are included in the website.

Numeric and browser checks verify valid audio, exact language/text mappings,
complete local files, playback and fallback behavior. They do not establish
human pronunciation review. Metadata deliberately records
`humanPronunciationReviewed: false`. The game offers replay, a separate device
voice, and a visible written model whenever the child cannot understand audio.

The previous MMS pack in `speech/` is retired. Version 1.2 neither selects it as
a fallback nor installs it into the new offline cache.
