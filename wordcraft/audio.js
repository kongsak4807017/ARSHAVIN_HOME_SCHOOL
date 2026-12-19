/*
 * Wordcraft Audio — bundled whole-word MP3 speech and self-contained SFX.
 * Call unlock() directly from a tap/click before playing anything.
 * Exact text/language matches in a version 2 natural-voice WORDCRAFT_SPEECH pack
 * use same-origin game assets. The original unreviewed MMS pack is disabled.
 * Other text uses an actually listed Thai or English browser/OS voice; a missing
 * voice is never replaced with another language. There is no runtime external
 * TTS request or microphone. Device speech may itself use the OS voice service.
 * Playback completion does not assess a child's listening or pronunciation.
 *
 * speak() always resolves: true on playback completion; false on cancellation,
 * timeout, unavailable voice, mute, or error. onSpeechEnd(completed) runs for the
 * current request only; replacing a request silently settles the old Promise.
 */
(function (global) {
  'use strict';

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const note = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
  const SILENCE = 0.0001;
  // Scores keep their authored balance. Calibrate the quiet chip-synth buses
  // before the compressor; the shared master and speech recordings stay as set.
  const SFX_CALIBRATION = 6;
  const MUSIC_CALIBRATION = 7.5;
  const MP3_DATA_PREFIX = 'data:audio/mpeg;base64,';
  const MAX_MP3_BYTES = 512 * 1024;
  const RECORDED_SLOW_RATE = 0.9;
  // Ten milliseconds of silent, 8-bit PCM. Reusing the primed media element
  // lets iOS continue playing word clips after the original Start tap.
  const MEDIA_SILENCE = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';

  class WordcraftAudio {
    constructor(options = {}) {
      this.onStatus = typeof options.onStatus === 'function' ? options.onStatus : function () {};
      this.onSpeechEnd = typeof options.onSpeechEnd === 'function' ? options.onSpeechEnd : function () {};
      this.onMusicChange = typeof options.onMusicChange === 'function' ? options.onMusicChange : function () {};
      this.muted = false;
      this.music = true;
      this.volume = 0.68;
      this.sfxVolume = 0.85;
      this.musicVolume = 0.75;
      this.studyMode = false;
      this.musicScene = 'explore';
      this._musicTempoScale = 1;
      this.ctx = null;
      this._master = null;
      this._sfxBus = null;
      this._musicBus = null;
      this._compressor = null;
      this._limiter = null;
      this._noiseBuffer = null;
      this._unlocked = false;
      this._disposed = false;
      this._activeVoices = new Set();
      this._maxVoices = 32;
      this._lastSfx = Object.create(null);
      this._lastSfxEvent = null;
      this._sfxPlayed = 0;
      this._catalog = global.WORDCRAFT_SOUND_CATALOG || null;
      this._effectMap = new Map((this._catalog && this._catalog.effects || []).map(effect => [effect.id, effect]));
      this._musicTracks = this._catalog && this._catalog.music || [];
      this._random = typeof options.random === 'function' ? options.random : Math.random;
      this._musicBag = [];
      this._musicTrack = null;
      this._musicElapsedBeats = 0;
      this._musicClockTime = null;
      this._musicEventIndex = 0;
      this._musicScheduleLoop = 0;
      this._musicPlaying = false;
      this._musicTransitions = 0;
      this._musicTimer = null;
      this._speech = global.speechSynthesis || null;
      this._speaking = false;
      this._speechJob = null;
      this._speechSerial = 0;
      this._voices = [];
      this._languageVoices = { th: null, en: null };
      this._voicePreferences = { th: '', en: '' };
      this._speechSource = 'auto';
      this._lastSpeech = { source: 'none', status: 'idle', reason: '', lang: '', text: '', voice: '', recording: '', completed: false };
      this._recordings = Object.create(null);
      this._recordingVoices = Object.create(null);
      this._recordingVoicesUsed = { th: [], en: [] };
      this._recordedLanguages = { th: false, en: false };
      this._recordingCounts = { th: 0, en: 0 };
      this._recordingManifest = null;
      this._recordingMetadata = null;
      this._qualifiedPack = false;
      this._recordedAudio = null;
      this._recordingPrimed = false;
      this._recordingPrimePromise = null;
      this._voiceHandler = () => {
        this.refreshVoices();
        const job = this._speechJob;
        if (job && job.kind === 'native' && !job.started) this._tryStartSpeech(job);
      };
      this._previousVoiceHandler = null;
      this._propertyVoiceHandler = null;
      this._visibilityHandler = () => {
        if (global.document && global.document.hidden) this.stopSpeech();
        this._updateMix();
      };
      this._pageHideHandler = () => this.stopSpeech();

      if (this._speech) {
        if (typeof this._speech.addEventListener === 'function') {
          this._speech.addEventListener('voiceschanged', this._voiceHandler);
        } else {
          this._previousVoiceHandler = this._speech.onvoiceschanged;
          this._propertyVoiceHandler = (event) => {
            if (typeof this._previousVoiceHandler === 'function') {
              try { this._previousVoiceHandler.call(this._speech, event); } catch (_) { /* host callback */ }
            }
            this._voiceHandler();
          };
          this._speech.onvoiceschanged = this._propertyVoiceHandler;
        }
      }
      if (global.document && typeof global.document.addEventListener === 'function') {
        global.document.addEventListener('visibilitychange', this._visibilityHandler);
      }
      if (typeof global.addEventListener === 'function') {
        global.addEventListener('pagehide', this._pageHideHandler);
      }
      this.refreshVoices();
    }

    _status(message) {
      try { this.onStatus(message); } catch (_) { /* UI callbacks must not break audio. */ }
    }

    async unlock() {
      if (this._disposed) return false;
      // This method is the only permission gate. It must be called by a gesture.
      this._unlocked = true;
      this.refreshVoices();
      this._primeRecordingPlayback();
      if (!this.ctx) {
        const Context = global.AudioContext || global.webkitAudioContext;
        if (!Context) {
          this._status('เครื่องนี้ไม่รองรับเสียงเอฟเฟกต์ แต่ยังเล่นและฝึกอ่านได้');
          return false;
        }
        try {
          try { this.ctx = new Context({ latencyHint: 'interactive' }); }
          catch (_) { this.ctx = new Context(); }
          const ctx = this.ctx;
          this._master = ctx.createGain();
          this._sfxBus = ctx.createGain();
          this._musicBus = ctx.createGain();
          this._compressor = ctx.createDynamicsCompressor();
          this._compressor.threshold.value = -10;
          this._compressor.knee.value = 12;
          this._compressor.ratio.value = 5;
          this._compressor.attack.value = 0.004;
          this._compressor.release.value = 0.16;
          // A compressor can pass a brief attack above full scale. Keep quiet
          // signals unchanged, then bend peaks smoothly into a bounded range.
          // The final shaper also bounds overloads beyond its input curve.
          this._limiter = ctx.createWaveShaper();
          const curve = new Float32Array(4097);
          for (let i = 0; i < curve.length; i += 1) {
            const x = i * 2 / (curve.length - 1) - 1;
            const magnitude = Math.abs(x);
            curve[i] = magnitude <= 0.7 ? x : Math.sign(x) * (0.7 + 0.18 * (1 - Math.exp(-(magnitude - 0.7) / 0.18)));
          }
          this._limiter.curve = curve;
          this._limiter.oversample = 'none';
          this._sfxBus.connect(this._compressor);
          this._musicBus.connect(this._compressor);
          this._compressor.connect(this._limiter);
          this._limiter.connect(this._master);
          this._master.connect(ctx.destination);
          this._master.gain.value = this.muted ? 0 : this.volume;
          this._sfxBus.gain.value = SFX_CALIBRATION * this.sfxVolume;
          this._musicBus.gain.value = 0;
          this._noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
          const noise = this._noiseBuffer.getChannelData(0);
          for (let i = 0; i < noise.length; i += 1) noise[i] = Math.random() * 2 - 1;
          // A silent frame helps older iOS implementations unlock the output.
          const silence = ctx.createBufferSource();
          silence.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
          silence.connect(this._master);
          silence.onended = () => { try { silence.disconnect(); } catch (_) {} };
          silence.start();
        } catch (_) {
          if (this.ctx) {
            try { const closed = this.ctx.close(); if (closed && closed.catch) closed.catch(() => {}); } catch (_) {}
          }
          this.ctx = null;
          this._status('เปิดเสียงเอฟเฟกต์ไม่ได้ ลองแตะปุ่มเสียงอีกครั้งได้ครับ');
          return false;
        }
      }
      try {
        if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') await this.ctx.resume();
        if (this._disposed || !this.ctx) return false;
        this._updateMix();
        this._startMusicClock();
        if (this.ctx.state !== 'running') {
          this._status('แตะปุ่มเสียงอีกครั้งเพื่อเปิดเสียงของเกม');
          return false;
        }
        return true;
      } catch (_) {
        this._status('ยังเปิดเสียงไม่ได้ ลองแตะปุ่มเสียงอีกครั้ง');
        return false;
      }
    }

    _canSound() {
      return !this._disposed && this._unlocked && !this.muted && this.volume > 0 && this.ctx &&
        this.ctx.state === 'running' && !(global.document && global.document.hidden);
    }

    _connectVoice(source, envelope, filter, pan, bus, stopAt) {
      const ctx = this.ctx;
      if (!ctx || this._activeVoices.size >= this._maxVoices) return false;
      let panner = null;
      let entry = null;
      try {
        if (filter) { source.connect(filter); filter.connect(envelope); }
        else source.connect(envelope);
        const destination = bus === 'music' ? this._musicBus : this._sfxBus;
        if (typeof ctx.createStereoPanner === 'function' && pan) {
          panner = ctx.createStereoPanner();
          panner.pan.value = clamp(pan, -0.6, 0.6);
          envelope.connect(panner);
          panner.connect(destination);
        } else envelope.connect(destination);
        entry = { source, envelope, filter, panner, bus };
        this._activeVoices.add(entry);
        source.onended = () => {
          this._activeVoices.delete(entry);
          for (const node of [source, envelope, filter, panner]) {
            if (node) { try { node.disconnect(); } catch (_) {} }
          }
        };
        source.stop(stopAt);
        return true;
      } catch (_) {
        if (entry) this._activeVoices.delete(entry);
        try { source.stop(); } catch (_) {}
        for (const node of [source, envelope, filter, panner]) {
          if (node) { try { node.disconnect(); } catch (_) {} }
        }
        return false;
      }
    }

    _tone(frequency, offset, duration, options = {}) {
      if (!this._canSound() || this._activeVoices.size >= this._maxVoices) return false;
      const ctx = this.ctx;
      const at = ctx.currentTime + Math.max(0, offset || 0);
      const length = Math.max(0.025, duration || 0.1);
      const volume = clamp(options.volume === undefined ? 0.075 : options.volume, 0.001, 0.22);
      const attack = Math.min(length * 0.35, options.attack || 0.006);
      const oscillator = ctx.createOscillator();
      const envelope = ctx.createGain();
      // Fractional start times must not expose GainNode's default unity gain
      // for a sample before the first scheduled envelope event.
      envelope.gain.value = SILENCE;
      const filter = options.cutoff ? ctx.createBiquadFilter() : null;
      oscillator.type = options.type || 'sine';
      oscillator.frequency.setValueAtTime(Math.max(20, frequency), at);
      if (options.to) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, options.to), at + length);
      if (options.detune) oscillator.detune.value = options.detune;
      if (filter) {
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(clamp(options.cutoff, 80, ctx.sampleRate * 0.45), at);
        filter.Q.value = 0.45;
      }
      envelope.gain.setValueAtTime(SILENCE, at);
      envelope.gain.exponentialRampToValueAtTime(volume, at + attack);
      if (options.hold) envelope.gain.setValueAtTime(volume, at + Math.min(length - 0.004, attack + options.hold));
      envelope.gain.exponentialRampToValueAtTime(SILENCE, at + length);
      try {
        oscillator.start(at);
        return this._connectVoice(oscillator, envelope, filter, options.pan || 0, options.bus || 'sfx', at + length + 0.025);
      } catch (_) {
        try { oscillator.stop(); oscillator.disconnect(); envelope.disconnect(); if (filter) filter.disconnect(); } catch (_) {}
        return false;
      }
    }

    _noise(offset, duration, options = {}) {
      if (!this._canSound() || !this._noiseBuffer || this._activeVoices.size >= this._maxVoices) return false;
      const ctx = this.ctx;
      const at = ctx.currentTime + Math.max(0, offset || 0);
      const length = Math.max(0.025, duration || 0.1);
      const source = ctx.createBufferSource();
      const envelope = ctx.createGain();
      envelope.gain.value = SILENCE;
      const filter = ctx.createBiquadFilter();
      source.buffer = this._noiseBuffer;
      source.loop = true;
      filter.type = options.filter || 'lowpass';
      filter.frequency.setValueAtTime(clamp(options.frequency || 1200, 40, ctx.sampleRate * 0.45), at);
      filter.Q.value = options.q || 0.6;
      if (options.to) filter.frequency.exponentialRampToValueAtTime(Math.max(40, options.to), at + length);
      envelope.gain.setValueAtTime(SILENCE, at);
      const volume = clamp(options.volume === undefined ? 0.055 : options.volume, 0.001, 0.22);
      const attack = Math.min(options.attack || 0.012, length * 0.35);
      envelope.gain.exponentialRampToValueAtTime(volume, at + attack);
      if (options.hold) envelope.gain.setValueAtTime(volume, at + Math.min(length - 0.004, attack + options.hold));
      envelope.gain.exponentialRampToValueAtTime(SILENCE, at + length);
      try {
        source.start(at, Math.random() * 0.7);
        return this._connectVoice(source, envelope, filter, options.pan || 0, options.bus || 'sfx', at + length + 0.025);
      } catch (_) {
        try { source.stop(); source.disconnect(); filter.disconnect(); envelope.disconnect(); } catch (_) {}
        return false;
      }
    }

    sfx(name) {
      if (!this._canSound() || this.sfxVolume <= 0 || this._speaking || this._activeVoices.size >= this._maxVoices) return false;
      const aliases = { success: 'correct', error: 'wrong', collect: 'coin', attack: 'cast', click: 'tap', chest: 'open' };
      name = aliases[name] || name || 'tap';
      const effect = this._effectMap.get(name);
      const now = this.ctx.currentTime;
      const gap = effect ? effect.cooldown : ({ step: 0.17, boss: 0.6, level: 0.55, craft: 0.25, correct: 0.1, hit: 0.04 }[name] || 0.025);
      if (this._lastSfx[name] !== undefined && now - this._lastSfx[name] < gap) return false;
      this._lastSfx[name] = now;
      let voices = 0;
      const tone = (hz, time, length, config) => { const played = this._tone(hz, time, length, config); if (played) voices++; return played; };
      const noise = (time, length, config) => { const played = this._noise(time, length, config); if (played) voices++; return played; };
      if (effect) {
        for (const event of effect.events) {
          if (event.kind === 'noise') noise(event.at, event.duration, event);
          else tone(event.frequency, event.at, event.duration, event);
        }
        if (voices) this._recordSfx(name, voices, effect.duration);
        return voices > 0;
      }
      const arp = (notes, speed, length, volume, start = 0) => notes.forEach((midi, i) => {
        tone(note(midi), start + speed * i, length, { volume, type: 'triangle', pan: (i % 3 - 1) * 0.12 });
      });
      switch (name) {
        case 'pick':
          tone(520, 0, 0.11, { to: 880, volume: 0.065, type: 'triangle' });
          tone(1320, 0.035, 0.09, { volume: 0.035 });
          break;
        case 'wrong':
          tone(330, 0, 0.16, { to: 294, volume: 0.06 });
          tone(262, 0.13, 0.23, { volume: 0.05 });
          break;
        case 'correct':
          arp([72, 76, 79, 84], 0.065, 0.2, 0.073);
          tone(note(91), 0.21, 0.24, { volume: 0.025 });
          break;
        case 'cast':
          noise(0, 0.27, { filter: 'bandpass', frequency: 380, to: 4500, volume: 0.065, q: 0.9 });
          tone(210, 0.015, 0.25, { to: 1046, volume: 0.08, type: 'triangle' });
          tone(1568, 0.18, 0.22, { volume: 0.04 });
          break;
        case 'hit':
          noise(0, 0.085, { frequency: 1800, to: 500, volume: 0.075 });
          tone(155, 0, 0.13, { to: 58, volume: 0.12 });
          tone(540, 0.015, 0.065, { volume: 0.035, type: 'triangle' });
          break;
        case 'defeat':
          noise(0, 0.15, { frequency: 1400, to: 3200, volume: 0.065 });
          arp([67, 72, 76, 79], 0.07, 0.24, 0.075);
          tone(note(84), 0.25, 0.3, { volume: 0.045 });
          break;
        case 'craft':
          [0, 0.1, 0.2].forEach((time, i) => {
            tone(740 + i * 100, time, 0.1, { volume: 0.07, type: 'triangle' });
            tone(1480 + i * 160, time, 0.07, { volume: 0.025 });
            noise(time, 0.045, { filter: 'highpass', frequency: 1900, volume: 0.025 });
          });
          arp([72, 76, 79, 84], 0.05, 0.35, 0.065, 0.32);
          break;
        case 'coin':
          tone(1046.5, 0, 0.09, { volume: 0.07, type: 'triangle' });
          tone(1568, 0.075, 0.23, { volume: 0.065 });
          tone(2093, 0.085, 0.13, { volume: 0.018 });
          break;
        case 'level':
          arp([60, 64, 67, 72, 76, 79, 84], 0.09, 0.31, 0.08);
          [72, 76, 79].forEach((midi, i) => tone(note(midi), 0.65, 0.65, { volume: 0.042, pan: (i - 1) * 0.25 }));
          noise(0.58, 0.36, { filter: 'highpass', frequency: 3200, volume: 0.025 });
          break;
        case 'portal':
          tone(196, 0, 0.7, { to: 784, type: 'triangle', volume: 0.065, attack: 0.08, pan: -0.2 });
          tone(294, 0.06, 0.74, { to: 1174.7, volume: 0.05, attack: 0.12, pan: 0.2 });
          noise(0.1, 0.54, { filter: 'bandpass', frequency: 420, to: 4200, volume: 0.045 });
          arp([79, 84, 88], 0.075, 0.35, 0.05, 0.5);
          break;
        case 'build':
          noise(0, 0.09, { frequency: 1000, to: 500, volume: 0.075 });
          tone(155, 0, 0.13, { to: 80, volume: 0.09, type: 'triangle' });
          tone(523.25, 0.065, 0.13, { volume: 0.04 });
          break;
        case 'open':
          tone(392, 0, 0.16, { to: 587, volume: 0.065, type: 'triangle' });
          tone(880, 0.085, 0.22, { volume: 0.055 });
          break;
        case 'step':
          noise(0, 0.055, { frequency: 650, volume: 0.026, pan: Math.random() < 0.5 ? -0.15 : 0.15 });
          tone(105, 0, 0.065, { to: 70, volume: 0.022 });
          break;
        case 'boss':
          tone(73.42, 0, 0.6, { volume: 0.085, attack: 0.035 });
          tone(110, 0.04, 0.5, { volume: 0.055, type: 'triangle' });
          arp([57, 62, 66, 69], 0.15, 0.3, 0.055, 0.2);
          break;
        case 'tap':
        default:
          tone(680, 0, 0.07, { to: 510, volume: 0.048 });
          tone(190, 0, 0.04, { volume: 0.018, type: 'triangle' });
          break;
      }
      if (voices) this._recordSfx(name, voices, null);
      return voices > 0;
    }

    _recordSfx(id, voices, duration) {
      this._sfxPlayed += 1;
      this._lastSfxEvent = { id, at: this.ctx.currentTime, voices, duration, sequence: this._sfxPlayed };
    }

    _startMusicClock() {
      if (this._musicTimer !== null || this._disposed || !this._unlocked || !this.ctx || !this._musicTracks.length) return;
      const tick = () => {
        // Keep a non-null handle during the tick: choosing a new track also
        // asks for a clock, and must not accidentally create a second one.
        if (this._disposed) { this._musicTimer = null; return; }
        this._musicTick();
        if (!this._disposed) this._musicTimer = global.setTimeout(tick, this._musicPlaying ? 50 : 250);
      };
      this._musicTimer = global.setTimeout(tick, 30);
    }

    _musicPauseReason() {
      if (this._disposed) return 'disposed';
      if (!this._unlocked) return 'gesture';
      if (!this.music) return 'disabled';
      if (this.muted) return 'muted';
      if (this.volume <= 0) return 'volume';
      if (this.musicVolume <= 0) return 'music-volume';
      if (global.document && global.document.hidden) return 'hidden';
      if (this._speaking) return 'speech';
      if (this.studyMode) return 'study';
      if (!this.ctx || this.ctx.state !== 'running') return 'context';
      if (!this._musicTracks.length) return 'catalog';
      return '';
    }

    _advanceMusicClock(now) {
      if (!this._musicPlaying || !this._musicTrack || this._musicClockTime === null || now < this._musicClockTime) return;
      this._musicElapsedBeats += (now - this._musicClockTime) * this._musicTrack.bpm * this._musicTempoScale / 60;
      this._musicClockTime = now;
    }

    _resetMusicCursor() {
      const track = this._musicTrack;
      if (!track) return;
      this._musicScheduleLoop = Math.floor(this._musicElapsedBeats / track.beats);
      const within = this._musicElapsedBeats % track.beats;
      this._musicEventIndex = track.events.findIndex(event => event.at >= within - 0.0001);
      if (this._musicEventIndex < 0) { this._musicScheduleLoop += 1; this._musicEventIndex = 0; }
    }

    _stopVoices(bus, fade = 0) {
      const now = this.ctx ? this.ctx.currentTime : 0;
      for (const entry of [...this._activeVoices]) {
        if (bus && entry.bus !== bus) continue;
        this._setGain(entry.envelope && entry.envelope.gain, 0, fade ? fade / 3 : 0);
        try { entry.source.stop(now + fade); } catch (_) {}
        if (!fade) {
          entry.source.onended = null;
          this._activeVoices.delete(entry);
          for (const node of [entry.source, entry.envelope, entry.filter, entry.panner]) {
            if (node) { try { node.disconnect(); } catch (_) {} }
          }
        }
      }
    }

    _pauseMusicClock() {
      if (!this._musicPlaying) return;
      if (this.ctx) this._advanceMusicClock(this.ctx.currentTime);
      this._musicPlaying = false;
      this._musicClockTime = null;
      // Drop the look-ahead notes as well as sustained pads. Resume at the same
      // musical position instead of replaying sounds accumulated in a lesson.
      this._stopVoices('music');
      this._resetMusicCursor();
    }

    _refillMusicBag() {
      this._musicBag = this._musicTracks.map(track => track.id);
      for (let i = this._musicBag.length - 1; i > 0; i--) {
        const j = Math.floor(clamp(Number(this._random()) || 0, 0, 0.999999999) * (i + 1));
        [this._musicBag[i], this._musicBag[j]] = [this._musicBag[j], this._musicBag[i]];
      }
      if (this._musicTrack && this._musicBag.length > 1 && this._musicBag[0] === this._musicTrack.id) {
        [this._musicBag[0], this._musicBag[1]] = [this._musicBag[1], this._musicBag[0]];
      }
    }

    _changeMusic(track) {
      if (this._disposed || !track) return false;
      if (this._musicTrack && this._musicTrack.id === track.id) return this.getMusicStatus();
      this._stopVoices('music', this._musicPauseReason() ? 0 : 0.06);
      this._musicTrack = track;
      this._musicElapsedBeats = 0;
      this._musicEventIndex = 0;
      this._musicScheduleLoop = 0;
      this._musicPlaying = !this._musicPauseReason();
      this._musicClockTime = this.ctx && this._musicPlaying ? this.ctx.currentTime + 0.065 : null;
      this._musicTransitions += 1;
      const status = this.getMusicStatus();
      try { this.onMusicChange(status); } catch (_) { /* Gallery observers are optional. */ }
      if (typeof global.dispatchEvent === 'function' && typeof global.CustomEvent === 'function') {
        try { global.dispatchEvent(new global.CustomEvent('wordcraftmusicchange', { detail: status })); } catch (_) {}
      }
      this._startMusicClock();
      return status;
    }

    nextMusic() {
      if (this._disposed || !this._musicTracks.length) return false;
      if (!this._musicBag.length) this._refillMusicBag();
      const id = this._musicBag.shift();
      return this._changeMusic(this._musicTracks.find(track => track.id === id));
    }

    selectMusic(id) {
      const track = this._musicTracks.find(candidate => candidate.id === id);
      if (this._disposed || !track) return false;
      if (this._musicTrack && this._musicTrack.id === id) {
        // An explicit replay should resume now, not report a false failure
        // while waiting for the paused music timer's next tick.
        if (!this._musicPlaying && !this._musicPauseReason()) this._musicTick();
        return this.getMusicStatus();
      }
      if (!this._musicBag.length) this._refillMusicBag();
      this._musicBag = this._musicBag.filter(candidate => candidate !== id);
      return this._changeMusic(track);
    }

    _musicTick() {
      if (this._musicPauseReason()) { this._pauseMusicClock(); return; }
      if (!this._musicTrack) this.nextMusic();
      if (!this._musicTrack) return;
      const now = this.ctx.currentTime;
      if (!this._musicPlaying) {
        this._musicPlaying = true;
        this._musicClockTime = now + 0.025;
      }
      this._advanceMusicClock(now);
      let track = this._musicTrack;
      if (this._musicElapsedBeats >= track.beats * track.loops) {
        this.nextMusic();
        track = this._musicTrack;
      }
      const speed = track.bpm * this._musicTempoScale / 60;
      const ahead = this._musicElapsedBeats + 0.14 * speed;
      const lead = Math.max(0, this._musicClockTime - now);
      while (this._musicScheduleLoop < track.loops) {
        const event = track.events[this._musicEventIndex];
        if (!event) break;
        const beat = this._musicScheduleLoop * track.beats + event.at;
        if (beat > ahead) break;
        // A delayed main-thread timer may skip a note; it must not produce a
        // loud burst of every missed note when the tab becomes responsive.
        if (beat >= this._musicElapsedBeats - 0.08 * speed) {
          const offset = lead + Math.max(0, (beat - this._musicElapsedBeats) / speed);
          const energy = this.musicScene === 'calm' ? .35 : this.musicScene === 'encounter' ? 1.3 : this.musicScene === 'victory' ? 1.15 : 1;
          const options = { ...event, volume: event.volume * (event.energy ? energy : 1), bus: 'music' };
          if (event.kind === 'noise') this._noise(offset, event.duration / speed, options);
          else this._tone(event.frequency, offset, event.duration / speed, options);
        }
        this._musicEventIndex += 1;
        if (this._musicEventIndex === track.events.length) {
          this._musicEventIndex = 0;
          this._musicScheduleLoop += 1;
        }
      }
    }

    getMusicStatus() {
      const track = this._musicTrack;
      const pausedReason = this._musicPauseReason();
      let elapsed = this._musicElapsedBeats;
      if (track && this._musicPlaying && !pausedReason && this._musicClockTime !== null && this.ctx) {
        elapsed += Math.max(0, this.ctx.currentTime - this._musicClockTime) * track.bpm * this._musicTempoScale / 60;
      }
      const total = track ? track.beats * track.loops : 0;
      elapsed = Math.min(elapsed, total);
      return {
        id: track ? track.id : '', name: track ? track.name : '',
        index: track ? this._musicTracks.indexOf(track) : -1, trackCount: this._musicTracks.length,
        enabled: this.music, volume: this.musicVolume, playing: !!track && this._musicPlaying && !pausedReason, pausedReason,
        loop: track ? Math.min(track.loops, Math.floor(elapsed / track.beats) + 1) : 0,
        loops: track ? track.loops : 0, beat: track ? elapsed % track.beats : 0,
        scene: this.musicScene, tempoScale: this._musicTempoScale,
        bpm: track ? track.bpm * this._musicTempoScale : 0, elapsedSeconds: track ? elapsed * 60 / track.bpm : 0,
        nextInSeconds: track ? Math.max(0, (total - elapsed) * 60 / (track.bpm * this._musicTempoScale)) : 0
      };
    }

    setScene(scene) {
      if (!['explore', 'encounter', 'victory', 'calm'].includes(scene) || this._disposed) return false;
      if (scene === this.musicScene) return this.getMusicStatus();
      // Preserve the musical cursor, stop look-ahead notes once, and never
      // change the parent's volume/mute settings or bypass the speech gate.
      this._pauseMusicClock();
      this.musicScene = scene;
      this._musicTempoScale = scene === 'encounter' ? 1.2 : scene === 'victory' ? 1.1 : scene === 'calm' ? .92 : 1;
      this._updateMix();
      this._startMusicClock();
      return this.getMusicStatus();
    }

    getSoundStatus() {
      return {
        lastSfx: this._lastSfxEvent ? { ...this._lastSfxEvent } : null,
        music: this.getMusicStatus(), activeVoices: this._activeVoices.size, maxVoices: this._maxVoices,
        sfxPlayed: this._sfxPlayed, musicTransitions: this._musicTransitions,
        effectCount: this._effectMap.size,
        mix: { masterVolume: this.volume, sfxVolume: this.sfxVolume, musicVolume: this.musicVolume,
          muted: this.muted, speaking: this._speaking, contextState: this.ctx?.state || 'unavailable',
          masterGain: this._master?.gain.value || 0, sfxGain: this._sfxBus?.gain.value || 0,
          musicGain: this._musicBus?.gain.value || 0 }
      };
    }

    _setGain(param, target, seconds) {
      if (!param || !this.ctx || this.ctx.state === 'closed') return;
      const now = this.ctx.currentTime;
      try {
        if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
        else { param.cancelScheduledValues(now); param.setValueAtTime(param.value, now); }
        if (seconds === 0) param.setValueAtTime(target, now);
        else param.setTargetAtTime(target, now, seconds || 0.035);
      } catch (_) { try { param.value = target; } catch (_) {} }
    }

    _updateMix() {
      if (!this.ctx) return;
      const hidden = global.document && global.document.hidden;
      this._setGain(this._master && this._master.gain, this.muted || hidden ? 0 : this.volume, 0.035);
      // A short consonant must never compete with an attack/menu sound tail.
      this._setGain(this._sfxBus && this._sfxBus.gain, this._speaking ? 0 : SFX_CALIBRATION * this.sfxVolume, this._speaking ? 0 : 0.045);
      const ambient = this.music && !this.studyMode && !this._speaking && !hidden ? MUSIC_CALIBRATION * this.musicVolume : 0;
      this._setGain(this._musicBus && this._musicBus.gain, ambient, this._speaking ? 0 : 0.09);
      if (this._musicPauseReason()) this._pauseMusicClock();
      if (this._speaking || this.muted || hidden || this.volume <= 0 || this.sfxVolume <= 0) this._stopVoices('sfx');
    }

    _normalizeRecordingSource(value, language) {
      if (typeof value !== 'string') return null;
      const pathMatch = /^speech-natural\/(th|en)\/[a-f0-9]{24}\.mp3$/.exec(value) ||
        /^speech\/(th|en)-[a-z0-9_-]+\.mp3$/.exec(value);
      if (pathMatch) return pathMatch[1] === language ? value : null;
      // The standalone export embeds the same trusted game clips. Accept only
      // an MP3 MIME with strict base64; never generic data:, HTML, or a URL.
      if (!value.startsWith(MP3_DATA_PREFIX)) return null;
      const payload = value.slice(MP3_DATA_PREFIX.length);
      if (!payload.length || payload.length % 4 !== 0 || payload.length > 4 * Math.ceil(MAX_MP3_BYTES / 3) ||
          !/^[A-Za-z0-9+/]+={0,2}$/.test(payload)) return null;
      const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
      const bytes = payload.length / 4 * 3 - padding;
      if (bytes < 1 || bytes > MAX_MP3_BYTES) return null;
      // Reject noncanonical unused bits in the final padded base64 group.
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
      if (padding === 2 && alphabet.indexOf(payload[payload.length - 3]) % 16 !== 0) return null;
      if (padding === 1 && alphabet.indexOf(payload[payload.length - 2]) % 4 !== 0) return null;
      return value;
    }

    _refreshRecordings() {
      const source = global.WORDCRAFT_SPEECH;
      const metadata = global.WORDCRAFT_SPEECH_META;
      if (source === this._recordingManifest && metadata === this._recordingMetadata) return;
      this._recordingManifest = source;
      this._recordingMetadata = metadata;
      this._recordings = Object.create(null);
      this._recordingVoices = Object.create(null);
      this._recordingVoicesUsed = { th: [], en: [] };
      this._recordedLanguages = { th: false, en: false };
      this._recordingCounts = { th: 0, en: 0 };
      // Old MMS files decoded successfully even when the actual word lasted
      // only 128–176 ms. Successful decoding is not a pronunciation review.
      // Require the explicit new pack contract; never silently fall back to it.
      this._qualifiedPack = !!(metadata && metadata.schemaVersion === 2 && metadata.engine === 'edge-tts' &&
        metadata.voices && typeof metadata.voices === 'object');
      if (!this._qualifiedPack) return;
      const hasAssignments = Object.prototype.hasOwnProperty.call(metadata, 'voiceAssignments');
      const assignments = hasAssignments ? metadata.voiceAssignments : null;
      if (hasAssignments && (!assignments || typeof assignments !== 'object' || Array.isArray(assignments))) {
        this._qualifiedPack = false;
        return;
      }
      if (!source || typeof source !== 'object' || Array.isArray(source)) return;
      for (const [key, value] of Object.entries(source)) {
        const match = /^(th|en)\|(.+)$/u.exec(key);
        if (!match) continue;
        const packVoice = String(metadata.voices[match[1]] || '').toLowerCase();
        if (!packVoice.startsWith(match[1] + '-') || !packVoice.endsWith('neural')) continue;
        const recording = this._normalizeRecordingSource(value, match[1]);
        if (!recording) continue;
        let recordingVoice = String(metadata.voices[match[1]]);
        if (assignments && Object.prototype.hasOwnProperty.call(assignments, recording)) {
          const assigned = assignments[recording];
          const voiceTag = typeof assigned === 'string' && /^(th|en)-[a-z]{2}-[a-z][a-z0-9]*Neural$/i.exec(assigned);
          // Overrides describe local pack files only. A bad override must not
          // silently relabel that clip with the language's default voice.
          if (recording.startsWith(MP3_DATA_PREFIX) || !voiceTag || voiceTag[1].toLowerCase() !== match[1]) continue;
          recordingVoice = assigned;
        }
        const text = match[2].trim().normalize('NFC');
        if (!text) continue;
        const lookup = match[1] + '|' + text;
        if (!this._recordings[lookup]) this._recordingCounts[match[1]] += 1;
        this._recordings[lookup] = recording;
        this._recordingVoices[lookup] = recordingVoice;
        this._recordedLanguages[match[1]] = true;
      }
      for (const language of ['th', 'en']) {
        this._recordingVoicesUsed[language] = [...new Set(Object.entries(this._recordingVoices)
          .filter(([key]) => key.startsWith(language + '|')).map(([, voice]) => voice))];
      }
    }

    _supportsNativeSpeech() {
      return !!this._speech && typeof global.SpeechSynthesisUtterance === 'function';
    }

    _supportsRecordedSpeech() {
      return typeof global.Audio === 'function';
    }

    _recordingFor(text, language) {
      this._refreshRecordings();
      return this._recordings[language + '|' + text] || null;
    }

    _ensureRecordedAudio() {
      if (!this._recordedAudio && this._supportsRecordedSpeech()) {
        try {
          this._recordedAudio = new global.Audio();
          this._recordedAudio.preload = 'auto';
          this._recordedAudio.playsInline = true;
          if (this._recordedAudio.setAttribute) this._recordedAudio.setAttribute('playsinline', '');
        } catch (_) { this._recordedAudio = null; }
      }
      return this._recordedAudio;
    }

    _primeRecordingPlayback() {
      if (this._disposed || this.muted || this._speechJob || this._recordingPrimed || this._recordingPrimePromise ||
          !(this._recordedLanguages.th || this._recordedLanguages.en)) return;
      const media = this._ensureRecordedAudio();
      if (!media) return;
      try {
        media.src = MEDIA_SILENCE;
        media.volume = 0;
        const playback = media.play();
        this._recordingPrimePromise = Promise.resolve(playback).then(() => {
          if (this._disposed) return;
          this._recordingPrimed = true;
          // A word may have replaced the silent clip before play() settled.
          // Never pause that newer job or reset its playback position here.
          if (!this._speechJob && media.src === MEDIA_SILENCE) {
            media.pause();
            try { media.currentTime = 0; } catch (_) {}
          }
        }, () => { /* A later explicit Listen tap can still unlock playback. */ })
          .then(() => { this._recordingPrimePromise = null; });
      } catch (_) { this._recordingPrimePromise = null; }
    }

    refreshVoices() {
      if (this._disposed) return this.voiceStatus();
      this._refreshRecordings();
      try { this._voices = this._speech ? Array.from(this._speech.getVoices() || []) : []; }
      catch (_) { this._voices = []; }
      const languageOf = (voice) => String(voice.lang || '').toLowerCase().replace(/_/g, '-');
      for (const language of ['th', 'en']) {
        const matches = this._voices.filter((voice) => languageOf(voice).split('-')[0] === language);
        const rank = (voice) => {
          const tag = languageOf(voice);
          const selected = this._voicePreferences[language] === this._voiceId(voice);
          // A device's plain local voice need not outrank its natural voice.
          // Names are a preference hint, never proof of pronunciation quality.
          const natural = /natural|neural|enhanced|premium|google/i.test(String(voice.name || ''));
          return (selected ? 1000 : 0) + (natural ? 32 : 0) +
            (tag === (language === 'th' ? 'th-th' : 'en-us') ? 8 : 0) +
            (voice.localService ? 2 : 0) + (voice.default ? 1 : 0);
        };
        matches.sort((a, b) => rank(b) - rank(a));
        this._languageVoices[language] = matches[0] || null;
      }
      return this.voiceStatus();
    }

    _voiceId(voice) {
      return voice ? String(voice.voiceURI || voice.name || voice.lang || '') : '';
    }

    getVoices(lang = 'th') {
      const language = String(lang || '').toLowerCase().replace(/_/g, '-').split('-')[0];
      if (language !== 'th' && language !== 'en') return [];
      this.refreshVoices();
      return this._voices.filter(voice => String(voice.lang || '').toLowerCase().replace(/_/g, '-').split('-')[0] === language)
        .map(voice => ({ id: this._voiceId(voice), name: String(voice.name || voice.lang),
          lang: String(voice.lang), localService: !!voice.localService, selected: voice === this._languageVoices[language] }));
    }

    setVoicePreference(lang, voiceId = '') {
      const language = String(lang || '').toLowerCase().replace(/_/g, '-').split('-')[0];
      if (language !== 'th' && language !== 'en') return false;
      this._voicePreferences[language] = String(voiceId || '');
      this.refreshVoices();
      return true;
    }

    setSpeechSource(source = 'auto') {
      this._speechSource = source === 'device' ? 'device' : 'auto';
      return this._speechSource;
    }

    getSpeechDiagnostics() {
      return { ...this._lastSpeech, sourcePreference: this._speechSource,
        voicePreferences: { ...this._voicePreferences }, pack: this.voiceStatus().pack };
    }

    voiceStatus() {
      const active = !this._disposed;
      if (active) this._refreshRecordings();
      const native = active && this._supportsNativeSpeech();
      const media = active && this._supportsRecordedSpeech();
      const device = { th: native && !!this._languageVoices.th, en: native && !!this._languageVoices.en };
      const recorded = { th: media && this._recordedLanguages.th, en: media && this._recordedLanguages.en };
      return {
        th: device.th || (this._speechSource !== 'device' && recorded.th),
        en: device.en || (this._speechSource !== 'device' && recorded.en),
        supported: native || (media && (recorded.th || recorded.en)),
        device,
        recorded,
        sourcePreference: this._speechSource,
        selectedVoices: { th: this._voiceId(this._languageVoices.th), en: this._voiceId(this._languageVoices.en) },
        voiceCounts: { th: this._voices.filter(v => /^th(?:-|_|$)/i.test(v.lang || '')).length,
          en: this._voices.filter(v => /^en(?:-|_|$)/i.test(v.lang || '')).length },
        recordingCounts: { ...this._recordingCounts, total: this._recordingCounts.th + this._recordingCounts.en },
        legacyDisabled: !!this._recordingManifest && !this._qualifiedPack,
        pack: { qualified: this._qualifiedPack,
          qualityGate: this._qualifiedPack ? 'natural-voice-pack' : 'legacy-or-missing-pack',
          pronunciationReviewed: !!(this._qualifiedPack && this._recordingMetadata.humanPronunciationReviewed),
          engine: this._qualifiedPack ? this._recordingMetadata.engine : null,
          voices: this._qualifiedPack ? { ...this._recordingMetadata.voices } : {},
          voicesUsed: { th: [...this._recordingVoicesUsed.th], en: [...this._recordingVoicesUsed.en] } }
      };
    }

    canSpeak(text, lang = 'th', options = {}) {
      if (this._disposed) return false;
      const language = String(lang || 'th').toLowerCase().replace(/_/g, '-').split('-')[0];
      const phrase = String(text === undefined || text === null ? '' : text).trim().normalize('NFC');
      if (!phrase || (language !== 'th' && language !== 'en')) return false;
      this.refreshVoices();
      const source = options && options.source || this._speechSource;
      return !!(source !== 'device' && this._supportsRecordedSpeech() && this._recordingFor(phrase, language)) ||
        !!(this._supportsNativeSpeech() && this._languageVoices[language]);
    }

    _missingTextMessage(language) {
      const label = language === 'th' ? 'ภาษาไทย' : 'ภาษาอังกฤษ';
      return 'ยังไม่มีเสียงสำหรับข้อความนี้ ลองอ่านจากตัวอย่าง หรือเปิดเสียงอ่าน' + label + 'ในอุปกรณ์';
    }

    speak(text, lang = 'th', slow = false, options = {}) {
      // Settle old work before cancel(): some engines synchronously fire error.
      this._cancelSpeech(false);
      const language = String(lang || 'th').toLowerCase().replace(/_/g, '-').split('-')[0];
      const phrase = String(text === undefined || text === null ? '' : text).trim().normalize('NFC');
      this._lastSpeech = { source: 'none', status: 'requested', reason: '', lang: language,
        text: phrase, voice: '', recording: '', fallbackFrom: '', fallbackReason: '', completed: false };
      const unavailable = reason => {
        this._lastSpeech.status = 'unavailable';
        this._lastSpeech.reason = reason;
        return Promise.resolve(false);
      };
      if (this._disposed || !phrase) return unavailable(this._disposed ? 'disposed' : 'empty-text');
      if (!this._unlocked) {
        this._status('แตะเริ่มเกมหรือปุ่มเสียงก่อน แล้วกดฟังอีกครั้ง');
        return unavailable('gesture-required');
      }
      if (this.muted || this.volume <= 0) {
        this._status('เปิดเสียงก่อนกดฟังคำ หรือเลือกโหมดช่วยอ่าน');
        return unavailable('muted');
      }
      if (language !== 'th' && language !== 'en') {
        this._status('เกมนี้มีเสียงอ่านภาษาไทยและภาษาอังกฤษเท่านั้น');
        return unavailable('unsupported-language');
      }
      this.refreshVoices();
      const source = options && options.source || this._speechSource;
      const recording = source === 'device' ? null : this._recordingFor(phrase, language);
      if (recording && this._supportsRecordedSpeech()) return this._speakRecorded(phrase, language, slow, recording);
      if (!this._supportsNativeSpeech()) {
        this._status(this._missingTextMessage(language));
        return unavailable('no-language-voice');
      }
      return new Promise((resolve) => {
        const job = {
          kind: 'native',
          serial: ++this._speechSerial,
          resolve,
          text: phrase,
          lang: language,
          slow: !!slow,
          started: false,
          settled: false,
          utterance: null,
          voiceWaitTimer: null,
          watchdog: null,
          voiceDeadline: Date.now() + 1400
        };
        this._speechJob = job;
        this._speaking = true;
        this._lastSpeech.source = 'device';
        this._lastSpeech.status = 'queued';
        this._updateMix();
        this._tryStartSpeech(job);
      });
    }

    _speakRecorded(phrase, language, slow, recording) {
      const media = this._ensureRecordedAudio();
      return new Promise((resolve) => {
        const job = {
          kind: 'recorded', serial: ++this._speechSerial, resolve,
          text: phrase, lang: language, slow: !!slow, started: false,
          settled: false, utterance: null, media, voiceWaitTimer: null, watchdog: null
        };
        this._speechJob = job;
        this._speaking = true;
        this._lastSpeech.source = 'recorded';
        this._lastSpeech.status = 'queued';
        this._lastSpeech.recording = recording;
        this._lastSpeech.voice = this._recordingVoices[language + '|' + phrase];
        this._updateMix();
        if (!media) {
          this._fallbackToNative(job, 'recording-unavailable');
          return;
        }
        const current = () => !job.settled && job.kind === 'recorded' && this._speechJob === job && !this._disposed;
        const timedOut = () => {
          if (!current()) return;
          // Slow rendering can delay both the timer and the queued ended
          // event. The media's completed state still proves this started
          // recording finished; do not repeat it through a device voice.
          if (job.started && media.ended === true) {
            this._finishSpeech(job, true, true);
            return;
          }
          this._fallbackToNative(job, 'recording-timeout');
        };
        const armWatchdog = () => {
          if (!current()) return;
          if (job.watchdog !== null) global.clearTimeout(job.watchdog);
          const duration = Number.isFinite(media.duration) ? media.duration : 0;
          const timeout = clamp(duration / (job.slow ? RECORDED_SLOW_RATE : 1) * 1000 + 3500, 8000, 45000);
          job.watchdog = global.setTimeout(timedOut, timeout);
        };
        const failed = error => {
          if (!current()) return;
          this._fallbackToNative(job, error && error.name || 'recording-error');
        };
        try {
          media.pause();
          media.src = recording;
          media.volume = this.volume;
          media.muted = false;
          media.playbackRate = job.slow ? RECORDED_SLOW_RATE : 1;
          media.preservesPitch = true;
          if ('webkitPreservesPitch' in media) media.webkitPreservesPitch = true;
          if ('mozPreservesPitch' in media) media.mozPreservesPitch = true;
          try { media.currentTime = 0; } catch (_) {}
          media.onloadedmetadata = armWatchdog;
          media.onplaying = () => {
            if (!current()) return;
            job.started = true;
            this._lastSpeech.status = 'playing';
            this._recordingPrimed = true;
            armWatchdog();
          };
          media.onended = () => { if (current()) this._finishSpeech(job, true, true); };
          media.onerror = () => failed(media.error);
          armWatchdog();
          const playback = media.play();
          if (playback && typeof playback.catch === 'function') playback.catch(failed);
          // A resolved play() Promise confirms playback started, not completion.
          // Completion requires the current media's ended event/state.
        } catch (error) { failed(error); }
      });
    }

    _releaseRecordedMedia(job) {
      const media = job && job.media;
      if (!media) return;
      media.onloadedmetadata = null;
      media.onplaying = null;
      media.onended = null;
      media.onerror = null;
      try { media.pause(); } catch (_) {}
      try { media.currentTime = 0; } catch (_) {}
      // Keep the unlocked element, but release the failed/finished request.
      try { media.removeAttribute('src'); media.load(); } catch (_) {}
      job.media = null;
    }

    _fallbackToNative(job, reason) {
      if (!job || job.settled || job.kind !== 'recorded' || this._speechJob !== job || this._disposed) return;
      this._releaseRecordedMedia(job);
      if (job.watchdog !== null) global.clearTimeout(job.watchdog);
      job.watchdog = null;
      this._lastSpeech.fallbackFrom = 'recorded';
      this._lastSpeech.fallbackReason = reason;
      if (!this._supportsNativeSpeech()) {
        this._finishSpeech(job, false, true, 'no-language-voice');
        this._status('เปิดเสียงคำนี้ไม่ได้ ใช้ปุ่มดูคำเพื่อฝึกต่อได้');
        return;
      }
      // Reuse the same job, Promise and completion callback. No momentary mix
      // reset, queued duplicate, second callback, or different-language voice.
      job.kind = 'native';
      job.started = false;
      job.voiceDeadline = Date.now() + 1400;
      this._lastSpeech.source = 'device';
      this._lastSpeech.voice = '';
      this._lastSpeech.status = 'queued';
      this._tryStartSpeech(job);
    }

    _tryStartSpeech(job) {
      if (!job || job.kind !== 'native' || job.settled || job.started || this._speechJob !== job || this._disposed) return;
      if (job.voiceWaitTimer !== null) {
        global.clearTimeout(job.voiceWaitTimer);
        job.voiceWaitTimer = null;
      }
      this.refreshVoices();
      const voice = this._languageVoices[job.lang];
      if (!voice) {
        if (Date.now() < job.voiceDeadline) {
          job.voiceWaitTimer = global.setTimeout(() => this._tryStartSpeech(job), 160);
          return;
        }
        this._status(this._missingTextMessage(job.lang));
        this._finishSpeech(job, false, true, 'no-language-voice');
        return;
      }
      let utterance;
      try {
        utterance = new global.SpeechSynthesisUtterance(job.text);
        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.rate = job.slow ? 0.82 : 0.95;
        utterance.pitch = 1;
        utterance.volume = this.volume;
      } catch (_) {
        this._finishSpeech(job, false, true, 'device-error');
        this._status('เปิดเสียงอ่านไม่ได้ เลือกโหมดช่วยอ่านเพื่อเล่นต่อได้');
        return;
      }
      job.utterance = utterance;
      job.started = true;
      this._lastSpeech.voice = this._voiceId(voice);
      const playTimeout = clamp(4000 + Array.from(job.text).length * 220 / utterance.rate, 8000, 45000);
      const timedOut = () => {
        if (this._speechJob !== job || job.settled) return;
        this._cancelSpeech(true, 'timeout');
        this._status('เสียงอ่านไม่ตอบสนอง ลองกดฟังอีกครั้ง หรือใช้โหมดช่วยอ่าน');
      };
      utterance.onstart = () => {
        if (job.settled || this._speechJob !== job) return;
        this._lastSpeech.status = 'playing';
        if (job.watchdog !== null) global.clearTimeout(job.watchdog);
        job.watchdog = global.setTimeout(timedOut, playTimeout);
      };
      utterance.onend = () => this._finishSpeech(job, true, true);
      utterance.onerror = (event) => {
        if (job.settled || this._speechJob !== job) return;
        this._finishSpeech(job, false, true, event && event.error || 'device-error');
        if (!event || (event.error !== 'interrupted' && event.error !== 'canceled')) {
          this._status('อ่านเสียงไม่ได้ในครั้งนี้ ลองกดฟังอีกครั้ง หรือเลือกโหมดช่วยอ่าน');
        }
      };
      job.watchdog = global.setTimeout(timedOut, 8000);
      try {
        if (this._speech.paused && typeof this._speech.resume === 'function') this._speech.resume();
        this._speech.speak(utterance);
      } catch (_) {
        this._finishSpeech(job, false, true, 'device-error');
        this._status('เปิดเสียงอ่านไม่ได้ เลือกโหมดช่วยอ่านเพื่อเล่นต่อได้');
      }
    }

    _finishSpeech(job, completed, notify, reason = '') {
      if (!job || job.settled) return;
      job.settled = true;
      if (job.voiceWaitTimer !== null) global.clearTimeout(job.voiceWaitTimer);
      if (job.watchdog !== null) global.clearTimeout(job.watchdog);
      if (job.utterance) {
        job.utterance.onstart = null;
        job.utterance.onend = null;
        job.utterance.onerror = null;
      }
      const current = this._speechJob === job;
      if (current && job.media) this._releaseRecordedMedia(job);
      if (current) {
        this._lastSpeech.status = completed ? 'completed' : (reason && reason !== 'cancelled' ? 'failed' : 'cancelled');
        this._lastSpeech.reason = completed ? '' : reason || 'cancelled';
        this._lastSpeech.completed = !!completed;
        this._speechJob = null;
        this._speaking = false;
        this._updateMix();
      }
      job.resolve(!!completed);
      if (current && notify) {
        try { this.onSpeechEnd(!!completed); } catch (_) {}
      }
    }

    _cancelSpeech(notify, reason = 'cancelled') {
      const job = this._speechJob;
      if (job) {
        this._finishSpeech(job, false, false, reason);
        try { if (job.kind === 'native' && this._speech) this._speech.cancel(); } catch (_) {}
        // A UI callback may immediately request another utterance. Notify only
        // after cancellation so that the new utterance cannot be cancelled here.
        if (notify) {
          try { this.onSpeechEnd(false); } catch (_) {}
        }
      }
    }

    stopSpeech() {
      this._cancelSpeech(true);
      if (!this._speechJob && this._recordedAudio) {
        try { this._recordedAudio.pause(); } catch (_) {}
      }
    }

    setMuted(value) {
      this.muted = !!value;
      if (this.muted) this.stopSpeech();
      this._updateMix();
    }

    setMusic(value) {
      this.music = !!value;
      this._updateMix();
      if (this.music) this._startMusicClock();
    }

    setVolume(value) {
      const number = Number(value);
      if (!Number.isFinite(number)) return;
      this.volume = clamp(number, 0, 1);
      if (this.volume === 0) this.stopSpeech();
      if (this._speechJob && this._speechJob.media) this._speechJob.media.volume = this.volume;
      this._updateMix();
    }

    setStudyMode(value) {
      this.studyMode = !!value;
      this._updateMix();
    }

    setSfxVolume(value) {
      if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return;
      const number = Number(value);
      if (!Number.isFinite(number)) return;
      this.sfxVolume = clamp(number, 0, 1);
      this._updateMix();
    }

    setMusicVolume(value) {
      if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return;
      const number = Number(value);
      if (!Number.isFinite(number)) return;
      this.musicVolume = clamp(number, 0, 1);
      this._updateMix();
      if (this.musicVolume > 0) this._startMusicClock();
    }

    dispose() {
      if (this._disposed) return;
      this._cancelSpeech(false);
      this._disposed = true;
      if (this._recordedAudio) {
        try {
          this._recordedAudio.pause();
          this._recordedAudio.removeAttribute('src');
          this._recordedAudio.load();
        } catch (_) {}
        this._recordedAudio = null;
      }
      if (this._musicTimer !== null) global.clearTimeout(this._musicTimer);
      this._musicTimer = null;
      this._musicPlaying = false;
      this._musicClockTime = null;
      if (this._speech) {
        if (typeof this._speech.removeEventListener === 'function') {
          this._speech.removeEventListener('voiceschanged', this._voiceHandler);
        } else if (this._speech.onvoiceschanged === this._propertyVoiceHandler) {
          this._speech.onvoiceschanged = this._previousVoiceHandler;
        }
      }
      if (global.document && typeof global.document.removeEventListener === 'function') {
        global.document.removeEventListener('visibilitychange', this._visibilityHandler);
      }
      if (typeof global.removeEventListener === 'function') {
        global.removeEventListener('pagehide', this._pageHideHandler);
      }
      for (const entry of this._activeVoices) {
        try { entry.source.stop(); } catch (_) {}
        for (const node of [entry.source, entry.envelope, entry.filter, entry.panner]) {
          if (node) { try { node.disconnect(); } catch (_) {} }
        }
      }
      this._activeVoices.clear();
      for (const node of [this._sfxBus, this._musicBus, this._compressor, this._limiter, this._master]) {
        if (node) { try { node.disconnect(); } catch (_) {} }
      }
      if (this.ctx && this.ctx.state !== 'closed') {
        try { const closing = this.ctx.close(); if (closing && closing.catch) closing.catch(() => {}); } catch (_) {}
      }
      this.ctx = null;
      this._noiseBuffer = null;
    }
  }

  global.WordcraftAudio = WordcraftAudio;
})(typeof window !== 'undefined' ? window : globalThis);
