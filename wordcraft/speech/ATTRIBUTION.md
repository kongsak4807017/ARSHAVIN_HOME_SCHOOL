# Speech asset attribution

These files are synthetic speech generated for ARSHAVIN WORDCRAFT, a personal home education game. No microphone recording or voice cloning was used.

## Models and source licenses

The generators are Meta / Facebook Massively Multilingual Speech (MMS) VITS text-to-speech models by Vineel Pratap et al. The model cards license the models under Creative Commons Attribution–NonCommercial 4.0 International (CC BY-NC 4.0).

- License: https://creativecommons.org/licenses/by-nc/4.0/
- Research: Pratap et al. (2023), Scaling Speech Technology to 1,000+ Languages, https://arxiv.org/abs/2305.13516
- Model: https://huggingface.co/facebook/mms-tts-tha — revision `fcecc37a91566f4a36ba6c6c8aa39830ff6daa9d`
- Model: https://huggingface.co/facebook/mms-tts-eng — revision `c71de0fe7204c83f1c10820a7d696d0b450048ba`

## Use and modifications

This audio pack is prepared for personal, noncommercial home education. It does not claim that the synthesized outputs are public domain or provide a blanket commercial-use clearance. Model weights, Python dependencies and inference runtimes are not included in the game.

Original game vocabulary and example sentences were passed to the corresponding Thai or English model. Inference used a fixed seed per entry, a speaking rate of 0.9, two CPU threads, peak normalization with headroom, and 150 ms of added silence at each end. The original waveform was not trimmed. Audio was encoded as mono 16 kHz MP3 at 32 kbps.

Files were decoded again to check sample validity, duration, amplitude and silence. These checks do not establish that every phoneme or Thai tone is correct. No claim of human pronunciation verification is made. The text, source revision, seed, numerical measurements and file hash for each clip are in MANIFEST.json.

Meta and the model contributors do not endorse this game.

## Playback

speech-manifest.js maps `language|exact text` to the MP3 path. Play whole-word audio for listening activities. Do not treat raw Thai writing tiles or spoken English letter names as a verified model of isolated speech sounds.
