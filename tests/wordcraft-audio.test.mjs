import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../wordcraft/audio.js', import.meta.url), 'utf8');
const thai = { voiceURI: 'device-th', name: 'Thai Natural', lang: 'th-TH', localService: true };
const english = { voiceURI: 'device-en', name: 'English Neural', lang: 'en-US', localService: false };
const french = { voiceURI: 'device-fr', name: 'French Natural', lang: 'fr-FR', localService: true };
const recordings = { 'th|แมว': 'speech/th-009.mp3', 'en|cat': 'speech/en-001.mp3' };
const metadata = { schemaVersion: 2, engine: 'edge-tts',
  voices: { th: 'th-TH-PremwadeeNeural', en: 'en-US-AriaNeural' }, humanPronunciationReviewed: false };

function harness(options = {}) {
  let now = 1000, timerId = 0;
  const timers = new Map(), voices = [...(options.voices || [thai, english, french])];
  const utterances = [], media = [], completed = [], statuses = [], voiceListeners = new Map();
  const synth = {
    getVoices: () => voices,
    addEventListener: (event, handler) => voiceListeners.set(event, handler),
    removeEventListener: event => voiceListeners.delete(event),
    speak(utterance) { utterances.push(utterance); utterance.onstart?.(); },
    cancelCount: 0,
    cancel() { this.cancelCount++; utterances.at(-1)?.onerror?.({ error: 'canceled' }); }
  };
  class FakeAudio {
    constructor() {
      if (options.audioThrows) throw new Error('Audio unavailable');
      this.src = ''; this.duration = 1.2; this.currentTime = 0; this.paused = true; this.ended = false;
      this.history = []; media.push(this);
    }
    setAttribute() {}
    removeAttribute(name) { if (name === 'src') this.src = ''; }
    load() {}
    play() {
      this.paused = false; this.ended = false; this.history.push(this.src);
      if (options.rejectRecordings && this.src.startsWith('speech/')) {
        const error = new Error('Playback rejected'); error.name = 'NotAllowedError'; return Promise.reject(error);
      }
      return Promise.resolve();
    }
    pause() { this.paused = true; }
  }
  const context = vm.createContext({
    console,
    Date: class extends Date { static now() { return now; } },
    setTimeout(fn, delay = 0) { const id = ++timerId; timers.set(id, { fn, at: now + delay }); return id; },
    clearTimeout: id => timers.delete(id),
    Audio: FakeAudio,
    speechSynthesis: options.native === false ? undefined : synth,
    SpeechSynthesisUtterance: options.native === false ? undefined : class {
      constructor(text) { if (options.utteranceThrows) throw new Error('Voice unavailable'); this.text = text; }
    },
    document: { hidden: false, addEventListener() {}, removeEventListener() {} },
    WORDCRAFT_SPEECH: options.recordings || recordings,
    WORDCRAFT_SPEECH_META: options.legacy ? undefined : options.metadata || metadata
  });
  vm.runInContext(source, context);
  const audio = new context.WordcraftAudio({ onSpeechEnd: value => completed.push(value), onStatus: value => statuses.push(value) });
  const advance = ms => {
    const until = now + ms;
    for (let guard = 0; guard < 1000; guard++) {
      const next = [...timers].filter(([, timer]) => timer.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) { now = until; return; }
      timers.delete(next[0]); now = next[1].at; next[1].fn();
    }
    throw new Error('Unexpected timer loop');
  };
  return { audio, context, media, synth, voices, utterances, completed, statuses, timers, advance,
    voicesChanged: () => voiceListeners.get('voiceschanged')?.() };
}

test('legacy MMS never plays and an available exact-language natural device voice is used', async () => {
  const h = harness({ legacy: true }); await h.audio.unlock();
  const pending = h.audio.speak('แมว', 'th');
  assert.equal(h.media.length, 0);
  assert.equal(h.utterances[0].voice.voiceURI, thai.voiceURI);
  assert.equal(h.audio.voiceStatus().legacyDisabled, true);
  assert.equal(h.audio.voiceStatus().recordingCounts.total, 0);
  h.utterances[0].onend(); assert.equal(await pending, true);
  assert.equal(h.audio.getSpeechDiagnostics().source, 'device');
  assert.deepEqual(h.completed, [true]);
});

test('legacy pack and a wrong-language-only device never permit guessing or wrong-language speech', async () => {
  const h = harness({ legacy: true, voices: [english] }); await h.audio.unlock();
  assert.equal(h.audio.canSpeak('แมว', 'th'), false);
  const pending = h.audio.speak('แมว', 'th'); h.advance(1500);
  assert.equal(await pending, false); assert.equal(h.utterances.length, 0);
  assert.equal(h.audio.getSpeechDiagnostics().reason, 'no-language-voice');
  assert.deepEqual(h.completed, [false]);
});

test('qualified natural recording has priority, correct counts, normal pitch and gentle slow mode', async () => {
  const h = harness(); await h.audio.unlock();
  const first = h.audio.speak('แมว', 'th'); const media = h.media[0];
  assert.equal(media.src, 'speech/th-009.mp3'); assert.equal(media.playbackRate, 1);
  assert.equal(h.utterances.length, 0); assert.equal(h.audio.voiceStatus().recordingCounts.total, 2);
  assert.equal(h.audio.voiceStatus().pack.pronunciationReviewed, false);
  media.onplaying(); media.onended(); assert.equal(await first, true);
  const second = h.audio.speak('cat', 'en', true);
  assert.equal(media.playbackRate, 0.9); assert.equal(media.preservesPitch, true);
  media.onplaying(); media.onended(); assert.equal(await second, true);
});

test('device preview and saved source/voice preference remain restricted to the requested language', async () => {
  const alternate = { voiceURI: 'alternate-th', name: 'Thai Basic', lang: 'th-TH', localService: true };
  const h = harness({ voices: [thai, english, alternate] }); await h.audio.unlock();
  h.audio.setVoicePreference('th', alternate.voiceURI);
  assert.equal(h.audio.getVoices('th').find(v => v.selected).id, alternate.voiceURI);
  const p = h.audio.speak('แมว', 'th', false, { source: 'device' });
  assert.equal(h.utterances[0].voice.voiceURI, alternate.voiceURI);
  h.utterances[0].onend(); await p;
  h.audio.setSpeechSource('device'); h.audio.setVoicePreference('th', english.voiceURI);
  const q = h.audio.speak('แมว', 'th'); assert.equal(h.utterances[1].lang, 'th-TH');
  h.utterances[1].onend(); await q;
  assert.equal(h.audio.getSpeechDiagnostics().sourcePreference, 'device');
  assert.equal(h.audio.getVoices('fr').length, 0);
});

test('failed recording continues through the same request to device speech with one completion', async () => {
  const h = harness(); await h.audio.unlock();
  const pending = h.audio.speak('แมว', 'th'); const originalJob = h.audio._speechJob;
  const media = h.media[0], staleError = media.onerror, staleEnd = media.onended;
  media.error = { name: 'NotSupportedError' }; media.onerror();
  assert.equal(h.audio._speechJob, originalJob); assert.equal(h.audio._speaking, true);
  assert.equal(media.src, ''); assert.equal(h.utterances.length, 1);
  assert.equal(h.utterances[0].voice.voiceURI, thai.voiceURI); assert.deepEqual(h.completed, []);
  staleError(); staleEnd(); assert.equal(h.utterances.length, 1); assert.deepEqual(h.completed, []);
  h.utterances[0].onend(); assert.equal(await pending, true);
  const d = h.audio.getSpeechDiagnostics();
  assert.equal(d.source, 'device'); assert.equal(d.fallbackFrom, 'recorded');
  assert.equal(d.fallbackReason, 'NotSupportedError'); assert.deepEqual(h.completed, [true]);
});

test('failed recording without native speech resolves false once and releases its media request', async () => {
  const h = harness({ native: false }); await h.audio.unlock();
  const pending = h.audio.speak('cat', 'en'); h.media[0].onerror();
  assert.equal(await pending, false); assert.equal(h.media[0].src, '');
  assert.equal(h.audio._speaking, false); assert.deepEqual(h.completed, [false]);
  assert.equal(h.audio.getSpeechDiagnostics().reason, 'no-language-voice');
});

test('recording fallback never substitutes a different language when device voices are missing', async () => {
  const h = harness({ voices: [english] }); await h.audio.unlock();
  const pending = h.audio.speak('แมว', 'th'); h.media[0].onerror(); h.advance(1500);
  assert.equal(await pending, false); assert.equal(h.utterances.length, 0);
  assert.deepEqual(h.completed, [false]);
});

test('cancelling after media-to-device fallback settles once and ignores late native events', async () => {
  const h = harness(); await h.audio.unlock();
  const pending = h.audio.speak('cat', 'en'); h.media[0].onerror();
  const staleEnd = h.utterances[0].onend; h.audio.stopSpeech(); staleEnd();
  assert.equal(await pending, false); assert.deepEqual(h.completed, [false]);
  assert.equal(h.synth.cancelCount, 1); assert.equal(h.timers.size, 0);
  assert.equal(h.audio.getSpeechDiagnostics().status, 'cancelled');
});

test('rapid repeated listening cancels the older request without an extra completion callback', async () => {
  const h = harness(); await h.audio.unlock();
  const first = h.audio.speak('แมว', 'th'); const staleEnd = h.media[0].onended;
  const second = h.audio.speak('cat', 'en'); staleEnd();
  assert.equal(await first, false); assert.deepEqual(h.completed, []);
  h.media[0].onplaying(); h.media[0].onended(); assert.equal(await second, true);
  assert.deepEqual(h.completed, [true]); assert.equal(h.timers.size, 0);
});

test('speech immediately mutes both sound buses, rejects SFX, and keeps them muted through fallback', async () => {
  const h = harness(); await h.audio.unlock();
  const param = () => ({ value: 1, direct: [], ramps: [], cancelAndHoldAtTime() {},
    setValueAtTime(v) { this.value = v; this.direct.push(v); }, setTargetAtTime(v) { this.value = v; this.ramps.push(v); } });
  h.audio.ctx = { currentTime: 1, state: 'running' };
  h.audio._master = { gain: param() }; h.audio._sfxBus = { gain: param() }; h.audio._musicBus = { gain: param() };
  const pending = h.audio.speak('cat', 'en');
  assert.equal(h.audio._sfxBus.gain.direct.at(-1), 0); assert.equal(h.audio._musicBus.gain.direct.at(-1), 0);
  assert.equal(h.audio.sfx('cast'), false); h.media[0].onerror();
  assert.equal(h.audio.sfx('correct'), false); assert.equal(h.audio._sfxBus.gain.value, 0);
  h.utterances[0].onend(); await pending; assert.equal(h.audio._sfxBus.gain.value, 1);
});

test('late exact-language voices can satisfy a recording fallback without duplicate requests', async () => {
  const h = harness({ voices: [english] }); await h.audio.unlock();
  const pending = h.audio.speak('แมว', 'th'); h.media[0].onerror(); h.advance(300);
  h.voices.push(thai); h.voicesChanged(); h.voicesChanged();
  assert.equal(h.utterances.length, 1); assert.equal(h.utterances[0].lang, 'th-TH');
  h.utterances[0].onend(); assert.equal(await pending, true); assert.equal(h.timers.size, 0);
});

test('metadata and path checks exclude mixed-language or remote recordings', async () => {
  const h = harness({ recordings: { 'th|แมว': 'speech/en-001.mp3', 'en|cat': 'https://example.com/cat.mp3' } });
  assert.equal(h.audio.voiceStatus().recordingCounts.total, 0);
  const bad = harness({ metadata: { ...metadata, engine: 'facebook/mms-tts-tha' } });
  assert.equal(bad.audio.voiceStatus().legacyDisabled, true);
  assert.equal(bad.audio.voiceStatus().recordingCounts.total, 0);
});

test('actual content-addressed natural pack paths play, but wrong language and traversal paths are rejected', async () => {
  // Exact cat path from the 17 December natural-voice probe audit.
  const path = 'speech-natural/en/6a036cf59b8bf778719fd485.mp3';
  const h = harness({ recordings: { 'en|cat': path,
    'th|แมว': path, 'en|dog': 'speech-natural/en/../6a036cf59b8bf778719fd485.mp3' } });
  await h.audio.unlock(); assert.equal(h.audio.voiceStatus().recordingCounts.total, 1);
  const pending = h.audio.speak('cat', 'en'); assert.equal(h.media[0].src, path);
  h.media[0].onended(); assert.equal(await pending, true); assert.equal(h.utterances.length, 0);
  const old = harness({ legacy: true, recordings: { 'en|cat': path } });
  assert.equal(old.audio.voiceStatus().recordingCounts.total, 0, 'New filename alone cannot qualify legacy metadata');
});

test('unavailable Audio construction falls back once, and native constructor failures resolve false', async () => {
  const h = harness({ audioThrows: true }); await h.audio.unlock();
  const pending = h.audio.speak('cat', 'en'); assert.equal(h.utterances.length, 1);
  h.utterances[0].onend(); assert.equal(await pending, true); assert.deepEqual(h.completed, [true]);
  const broken = harness({ utteranceThrows: true }); await broken.audio.unlock();
  const failed = broken.audio.speak('cat', 'en'); broken.media[0].onerror();
  assert.equal(await failed, false); assert.deepEqual(broken.completed, [false]);
});

test('a rejected media play Promise falls back once and a resolved play Promise is not completion', async () => {
  const h = harness({ rejectRecordings: true }); await h.audio.unlock();
  const pending = h.audio.speak('cat', 'en'); await Promise.resolve(); await Promise.resolve();
  assert.equal(h.utterances.length, 1); assert.deepEqual(h.completed, []);
  assert.equal(h.audio.getSpeechDiagnostics().fallbackReason, 'NotAllowedError');
  h.utterances[0].onend(); assert.equal(await pending, true); assert.deepEqual(h.completed, [true]);
  const mediaOnly = harness(); await mediaOnly.audio.unlock();
  let settled = false;
  const clip = mediaOnly.audio.speak('cat', 'en').then(value => { settled = true; return value; });
  await Promise.resolve(); await Promise.resolve(); assert.equal(settled, false);
  mediaOnly.media[0].onended(); assert.equal(await clip, true);
});

test('stalled recording watchdog uses exact-language fallback without completing the request early', async () => {
  const h = harness(); await h.audio.unlock();
  const pending = h.audio.speak('แมว', 'th'); h.media[0].onplaying(); h.advance(8000);
  assert.equal(h.utterances.length, 1); assert.equal(h.utterances[0].lang, 'th-TH');
  assert.equal(h.audio.getSpeechDiagnostics().fallbackReason, 'recording-timeout');
  assert.deepEqual(h.completed, []);
  h.utterances[0].onend(); assert.equal(await pending, true); assert.equal(h.timers.size, 0);
});

test('a delayed ended event cannot make the watchdog repeat a completed recording', async () => {
  const h = harness(); await h.audio.unlock();
  const pending = h.audio.speak('cat', 'en');
  const media = h.media[0], queuedEnd = media.onended;
  media.onplaying(); media.currentTime = media.duration; media.ended = true;
  // The media clock finished while the main thread was busy. Its ended event
  // remains queued behind a watchdog task whose deadline has also elapsed.
  h.advance(8000);
  assert.equal(await pending, true); assert.equal(h.utterances.length, 0);
  assert.equal(h.audio.getSpeechDiagnostics().source, 'recorded');
  assert.equal(h.audio.getSpeechDiagnostics().status, 'completed');
  assert.deepEqual(h.completed, [true]); assert.equal(h.timers.size, 0);
  queuedEnd(); assert.deepEqual(h.completed, [true]);

  const notStarted = harness(); await notStarted.audio.unlock();
  const unfinished = notStarted.audio.speak('cat', 'en');
  notStarted.media[0].ended = true; notStarted.advance(8000);
  assert.equal(notStarted.utterances.length, 1, 'A started event is still required before accepting ended state');
  assert.deepEqual(notStarted.completed, []);
  notStarted.utterances[0].onend(); assert.equal(await unfinished, true);
});
