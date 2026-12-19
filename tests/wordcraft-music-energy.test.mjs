import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function load() {
  const env = { setTimeout() { return 1; }, clearTimeout() {}, addEventListener() {}, removeEventListener() {} };
  const box = vm.createContext({ window: env, console });
  for (const path of ['sound-catalog.js', 'audio.js']) vm.runInContext(readFileSync(new URL('../wordcraft/' + path, import.meta.url), 'utf8'), box);
  return { audio: new env.WordcraftAudio(), catalog: env.WORDCRAFT_SOUND_CATALOG };
}

test('scene changes never undo parental mute, zero volume, music off or study mode', () => {
  const { audio } = load();
  audio.muted = true; audio.music = false; audio.volume = 0; audio.musicVolume = 0; audio.sfxVolume = .25; audio.studyMode = true;
  for (const scene of ['encounter', 'victory', 'calm', 'explore']) {
    assert.equal(audio.setScene(scene).scene, scene);
    assert.equal(audio.muted, true); assert.equal(audio.music, false);
    assert.equal(audio.volume, 0); assert.equal(audio.musicVolume, 0); assert.equal(audio.sfxVolume, .25);
    assert.equal(audio.studyMode, true); assert.equal(audio.getMusicStatus().playing, false);
  }
  assert.equal(audio.setScene('unsafe'), false);
  assert.equal(audio.musicScene, 'explore');
});

test('tempo transition advances old clock once then keeps cursor without accumulating a catch-up burst', () => {
  const { audio, catalog } = load();
  audio._musicTrack = catalog.music[0];
  audio._musicElapsedBeats = 3; audio._musicPlaying = true; audio._musicClockTime = 2;
  audio.ctx = { currentTime: 4, state: 'running' };
  let stopped = 0, starts = 0;
  audio._stopVoices = bus => { assert.equal(bus, 'music'); stopped++; };
  audio._updateMix = () => {}; audio._startMusicClock = () => { starts++; };
  const bpm = catalog.music[0].bpm;
  const status = audio.setScene('encounter');
  assert.equal(audio._musicElapsedBeats, 3 + 2 * bpm / 60);
  assert.equal(audio._musicClockTime, null);
  assert.equal(audio._musicPlaying, false);
  assert.equal(stopped, 1); assert.equal(starts, 1);
  assert.equal(status.tempoScale, 1.2); assert.equal(status.bpm, bpm * 1.2);
  assert.equal(status.id, catalog.music[0].id);
  audio.setScene('encounter');
  assert.equal(stopped, 1); assert.equal(starts, 1, 'An unchanged scene cannot create an extra scheduler');
});

test('every composition has original mid-range pulse and bounded rhythm without changing catalogue counts', () => {
  const { catalog } = load();
  assert.equal(catalog.music.length, 10); assert.equal(catalog.effects.length, 50);
  for (const track of catalog.music) {
    const pulse = track.events.filter(event => event.lane === 'adventure-pulse');
    const ticks = track.events.filter(event => event.lane === 'adventure-tick');
    assert.equal(pulse.length, track.beats);
    assert.equal(ticks.length, track.beats);
    assert.ok(pulse.every(event => event.frequency >= 100 && event.frequency < 1000 && event.type === 'triangle'), track.id);
    for (const event of [...pulse, ...ticks]) {
      assert.ok(event.volume <= .03 && event.energy === true);
      assert.ok(event.at + event.duration <= track.beats);
    }
  }
});

test('disposed audio rejects scene changes and cannot restart music', () => {
  const { audio } = load(); audio._disposed = true;
  assert.equal(audio.setScene('victory'), false);
  assert.equal(audio.musicScene, 'explore');
});
test('immediate-release music output comparison in native Chromium audio', { skip: process.env.WORDCRAFT_PCM !== '1' }, async () => {
  const { chromium } = await import('playwright');
  const { execFileSync } = await import('node:child_process');
  const { mkdir, writeFile } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  const { resolve } = await import('node:path');
  const root = fileURLToPath(new URL('../', import.meta.url));
  const baselineRef = 'd3ca431aeb20f353d62244e469f461450a4db1af';
  const read = name => readFileSync(new URL('../wordcraft/' + name, import.meta.url), 'utf8');
  const old = name => execFileSync('git', ['show', baselineRef + ':wordcraft/' + name], {cwd:root,encoding:'utf8',maxBuffer:8*1024*1024});
  const sources = {
    baseline:{audioSource:old('audio.js'),catalogSource:old('sound-catalog.js')},
    candidate:{audioSource:read('audio.js'),catalogSource:read('sound-catalog.js')}
  };
  // Reuse the existing, source-controlled native scheduling/measurement helper,
  // including the production master/limiter and actual AudioDestinationNode.
  const measurementSource = readFileSync(new URL('../tools/measure-wordcraft-audio.mjs',import.meta.url),'utf8');
  const begin = measurementSource.indexOf('async function renderInBrowser(');
  const end = measurementSource.indexOf('\ntry {', begin);
  assert.ok(begin > 0 && end > begin);
  const render = new Function('return (' + measurementSource.slice(begin,end) + ');')();
  const browser = await chromium.launch({headless:true});
  const rows = [];
  try {
    const page = await browser.newPage();
    const { catalog } = load();
    for (const track of catalog.music) {
      const beforeBox = {window:{}};
      vm.runInNewContext(sources.baseline.catalogSource,beforeBox);
      const beforeTrack = beforeBox.window.WORDCRAFT_SOUND_CATALOG.music.find(m => m.id === track.id);
      const seconds = Math.max(track.beats*track.loops*60/track.bpm,beforeTrack.beats*beforeTrack.loops*60/beforeTrack.bpm)+.3;
      const specification = {kind:'music',id:track.id,seconds};
      const before = await page.evaluate(render,{...sources.baseline,specification});
      const after = await page.evaluate(render,{...sources.candidate,specification});
      const delta = after.metrics.activeRmsDb - before.metrics.activeRmsDb;
      assert.ok(delta >= 1 && delta <= 6,track.id + ': measured increase within intended 1–6 dB window: ' + delta);
      assert.equal(after.completeOutput.clippedSamples,0);
      assert.equal(after.completeOutput.nonFiniteSamples,0);
      assert.ok(after.completeOutput.peakDb <= -1);
      assert.equal(after.notes.music,after.expectedMusicNotes);
      assert.equal(after.notes.rejected,0);
      rows.push({id:track.id,before:before.metrics,after:after.metrics,activeRmsIncreaseDb:delta});
    }
    const directory = resolve(root,'qa/wordcraft-mobile-audio');
    await mkdir(directory,{recursive:true});
    await writeFile(resolve(directory,'current-release-comparison.json'),JSON.stringify({
      passed:true,baselineRef,engine:'Chromium OfflineAudioContext at actual output',rows,
      limitation:'Digital PCM measurement; no physical speaker or subjective listening claim.'
    },null,2));
    console.log('Immediate-release BGM active-RMS increases: ' + rows.map(row => row.id + ' +' + row.activeRmsIncreaseDb.toFixed(2) + ' dB').join(', '));
  } finally {await browser.close();}
});

