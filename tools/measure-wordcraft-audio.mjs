import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import vm from 'node:vm';

// This is a signal-level release gate, not a speaker-volume or listening test.
// It renders the shipped oscillators, filters, envelopes, compressor and master
// gain into Chromium's actual OfflineAudioContext destination. No intermediate
// analyser, DSP reimplementation, normalisation or output gain is substituted.
const root = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({ options: { 'baseline-ref': { type: 'string', default: '09e36e8' },
  out: { type: 'string', default: 'qa/wordcraft-audio-levels' }, help: { type: 'boolean' } } });
if (values.help) {
  console.log('node tools/measure-wordcraft-audio.mjs [--baseline-ref=09e36e8] [--out=qa/wordcraft-audio-levels]\n' +
    'Requires Playwright Chromium and the immutable baseline commit in git history. Writes final-output PCM metrics and short before/after WAVs.');
  process.exit(0);
}
assert.match(values['baseline-ref'], /^[a-f0-9]{7,40}$/i, 'Baseline must be an immutable commit ID');
const output = resolve(root, values.out);
await mkdir(output, { recursive: true });
const started = Date.now();
const report = { passed: false, startedAt: new Date().toISOString(), checks: [], errors: [],
  measurement: { engine: 'Chromium native OfflineAudioContext', sampleRate: 48000, channels: 2,
    point: 'Final AudioDestinationNode, after production master gain', masterVolume: .70,
    activeWindowMs: 20, activeGateRelativeDb: -30, activeGateAbsoluteDb: -70,
    activeRms: 'Energy-weighted RMS of 20 ms stereo windows above both gates, relative to the loudest window. Full-interval RMS and active fraction are also reported.',
    scheduling: 'Production music timers run on native offline-render suspensions at their original deadlines. Native oscillator/filter/compressor processing and 32-voice budget are unchanged.',
    limitation: 'Digital level regression gate; does not establish hardware sound pressure, device loudness, or human listening quality.' },
  thresholds: { sfx: { peakDbMin: -24, activeRmsDbMin: -36, improvementDbMin: 10 },
    music: { peakDbMin: -24, activeRmsDbMin: -34, rmsDbMin: -36, improvementDbMin: 16 },
    maxPeakDb: -1, clippedSamples: 0, nonFiniteSamples: 0 },
  sources: {}, effects: [], music: [], stress: {}, policy: {}, samples: [] };
let browser;
const check = (condition, message) => { if (!condition) report.errors.push(message); };
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
const hash = text => createHash('sha256').update(text).digest('hex');

async function loadSource(version) {
  const reference = (version === 'baseline' ? git(['rev-parse', '--verify', values['baseline-ref'] + '^{commit}']) : git(['rev-parse', 'HEAD'])).trim();
  const source = {};
  for (const file of ['audio.js', 'sound-catalog.js']) {
    source[file] = version === 'baseline' ? git(['show', reference + ':wordcraft/' + file]) :
      await readFile(resolve(root, 'wordcraft', file), 'utf8');
  }
  const sandbox = { window: {} };
  vm.runInNewContext(source['sound-catalog.js'], sandbox, { filename: version + '-sound-catalog.js' });
  const catalog = JSON.parse(JSON.stringify(sandbox.window.WORDCRAFT_SOUND_CATALOG));
  assert.equal(catalog.effects.length, 50, version + ': all 50 effects');
  assert.equal(catalog.music.length, 10, version + ': all 10 tracks');
  assert.equal(new Set(catalog.effects.map(x => x.id)).size, 50, version + ': unique effects');
  assert.equal(new Set(catalog.music.map(x => x.id)).size, 10, version + ': unique tracks');
  report.sources[version] = { commit: reference, audioSha256: hash(source['audio.js']),
    catalogSha256: hash(source['sound-catalog.js']) };
  return { audioSource: source['audio.js'], catalogSource: source['sound-catalog.js'], catalog };
}

// Everything inside this function executes in the browser. The context facade
// changes only the scheduling API that OfflineAudioContext lacks: it exposes a
// running scheduling state between offline suspensions and virtualises timers.
// Every audio node, AudioParam and destination is the native browser object.
async function renderInBrowser({ audioSource, catalogSource, specification }) {
  const rate = 48000, quantum = 128;
  const native = new OfflineAudioContext(2, Math.ceil(specification.seconds * rate), rate);
  const timers = new Map(), actions = [], notes = { accepted: 0, rejected: 0, music: 0, sfx: 0, maxVoices: 0 };
  let serial = 0, randomState = 0x6d2b79f5, musicStart = null, finished = false;
  const random = () => { randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0; return randomState / 4294967296; };
  const seededMath = Object.create(Math); seededMath.random = random;
  const context = new Proxy(native, { get(target, property) {
    if (property === 'state') return finished ? 'closed' : 'running';
    if (property === 'close' || property === 'resume') return async () => {};
    const value = Reflect.get(target, property, target);
    return typeof value === 'function' ? value.bind(target) : value;
  } });
  const environment = {
    document: { hidden: false, addEventListener() {}, removeEventListener() {} },
    AudioContext: function () { return context; },
    setTimeout(callback, milliseconds = 0) {
      const id = ++serial;
      timers.set(id, { at: native.currentTime + Math.max(0, milliseconds) / 1000, callback });
      return id;
    },
    clearTimeout(id) { timers.delete(id); }, addEventListener() {}, removeEventListener() {}
  };
  const AudioClass = new Function('window', 'Math', catalogSource + '\n' + audioSource + '\nreturn window.WordcraftAudio;')(environment, seededMath);
  const audio = new AudioClass({ random });
  const catalog = environment.WORDCRAFT_SOUND_CATALOG;
  const track = catalog.music.find(x => x.id === (specification.track || specification.id)) || catalog.music[0];
  const effect = catalog.effects.find(x => x.id === specification.id);
  const musicEnabled = ['music', 'stress', 'study-resume', 'study', 'music-zero'].includes(specification.kind);
  audio.setVolume(specification.volume ?? .70);
  audio.setMusic(musicEnabled);
  if (musicEnabled) audio.selectMusic(track.id);
  const startup = { contextMissing: audio.ctx === null, sfxBlocked: audio.sfx('slash-heavy') === false,
    musicPlaying: audio.getMusicStatus().playing, pauseReason: audio.getMusicStatus().pausedReason };
  if (specification.kind === 'muted') audio.setMuted(true);
  if (specification.kind === 'master-zero') audio.setVolume(0);
  if (['study', 'study-resume'].includes(specification.kind)) audio.setStudyMode(specification.kind === 'study');
  if (specification.kind === 'sfx-zero') {
    if (typeof audio.setSfxVolume !== 'function') throw Error('Missing public SFX volume setter');
    audio.setSfxVolume(0);
  }
  if (specification.kind === 'music-zero') {
    if (typeof audio.setMusicVolume !== 'function') throw Error('Missing public music volume setter');
    audio.setMusicVolume(0);
  }
  if (specification.kind === 'stress') {
    audio.setVolume(1);
    if (audio.setSfxVolume) audio.setSfxVolume(1);
    if (audio.setMusicVolume) audio.setMusicVolume(1);
  }
  for (const method of ['_tone', '_noise']) {
    const original = audio[method];
    audio[method] = function (...args) {
      const accepted = original.apply(this, args);
      const options = args[method === '_tone' ? 3 : 2] || {};
      notes[accepted ? 'accepted' : 'rejected']++;
      if (accepted) notes[options.bus === 'music' ? 'music' : 'sfx']++;
      notes.maxVoices = Math.max(notes.maxVoices, audio._activeVoices.size);
      return accepted;
    };
  }
  if (!await audio.unlock()) throw Error('Native offline mixer did not initialise');
  if (audio.ctx.destination !== native.destination || audio._master.context !== native) {
    throw Error('Measurement must retain the actual native destination and production master node');
  }
  const events = [], bursts = [];
  const schedule = (at, label, callback) => actions.push({ at, label, callback });
  let sfxStart = null;
  if (['sfx', 'muted', 'master-zero', 'sfx-zero'].includes(specification.kind)) {
    schedule(.25, 'effect', () => {
      sfxStart = native.currentTime;
      const accepted = audio.sfx(specification.id || 'slash-heavy');
      events.push({ label: 'effect', at: sfxStart, accepted });
    });
  }
  if (specification.kind === 'stress') {
    // The first seven effects can fill 27 voices over the first five BGM notes.
    // Rotate the rest of the actual catalogue through later bursts to exercise
    // recovery and different attacks, always honouring the production cap.
    const first = ['slash-heavy', 'shield-block', 'forge-tap', 'punch-soft', 'arrow-impact', 'stone-chip', 'wood-chip'];
    const remaining = catalog.effects.map(x => x.id).filter(id => !first.includes(id));
    const ordered = [...first, ...remaining];
    for (let burst = 0; burst < 10; burst++) schedule(.12 + burst * 1.45, 'burst-' + burst, () => {
      const before = audio._activeVoices.size, accepted = [];
      for (let index = 0; index < ordered.length && audio._activeVoices.size < audio._maxVoices; index++) {
        const id = ordered[(index + burst * 7) % ordered.length];
        if (audio.sfx(id)) accepted.push(id);
      }
      const atCap = audio._activeVoices.size;
      bursts.push({ at: native.currentTime, before, accepted, atCap,
        extraBlocked: audio.sfx('arrow-loose') === false, after: audio._activeVoices.size });
    });
  }
  if (specification.kind === 'study-resume') {
    schedule(2, 'study-on', () => { audio.setStudyMode(true); events.push({ label: 'study-on', at: native.currentTime, status: audio.getMusicStatus() }); });
    schedule(2.4, 'study-held', () => events.push({ label: 'study-held', at: native.currentTime, status: audio.getMusicStatus() }));
    schedule(3, 'study-off', () => { audio.setStudyMode(false); events.push({ label: 'study-off', at: native.currentTime, status: audio.getMusicStatus() }); });
    schedule(6, 'resumed', () => events.push({ label: 'resumed', at: native.currentTime, status: audio.getMusicStatus() }));
  }
  function pump() {
    const now = native.currentTime;
    const dueActions = actions.filter(action => action.at <= now + 1e-8).sort((a, b) => a.at - b.at);
    for (const action of dueActions) { actions.splice(actions.indexOf(action), 1); action.callback(); }
    for (let count = 0; count < 100; count++) {
      const due = [...timers].filter(([, timer]) => timer.at <= now + 1e-8).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      timers.delete(due[0]); due[1].callback();
      if (count === 99) throw Error('Runaway production timer');
    }
    if (musicStart === null && audio._musicPlaying && audio._musicClockTime !== null) {
      musicStart = audio._musicClockTime;
      if (specification.kind === 'music') {
        // End after both authored loops, before an unrelated shuffled track.
        schedule(musicStart + track.beats * track.loops * 60 / track.bpm, 'track-end', () => audio.setMusic(false));
      }
    }
    notes.maxVoices = Math.max(notes.maxVoices, audio._activeVoices.size);
  }
  function nextSuspension() {
    const due = Math.min(...[...timers.values()].map(timer => timer.at), ...actions.map(action => action.at));
    if (!Number.isFinite(due)) return null;
    const block = Math.max(Math.floor(native.currentTime * rate / quantum) + 1, Math.ceil(due * rate / quantum));
    // Offline suspensions are quantised to render blocks. Half a sample keeps
    // floating-point conversion aligned with the intended integer frame.
    const at = (block * quantum + .5) / rate;
    return at >= native.length / rate ? null : native.suspend(at);
  }
  const channel = new MessageChannel();
  const yieldAudioEvents = () => new Promise(resolveTask => {
    channel.port1.onmessage = resolveTask; channel.port2.postMessage(0);
  });
  pump();
  let suspended = nextSuspension();
  const rendering = native.startRendering();
  while (suspended) {
    await suspended;
    // Let native AudioScheduledSourceNode.onended release the real voice budget.
    await yieldAudioEvents();
    pump();
    suspended = nextSuspension();
    await native.resume();
  }
  const buffer = await rendering;
  finished = true; channel.port1.close(); channel.port2.close();
  const db = value => 20 * Math.log10(Math.max(1e-15, value));
  function measure(from = 0, to = buffer.duration) {
    const first = Math.max(0, Math.floor(from * rate)), last = Math.min(buffer.length, Math.ceil(to * rate));
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1), windows = [];
    let peak = 0, peakTimeSeconds = null, peakChannel = null, squared = 0;
    let clippedSamples = 0, nonFiniteSamples = 0, windowEnergy = 0, windowFrames = 0;
    const blockSize = Math.round(rate * .020);
    for (let frame = first; frame < last; frame++) {
      for (let channel = 0; channel < 2; channel++) {
        const value = channel === 0 ? left[frame] : right[frame];
        if (!Number.isFinite(value)) { nonFiniteSamples++; continue; }
        if (Math.abs(value) > peak) { peak = Math.abs(value); peakTimeSeconds = frame / rate; peakChannel = channel; }
        squared += value * value; windowEnergy += value * value;
        if (Math.abs(value) >= 1) clippedSamples++;
      }
      if (++windowFrames === blockSize || frame === last - 1) {
        windows.push({ energy: windowEnergy, frames: windowFrames, rms: Math.sqrt(windowEnergy / (windowFrames * 2)) });
        windowEnergy = 0; windowFrames = 0;
      }
    }
    const maxWindowRms = Math.max(0, ...windows.map(window => window.rms));
    const gate = Math.max(10 ** (-70 / 20), maxWindowRms * 10 ** (-30 / 20));
    const active = windows.filter(window => window.rms > gate);
    const activeFrames = active.reduce((sum, window) => sum + window.frames, 0);
    const activeEnergy = active.reduce((sum, window) => sum + window.energy, 0);
    const rms = Math.sqrt(squared / Math.max(1, (last - first) * 2));
    const activeRms = Math.sqrt(activeEnergy / Math.max(1, activeFrames * 2));
    return { fromSeconds: first / rate, seconds: (last - first) / rate, peak, peakDb: db(peak), peakTimeSeconds, peakChannel,
      rms, rmsDb: db(rms), activeRms, activeRmsDb: db(activeRms), maxWindowRmsDb: db(maxWindowRms),
      activeSeconds: activeFrames / rate, activeFraction: activeFrames / Math.max(1, last - first),
      activeGateDb: db(gate), clippedSamples, nonFiniteSamples };
  }
  function wav(from, seconds) {
    const first = Math.max(0, Math.floor(from * rate)), frames = Math.min(buffer.length - first, Math.ceil(seconds * rate));
    const bytes = new Uint8Array(44 + frames * 4), view = new DataView(bytes.buffer);
    const word = (offset, value) => { for (let i = 0; i < value.length; i++) bytes[offset + i] = value.charCodeAt(i); };
    word(0, 'RIFF'); view.setUint32(4, bytes.length - 8, true); word(8, 'WAVE'); word(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate * 4, true); view.setUint16(32, 4, true); view.setUint16(34, 16, true);
    word(36, 'data'); view.setUint32(40, frames * 4, true);
    for (let frame = 0; frame < frames; frame++) for (let channel = 0; channel < 2; channel++) {
      const value = Math.min(1, Math.max(-1, buffer.getChannelData(channel)[first + frame]));
      view.setInt16(44 + (frame * 2 + channel) * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true);
    }
    let text = '';
    for (let index = 0; index < bytes.length; index += 32768) text += String.fromCharCode(...bytes.subarray(index, index + 32768));
    return btoa(text);
  }
  const from = specification.kind === 'sfx' ? sfxStart : specification.kind === 'music' ? musicStart : 0;
  const to = specification.kind === 'sfx' ? sfxStart + effect.duration + .05 :
    specification.kind === 'music' ? musicStart + track.beats * track.loops * 60 / track.bpm : buffer.duration;
  const result = { startup, notes, events, bursts, settings: { master: audio.volume,
    sfx: audio.sfxVolume ?? null, music: audio.musicVolume ?? null }, metrics: measure(from, to),
    completeOutput: measure(), musicStart, expectedMusicNotes: track.events.length * track.loops };
  if (specification.kind === 'study-resume') result.phases = { before: measure(.2, 1.9), quiet: measure(2.2, 2.9), resumed: measure(3.2, 7.8) };
  if (specification.sample) result.wavBase64 = wav(specification.kind === 'sfx' ? Math.max(0, sfxStart - .05) : from, specification.kind === 'music' ? 8 : 1.5);
  audio.dispose();
  return result;
}

try {
  const baseline = await loadSource('baseline'), candidate = await loadSource('candidate');
  for (const key of ['effects', 'music']) assert.deepEqual(candidate.catalog[key].map(x => x.id).sort(), baseline.catalog[key].map(x => x.id).sort(), key + ': identical before/after identities');
  const { chromium } = await import('playwright');
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(120_000);
  const runtimeErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.stack || error.message));
  const samples = new Set(['slash-heavy', 'page-flip', 'campfire-tick', 'bird-pair', 'meadow-window', 'cloud-quilt']);
  async function render(version, source, specification) {
    // page.evaluate does not honour Playwright's default locator timeout.
    // Bound an offline scheduling failure and still write the partial report.
    let timeout;
    let result;
    try {
      result = await Promise.race([
        page.evaluate(renderInBrowser, { audioSource: source.audioSource, catalogSource: source.catalogSource, specification }),
        new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error(
          `${version}/${specification.kind}/${specification.id || ''}: native offline render exceeded 120 seconds`)), 120_000); })
      ]);
    } finally { clearTimeout(timeout); }
    if (result.wavBase64) {
      const name = `${version}-${specification.kind}-${specification.id}.wav`;
      await writeFile(resolve(output, name), Buffer.from(result.wavBase64, 'base64'));
      report.samples.push(name); delete result.wavBase64;
    }
    check(result.startup.contextMissing && result.startup.sfxBlocked && !result.startup.musicPlaying,
      `${version}/${specification.kind}/${specification.id || ''}: output must stay locked before unlock`);
    check(result.notes.maxVoices <= 32, `${version}/${specification.kind}/${specification.id || ''}: native voice budget exceeded`);
    check(result.completeOutput.nonFiniteSamples === 0, `${version}/${specification.kind}/${specification.id || ''}: non-finite native PCM`);
    return result;
  }
  function compare(id, kind, before, after) {
    const b = before.metrics, a = after.metrics, limits = report.thresholds[kind];
    const row = { id, baseline: before, candidate: after,
      improvement: { peakDb: a.peakDb - b.peakDb, rmsDb: a.rmsDb - b.rmsDb, activeRmsDb: a.activeRmsDb - b.activeRmsDb } };
    check(a.peakDb >= limits.peakDbMin, `${kind}/${id}: peak ${a.peakDb.toFixed(2)} dBFS below ${limits.peakDbMin}`);
    check(a.activeRmsDb >= limits.activeRmsDbMin, `${kind}/${id}: active RMS ${a.activeRmsDb.toFixed(2)} dBFS below ${limits.activeRmsDbMin}`);
    if (limits.rmsDbMin !== undefined) check(a.rmsDb >= limits.rmsDbMin, `${kind}/${id}: full-track RMS ${a.rmsDb.toFixed(2)} dBFS below ${limits.rmsDbMin}`);
    check(Math.min(row.improvement.rmsDb, row.improvement.activeRmsDb) >= limits.improvementDbMin,
      `${kind}/${id}: full/active RMS improvement ${row.improvement.rmsDb.toFixed(2)}/${row.improvement.activeRmsDb.toFixed(2)} dB below ${limits.improvementDbMin}`);
    check(after.completeOutput.peakDb <= report.thresholds.maxPeakDb && after.completeOutput.clippedSamples === 0,
      `${kind}/${id}: output headroom ${after.completeOutput.peakDb.toFixed(2)} dBFS / ${after.completeOutput.clippedSamples} clipped samples`);
    check(a.activeSeconds > 0 && b.activeSeconds > 0, `${kind}/${id}: both versions must render actual audio`);
    return row;
  }
  for (const effect of candidate.catalog.effects) {
    const old = baseline.catalog.effects.find(x => x.id === effect.id);
    const baseSpec = { kind: 'sfx', id: effect.id, seconds: Math.max(effect.duration, old.duration) + .7, sample: samples.has(effect.id) };
    const before = await render('baseline', baseline, baseSpec), after = await render('candidate', candidate, baseSpec);
    check(before.events[0]?.accepted === true && after.events[0]?.accepted === true, effect.id + ': real public sfx() must accept both versions');
    check(before.notes.sfx === old.events.length && after.notes.sfx === effect.events.length, effect.id + ': every authored SFX event must reach a native node');
    report.effects.push(compare(effect.id, 'sfx', before, after));
    console.log(`SFX ${effect.id}: ${before.metrics.activeRmsDb.toFixed(1)} → ${after.metrics.activeRmsDb.toFixed(1)} dBFS active RMS`);
  }
  report.checks.push('Rendered all 50 SFX through both complete native mixers');
  for (const track of candidate.catalog.music) {
    const old = baseline.catalog.music.find(x => x.id === track.id);
    const seconds = Math.max(track.beats * track.loops * 60 / track.bpm, old.beats * old.loops * 60 / old.bpm) + .3;
    const specification = { kind: 'music', id: track.id, seconds, sample: samples.has(track.id) };
    const before = await render('baseline', baseline, specification), after = await render('candidate', candidate, specification);
    check(before.notes.music === before.expectedMusicNotes && after.notes.music === after.expectedMusicNotes,
      track.id + ': every event in both complete music loops must reach a native node');
    check(before.notes.rejected === 0 && after.notes.rejected === 0, track.id + ': ordinary music must not lose notes to the voice cap');
    report.music.push(compare(track.id, 'music', before, after));
    console.log(`BGM ${track.id}: ${before.metrics.activeRmsDb.toFixed(1)} → ${after.metrics.activeRmsDb.toFixed(1)} dBFS active RMS`);
  }
  report.checks.push('Rendered all 10 full BGM scores, both loops, through both native mixers');
  for (const [version, source] of [['baseline', baseline], ['candidate', candidate]]) {
    const stress = await render(version, source, { kind: 'stress', track: 'meadow-window', seconds: 15.5 });
    report.stress[version] = stress;
    check(stress.bursts.length === 10 && stress.bursts.every(burst => burst.atCap === 32 && burst.after === 32 && burst.extraBlocked),
      version + ': all ten stress bursts must reach and respect the actual 32-voice cap');
    if (version === 'candidate') check(stress.completeOutput.peakDb <= -1 && stress.completeOutput.clippedSamples === 0,
      `Maximum mix: ${stress.completeOutput.peakDb.toFixed(2)} dBFS peak / ${stress.completeOutput.clippedSamples} clipped samples`);
  }
  report.checks.push('Rendered ten full-polyphony bursts with BGM at maximum master/SFX/music settings');
  for (const kind of ['muted', 'master-zero', 'sfx-zero', 'music-zero', 'study']) {
    const silent = await render('candidate', candidate, { kind, seconds: 1.5 });
    report.policy[kind] = silent;
    check(silent.completeOutput.peak <= .00001, kind + ': final destination must remain silent');
  }
  const half = await render('candidate', candidate, { kind: 'sfx', id: 'slash-heavy', volume: .35, seconds: 1 });
  const normal = report.effects.find(x => x.id === 'slash-heavy').candidate;
  report.policy.halfVolume = { ...half, rmsDeltaDb: half.metrics.rmsDb - normal.metrics.rmsDb };
  check(Math.abs(report.policy.halfVolume.rmsDeltaDb + 6.0206) < .15, 'Master volume must scale the final output, not just the pre-master analyser');
  const study = await render('candidate', candidate, { kind: 'study-resume', track: 'meadow-window', seconds: 8 });
  report.policy.studyResume = study;
  check(study.phases.quiet.peak <= .00001 && study.phases.before.rmsDb > -45 && study.phases.resumed.rmsDb > -45,
    'Study mode must silence actual music PCM and then restore audible output');
  const on = study.events.find(x => x.label === 'study-on'), held = study.events.find(x => x.label === 'study-held'), resumed = study.events.find(x => x.label === 'resumed');
  check(on.status.pausedReason === 'study' && held.status.elapsedSeconds === on.status.elapsedSeconds && resumed.status.playing,
    'Study pause must retain the musical position and resume the original scheduler');
  check(runtimeErrors.length === 0, 'Browser runtime errors: ' + runtimeErrors.join('\n'));
  report.checks.push('Startup gate, master scaling, mute, zero bus levels and study pause/resume preserve output policy');
  report.passed = report.errors.length === 0;
} catch (error) {
  report.errors.push(error.stack || error.message);
} finally {
  if (browser) await browser.close();
  report.elapsedSeconds = (Date.now() - started) / 1000;
  await writeFile(resolve(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify({ passed: report.passed, effects: report.effects.length, music: report.music.length,
  errors: report.errors, report: resolve(output, 'report.json') }, null, 2));
if (!report.passed) process.exitCode = 1;
