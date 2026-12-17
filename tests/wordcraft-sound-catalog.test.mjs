import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const catalogueSource = readFileSync(new URL('../wordcraft/sound-catalog.js', import.meta.url), 'utf8');
const audioSource = readFileSync(new URL('../wordcraft/audio.js', import.meta.url), 'utf8');
const legacyIds = ['pick', 'wrong', 'correct', 'cast', 'hit', 'defeat', 'craft', 'coin', 'level', 'portal', 'build', 'open', 'step', 'boss', 'tap'];

// A real scheduling model, including source end times and AudioParam events.
// It exercises the shipped synth primitives without requiring audio hardware.
function harness() {
  let now = 0, serial = 0, seed = 731;
  const timers = new Map(), documentListeners = new Map(), dispatched = [], changes = [], utterances = [];
  const nodes = [], sources = [];
  class Param {
    constructor(value = 0) { this.value = value; this.events = []; }
    setValueAtTime(value, at) { assert.ok(Number.isFinite(value)); this.value = value; this.events.push(['value', value, at]); }
    exponentialRampToValueAtTime(value, at) { assert.ok(value > 0); this.value = value; this.events.push(['exponential', value, at]); }
    setTargetAtTime(value, at, seconds) { this.value = value; this.events.push(['target', value, at, seconds]); }
    cancelAndHoldAtTime(at) { this.events.push(['hold', at]); }
    cancelScheduledValues(at) { this.events.push(['cancel', at]); }
  }
  class Node {
    constructor(kind) { this.kind = kind; this.connections = []; this.disconnected = false; nodes.push(this); }
    connect(node) { assert.ok(node); this.connections.push(node); return node; }
    disconnect() { this.disconnected = true; this.connections = []; }
  }
  class Source extends Node {
    constructor(kind) {
      super(kind); this.frequency = new Param(); this.detune = new Param(); this.starts = []; this.stops = [];
      this.endAt = Infinity; this.ended = false; sources.push(this);
    }
    start(at = now / 1000, offset = 0) {
      this.starts.push([at, offset]);
      if (this.kind === 'buffer' && this.buffer && !this.loop) this.endAt = at + this.buffer.length / this.buffer.sampleRate;
    }
    stop(at = now / 1000) { this.stops.push(at); this.endAt = at; }
  }
  class Context {
    constructor() { this.state = 'running'; this.sampleRate = 24000; this.destination = new Node('destination'); }
    get currentTime() { return now / 1000; }
    createGain() { const n = new Node('gain'); n.gain = new Param(1); return n; }
    createOscillator() { return new Source('oscillator'); }
    createBufferSource() { return new Source('buffer'); }
    createBiquadFilter() { const n = new Node('filter'); n.frequency = new Param(); n.Q = new Param(); return n; }
    createStereoPanner() { const n = new Node('panner'); n.pan = new Param(); return n; }
    createWaveShaper() { const n = new Node('waveshaper'); n.curve = null; n.oversample = 'none'; return n; }
    createDynamicsCompressor() {
      const n = new Node('compressor');
      for (const p of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[p] = new Param();
      return n;
    }
    createBuffer(channels, length, sampleRate) { return { length, sampleRate, getChannelData: () => new Float32Array(length) }; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
  }
  const document = { hidden: false,
    addEventListener: (id, fn) => documentListeners.set(id, fn), removeEventListener: id => documentListeners.delete(id) };
  const context = vm.createContext({
    console, AudioContext: Context, document,
    Date: class extends Date { static now() { return now; } },
    setTimeout(fn, delay = 0) { const id = ++serial; timers.set(id, { fn, at: now + delay }); return id; },
    clearTimeout: id => timers.delete(id),
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    dispatchEvent: event => { dispatched.push(event); return true; }, addEventListener() {}, removeEventListener() {},
    speechSynthesis: {
      getVoices: () => [{ voiceURI: 'en-clear', name: 'English clear', lang: 'en-US', localService: true }],
      addEventListener() {}, removeEventListener() {}, cancel() {},
      speak(utterance) { utterances.push(utterance); utterance.onstart?.(); }
    },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } }
  });
  vm.runInContext(catalogueSource, context);
  vm.runInContext(audioSource, context);
  const audio = new context.WordcraftAudio({
    random() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; },
    onMusicChange: status => changes.push(status)
  });
  const advance = milliseconds => {
    const until = now + milliseconds;
    for (let guard = 0; guard < 50000; guard++) {
      const timer = [...timers].filter(([, t]) => t.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      const end = sources.filter(s => !s.ended && s.endAt * 1000 <= until).sort((a, b) => a.endAt - b.endAt)[0];
      const time = Math.min(timer ? timer[1].at : Infinity, end ? end.endAt * 1000 : Infinity);
      if (!Number.isFinite(time)) { now = until; return; }
      now = Math.max(now, time);
      for (const s of sources) if (!s.ended && s.endAt * 1000 <= now + .000001) { s.ended = true; s.onended?.(); }
      if (timer && timer[1].at <= now) { timers.delete(timer[0]); timer[1].fn(); }
    }
    throw new Error('Unexpected timer loop');
  };
  return { audio, catalogue: context.WORDCRAFT_SOUND_CATALOG, nodes, sources, timers, document, utterances, changes, dispatched, advance,
    visibility(hidden) { document.hidden = hidden; documentListeners.get('visibilitychange')?.(); } };
}

test('catalogue contains exactly 50 new SFX and 10 original scores, safely immutable and separate from legacy IDs', () => {
  const { catalogue: c } = harness();
  assert.equal(c.effects.length, 50); assert.equal(new Set(c.effects.map(e => e.id)).size, 50);
  assert.equal(c.music.length, 10); assert.equal(new Set(c.music.map(m => m.id)).size, 10);
  assert.ok(Object.isFrozen(c) && Object.isFrozen(c.effects) && Object.isFrozen(c.music[0].events[0]));
  for (const e of c.effects) {
    assert.ok(!legacyIds.includes(e.id), e.id); assert.ok(c.categories[e.category] && e.name && e.description);
    assert.ok(e.cooldown >= .04 && e.cooldown <= .5);
    assert.ok(Math.abs(e.duration - Math.max(...e.events.map(n => n.at + n.duration))) <= .00051);
  }
  const effects = c.effects.map(e => JSON.stringify(e.events.map(n => ({
    kind: n.kind, at: n.at / e.duration, duration: n.duration / e.duration,
    type: n.type, filter: n.filter, attack: n.attack, hold: n.hold, pan: n.pan,
    // Relative glides and rhythm survive both pitch transposition and speed scaling.
    glide: n.to ? n.to / n.frequency : 1
  }))));
  assert.equal(new Set(effects).size, 50, 'Effects cannot be the same gestures transposed or sped up');
  const melodyShapes = c.music.map(m => {
    const notes = m.events.filter(e => e.lane === 'melody');
    assert.ok(notes.length >= 14 && m.bars === 8 && m.loops === 2);
    assert.ok(new Set(m.events.map(e => e.lane)).size >= 4, m.id);
    return JSON.stringify(notes.map((e, i) => [e.at, e.duration, Math.round(12 * Math.log2(e.frequency / notes[0].frequency))]));
  });
  assert.equal(new Set(melodyShapes).size, 10, 'Each score has its own rhythm and melodic intervals');
});

test('every sound event has bounded frequencies, output levels and valid note positions', () => {
  const { catalogue: c } = harness();
  for (const score of [...c.effects, ...c.music]) {
    const end = score.beats || score.duration + .00051;
    for (const e of score.events) {
      assert.ok(Number.isFinite(e.at) && e.at >= 0, score.id);
      assert.ok(Number.isFinite(e.duration) && e.duration > 0 && e.at + e.duration <= end, `${score.id}: ${e.at}+${e.duration} <= ${end}`);
      assert.ok(e.volume > 0 && e.volume <= .1, score.id);
      assert.ok(e.frequency >= 40 && e.frequency < 12000, score.id);
      assert.ok(!e.to || e.to >= 40 && e.to < 12000, score.id);
      assert.ok(!e.attack || e.attack > 0 && e.attack < .3, score.id);
      assert.ok(e.kind === 'noise' || ['sine', 'triangle', 'square'].includes(e.type), score.id);
    }
  }
});

test('all 50 new SFX have reachable authored attack or production menu uses, with 60 distinct move palettes', () => {
  const { catalogue: c } = harness();
  const context = vm.createContext({});
  vm.runInContext(readFileSync(new URL('../wordcraft/combat-fx.js', import.meta.url), 'utf8'), context);
  const moves = context.WordcraftCombatFX.moves;
  assert.deepEqual(Object.keys(c.attackCues).sort(), [...moves.map(move => move.pattern)].sort());
  assert.equal(new Set(Object.values(c.attackCues).map(cues => JSON.stringify(cues))).size, 60);
  const effectIds = new Set(c.effects.map(effect => effect.id));
  const used = new Set();
  for (const move of moves) {
    const cues = c.attackCues[move.pattern];
    assert.ok(Object.isFrozen(cues));
    for (const phase of ['telegraph', 'release', 'impact']) {
      assert.ok(effectIds.has(cues[phase]), move.id + ' ' + phase + ': existing synthesizable cue');
      used.add(cues[phase]);
    }
  }
  // Execute the production panel handlers with a minimal DOM boundary: merely
  // listing effects in the gallery or an unused mapping cannot pass coverage.
  const game = readFileSync(new URL('../wordcraft/game.js', import.meta.url), 'utf8');
  const begin = game.indexOf(' function openPanel(');
  const end = game.indexOf("\n $('panel-close').onclick=", begin);
  assert.ok(begin >= 0 && end > begin);
  const calls = [], nodes = new Map();
  const panelContext = vm.createContext({ active: null, adventure: { busy: false }, panel: null,
    lastFocus: null, document: { activeElement: null }, paused() {}, updateNearby() {},
    audio: { stopSpeech() {}, sfx(id) { calls.push(id); used.add(id); } },
    $(id) {
      if (!nodes.has(id)) nodes.set(id, { classList: { add() {}, remove() {} }, focus() {} });
      return nodes.get(id);
    }
  });
  vm.runInContext(game.slice(begin, end), panelContext);
  for (const [kind, cue] of [['settings', 'menu-peek'], ['book', 'page-flip'], ['map', 'map-pin']]) {
    const before = calls.length;
    panelContext.openPanel(kind, '', '');
    panelContext.openPanel(kind, '', '');
    assert.deepEqual(calls.slice(before), [cue], 're-rendering a panel does not repeat its open sound');
    panelContext.closePanel();
    panelContext.closePanel();
    assert.deepEqual(calls.slice(before), [cue, 'menu-back'], 'only an actually open panel plays a close cue');
  }
  assert.deepEqual([...used].sort(), [...effectIds].sort(), 'every new sound is used outside the sound gallery');
});

test('all 50 catalogue effects schedule their actual tone/noise recipes through Web Audio', async () => {
  const h = harness(); h.audio.setMusic(false); await h.audio.unlock();
  for (const e of h.catalogue.effects) {
    const start = h.sources.length;
    assert.equal(h.audio.sfx(e.id), true, e.id);
    const scheduled = h.sources.slice(start);
    assert.equal(scheduled.length, e.events.length, e.id);
    for (const [index, event] of e.events.entries()) {
      const source = scheduled[index];
      assert.equal(source.kind, event.kind === 'noise' ? 'buffer' : 'oscillator');
      assert.ok(Math.abs(source.starts[0][0] - h.audio.ctx.currentTime - event.at) < .00001);
      assert.ok(Math.abs(source.stops[0] - source.starts[0][0] - event.duration - .025) < .00001);
      if (event.kind === 'tone') { assert.equal(source.type, event.type); assert.equal(source.frequency.events[0][1], event.frequency); }
    }
    const status = h.audio.getSoundStatus();
    assert.equal(status.lastSfx.id, e.id); assert.equal(status.lastSfx.voices, e.events.length);
    assert.equal(h.audio.sfx(e.id), false, 'Per-effect cooldown prevents a double-trigger');
    h.advance((e.duration + .1) * 1000);
    assert.equal(h.audio.getSoundStatus().activeVoices, 0, 'Finished voices disconnect');
  }
  assert.equal(h.audio.getSoundStatus().sfxPlayed, 50);
  assert.equal(h.audio.getSoundStatus().effectCount, 50);
  h.audio.dispose(); assert.equal(h.timers.size, 0);
});

test('all old effects and aliases remain playable alongside the new catalogue', async () => {
  const h = harness(); h.audio.setMusic(false); await h.audio.unlock();
  for (const id of [...legacyIds, 'success', 'error', 'collect', 'attack', 'click', 'chest']) {
    assert.equal(h.audio.sfx(id), true, id); h.advance(2000);
  }
  assert.equal(h.audio.getSoundStatus().sfxPlayed, legacyIds.length + 6);
  h.audio.dispose();
});

test('music is gesture-gated, has no immediate repeats and plays every score once per shuffle bag', async () => {
  const h = harness();
  assert.equal(h.audio.sfx('crystal-ring'), false); h.advance(1000); assert.equal(h.sources.length, 0);
  assert.equal(h.audio.getMusicStatus().pausedReason, 'gesture');
  await h.audio.unlock(); h.advance(200);
  const ids = [h.audio.getMusicStatus().id];
  for (let i = 0; i < 29; i++) ids.push(h.audio.nextMusic().id);
  for (let bag = 0; bag < 3; bag++) assert.equal(new Set(ids.slice(bag * 10, bag * 10 + 10)).size, 10);
  for (let i = 1; i < ids.length; i++) assert.notEqual(ids[i], ids[i - 1]);
  assert.equal(h.changes.length, 30); assert.equal(h.dispatched.length, 30);
  assert.equal(h.dispatched[0].type, 'wordcraftmusicchange');
  assert.equal(h.audio.getSoundStatus().musicTransitions, 30);
  assert.equal(h.timers.size, 1, 'Track transitions never create another scheduler');
  h.audio.dispose();
});

test('separate effect level can silence previews while music and speech retain their levels', async () => {
  const h = harness(); await h.audio.unlock();
  assert.equal(typeof h.audio.setSfxVolume, 'function', 'The effects control must have an independent mixer route');
  h.audio.selectMusic('meadow-window'); h.advance(120);
  const master = h.audio.volume, musicGain = h.audio._musicBus.gain.value;
  const played = h.audio.getSoundStatus().sfxPlayed;
  h.audio.setSfxVolume(0);
  assert.equal(h.audio.sfx('slash-leaf'), false);
  assert.equal(h.audio.getSoundStatus().sfxPlayed, played);
  assert.equal(h.audio.volume, master); assert.equal(h.audio._musicBus.gain.value, musicGain);
  assert.equal(h.audio.getMusicStatus().playing, true);
  const speech = h.audio.speak('cat', 'en');
  assert.equal(h.utterances.at(-1).volume, master);
  h.utterances.at(-1).onend(); await speech;
  assert.equal(h.audio._sfxBus.gain.value, 0);
  h.audio.setSfxVolume(.4);
  assert.equal(h.audio.sfx('slash-leaf'), true);
  h.audio.dispose();
});

test('silencing only music pauses its cursor and keeps effect previews available', async () => {
  const h = harness(); await h.audio.unlock();
  assert.equal(typeof h.audio.setMusicVolume, 'function', 'The music control must not change the master or effects');
  h.audio.selectMusic('meadow-window'); h.advance(1200);
  h.audio.setMusicVolume(0);
  const paused = h.audio.getMusicStatus(), master = h.audio.volume;
  assert.equal(paused.pausedReason, 'music-volume'); assert.equal(paused.playing, false);
  assert.equal(h.audio.sfx('slash-leaf'), true);
  h.advance(2500);
  assert.equal(h.audio.getMusicStatus().elapsedSeconds, paused.elapsedSeconds);
  h.audio.setMusicVolume(.6); h.advance(100);
  assert.equal(h.audio.getMusicStatus().id, paused.id);
  assert.equal(h.audio.getMusicStatus().playing, true);
  assert.equal(h.audio.volume, master);
  h.audio.dispose();
});

test('changing channel levels during speech stays silent and restores the chosen mix afterward', async () => {
  const h = harness(); await h.audio.unlock();
  assert.equal(typeof h.audio.setSfxVolume, 'function'); assert.equal(typeof h.audio.setMusicVolume, 'function');
  h.audio.setSfxVolume(.4); h.audio.setMusicVolume(.6);
  const expectedSfx = h.audio._sfxBus.gain.value, expectedMusic = h.audio._musicBus.gain.value;
  const speech = h.audio.speak('cat', 'en');
  h.audio.setSfxVolume(.2); h.audio.setMusicVolume(.3);
  assert.equal(h.audio._sfxBus.gain.value, 0); assert.equal(h.audio._musicBus.gain.value, 0);
  assert.equal(h.audio.sfx('slash-leaf'), false);
  h.utterances.at(-1).onend(); await speech;
  assert.ok(Math.abs(h.audio._sfxBus.gain.value - expectedSfx / 2) < 1e-8);
  assert.ok(Math.abs(h.audio._musicBus.gain.value - expectedMusic / 2) < 1e-8);
  h.audio.setMuted(true); h.audio.setSfxVolume(1); h.audio.setMusicVolume(1);
  assert.equal(h.audio._master.gain.value, 0); assert.equal(h.audio.sfx('slash-leaf'), false);
  h.audio.dispose();
});

test('all 10 tracks are directly selectable, and selection does not enable disabled music', async () => {
  const h = harness(); h.audio.setMusic(false); await h.audio.unlock();
  const base = h.sources.length;
  assert.equal(h.audio.selectMusic('not-a-track'), false);
  for (const m of h.catalogue.music) {
    const selected = h.audio.selectMusic(m.id);
    assert.equal(selected.id, m.id); assert.equal(selected.pausedReason, 'disabled');
    const transitions = h.changes.length;
    assert.equal(h.audio.selectMusic(m.id).id, m.id); assert.equal(h.changes.length, transitions);
  }
  h.advance(500); assert.equal(h.sources.length, base);
  h.audio.setMusic(true); h.advance(500);
  assert.equal(h.audio.getMusicStatus().playing, true); assert.ok(h.sources.length > base);
  h.audio.dispose();
});

test('reselecting a paused song starts it immediately at its saved position without duplicate notes', async () => {
  const h = harness(); await h.audio.unlock(); h.audio.selectMusic('meadow-window'); h.advance(700);
  h.audio.setMusic(false);
  const paused = h.audio.getMusicStatus(); h.advance(300);
  h.audio.setMusic(true);
  const selected = h.audio.selectMusic(paused.id);
  assert.equal(selected.playing, true, 'One explicit preview must report the resumed song before the next timer');
  assert.equal(selected.elapsedSeconds, paused.elapsedSeconds, 'Reselecting must not restart the score');
  const sources = h.sources.length;
  h.audio.selectMusic(paused.id); assert.equal(h.sources.length, sources, 'Repeated selection cannot duplicate notes');
  assert.equal(h.timers.size, 1);
  h.audio.setMuted(true); assert.equal(h.audio.selectMusic(paused.id).playing, false);
  h.audio.dispose();
});

test('music schedules full layered scores, loops twice and then moves to another composition', async () => {
  const h = harness(); await h.audio.unlock(); h.audio.selectMusic('moss-teacup');
  const m = h.catalogue.music.find(t => t.id === 'moss-teacup');
  const seconds = m.beats * 60 / m.bpm;
  h.advance(400);
  const musicVoices = [...h.audio._activeVoices].filter(v => v.bus === 'music');
  assert.ok(musicVoices.length >= 5, 'Lead, three chord notes and bass start together');
  assert.ok(musicVoices.some(v => v.filter), 'Warm instrumental low-pass filters are used');
  h.advance((seconds - .4 + .2) * 1000);
  assert.equal(h.audio.getMusicStatus().id, m.id); assert.equal(h.audio.getMusicStatus().loop, 2);
  h.advance(seconds * 1000 + 150);
  assert.notEqual(h.audio.getMusicStatus().id, m.id); assert.equal(h.audio.getSoundStatus().musicTransitions, 2);
  assert.equal(h.timers.size, 1);
  assert.ok(h.audio.getSoundStatus().activeVoices <= 32);
  h.audio.dispose();
});

test('study, hidden and mute pause music without a catch-up burst; explicit sound-gallery SFX remain usable', async () => {
  const h = harness(); await h.audio.unlock(); h.advance(1000);
  h.audio.setStudyMode(true);
  const before = h.audio.getMusicStatus();
  assert.equal(before.pausedReason, 'study'); assert.equal(before.playing, false);
  assert.equal([...h.audio._activeVoices].filter(v => v.bus === 'music').length, 0);
  assert.equal(h.audio.sfx('menu-peek'), true);
  h.advance(10000); assert.equal(h.audio.getMusicStatus().elapsedSeconds, before.elapsedSeconds);
  h.audio.setStudyMode(false); h.advance(500);
  assert.ok(h.audio.getMusicStatus().elapsedSeconds < before.elapsedSeconds + .6);
  h.visibility(true); const hidden = h.audio.getMusicStatus().elapsedSeconds;
  assert.equal(h.audio.sfx('menu-peek'), false); assert.equal(h.audio.getMusicStatus().pausedReason, 'hidden');
  h.advance(3000); assert.equal(h.audio.getMusicStatus().elapsedSeconds, hidden);
  h.visibility(false); h.advance(300); assert.equal(h.audio.getMusicStatus().playing, true);
  h.audio.setMuted(true); assert.equal(h.audio.getSoundStatus().activeVoices, 0);
  assert.equal(h.audio.sfx('menu-peek'), false); assert.equal(h.audio.getMusicStatus().pausedReason, 'muted');
  h.audio.setMuted(false); h.advance(300); assert.equal(h.audio.getMusicStatus().playing, true);
  h.audio.dispose();
});

test('native listening silences all active music and SFX immediately and resumes only after completion', async () => {
  const h = harness(); await h.audio.unlock(); h.advance(500);
  const restoredSfxGain = h.audio._sfxBus.gain.value;
  h.audio.sfx('moon-warp'); assert.ok(h.audio.getSoundStatus().activeVoices > 0);
  const speech = h.audio.speak('cat', 'en');
  assert.equal(h.audio.getMusicStatus().pausedReason, 'speech');
  assert.equal(h.audio._sfxBus.gain.events.at(-1)[0], 'value'); assert.equal(h.audio._sfxBus.gain.value, 0);
  assert.equal(h.audio._musicBus.gain.events.at(-1)[0], 'value'); assert.equal(h.audio._musicBus.gain.value, 0);
  assert.equal(h.audio.getSoundStatus().activeVoices, 0);
  const sources = h.sources.length; h.advance(2000);
  assert.equal(h.sources.length, sources); assert.equal(h.audio.sfx('parry-star'), false);
  h.utterances[0].onend(); assert.equal(await speech, true); h.advance(500);
  assert.equal(h.audio.getMusicStatus().playing, true); assert.equal(h.audio._sfxBus.gain.value, restoredSfxGain);
  assert.ok(h.audio._musicBus.gain.value > 0);
  h.audio.dispose();
});

test('rapid effects respect the 32-voice cap and disposal releases all oscillators, filters and timers', async () => {
  const h = harness(); await h.audio.unlock(); h.advance(250);
  for (const e of h.catalogue.effects) h.audio.sfx(e.id);
  assert.equal(h.audio.getSoundStatus().activeVoices, 32);
  const before = h.sources.length; assert.equal(h.audio.sfx('tap'), false); assert.equal(h.sources.length, before);
  const live = [...h.audio._activeVoices]; const context = h.audio.ctx;
  h.audio.dispose();
  assert.equal(h.audio.getSoundStatus().activeVoices, 0); assert.equal(h.audio.getMusicStatus().pausedReason, 'disposed');
  assert.equal(h.timers.size, 0); assert.equal(context.state, 'closed');
  for (const voice of live) {
    assert.ok(voice.source.stops.length > 0);
    for (const node of [voice.source, voice.envelope, voice.filter, voice.panner]) if (node) assert.equal(node.disconnected, true);
  }
  assert.equal(h.audio.nextMusic(), false); assert.equal(h.audio.selectMusic('meadow-window'), false);
});
