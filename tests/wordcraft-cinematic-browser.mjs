import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createCanvas, loadImage } from '@napi-rs/canvas';

// Release integration: real DOM gestures, WebGL cinematics and Web Audio.
// Native speech is deterministic here; the daily browser suite separately
// gates actual natural-voice MP3 decoding, playback and service-worker ranges.
// Gallery images alone use a TEST-ONLY presentation-clock hold at 45% so slow
// SwiftShader cannot finish a short scene between screenshot round trips.
// Correct-answer and reduced-motion timing checks always use the native clock.
// Split CI jobs can select gameplay or the full 60-preview gallery. Both retain
// the genuine tier-1 word and tier-2 sentence flows as their common foundation.
function executionPlan(args) {
  const allowed = ['--gameplay-only', '--gallery-only'];
  const shardArgs = args.filter(arg => arg.startsWith('--gallery-shard='));
  if (new Set(args).size !== args.length || shardArgs.length > 1 ||
      args.some(arg => !allowed.includes(arg) && !/^--gallery-shard=[1-9]\d*\/[1-9]\d*$/.test(arg)) ||
      allowed.every(flag => args.includes(flag))) {
    throw Error('Usage: node tests/wordcraft-cinematic-browser.mjs [--gameplay-only | --gallery-only [--gallery-shard=1/6]]');
  }
  const mode = args.includes('--gameplay-only') ? 'gameplay-only' : args.includes('--gallery-only') ? 'gallery-only' : 'all';
  let galleryShard = null;
  if (shardArgs.length) {
    const [index, total] = shardArgs[0].slice('--gallery-shard='.length).split('/').map(Number);
    if (mode !== 'gallery-only' || !Number.isSafeInteger(index) || !Number.isSafeInteger(total) || index > total || total > 60) {
      throw Error('Gallery shards require --gallery-only and 1 <= index <= total <= 60');
    }
    galleryShard = { index, total };
  }
  return { mode, runGallery: mode !== 'gameplay-only', runGameplay: mode !== 'gallery-only', galleryShard };
}
const { mode, runGallery, runGameplay, galleryShard } = executionPlan(process.argv.slice(2));
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'qa/wordcraft-cinematic');
await mkdir(resolve(output, 'moves'), { recursive: true });
const began = Date.now();
const report = { mode, passed: false, success: false,
  suites: { foundation: { required: true, status: 'pending' },
    gallery: { required: runGallery, status: runGallery ? 'pending' : 'not-selected' },
    gameplay: { required: runGameplay, status: runGameplay ? 'pending' : 'not-selected' } },
  checks: [], errors: [], consoleErrors: [], moves: [], effects: [], tracks: [], encounters: [], encounterTaps: [], encounterNavigation: [], answerRuns: [],
  evidence: { gallerySnapshots: runGallery ? 'Real WebGL geometry with test-only preview presentation clock held at 45%, then native completion.' : 'Not selected in gameplay-only mode.',
    answerTiming: 'Native world/FX wall clock; no speed override or hold. Passive completion callbacks avoid transient-state polling races.',
    reducedMotionTiming: runGameplay ? 'Native wall clock with reduced-motion preference; no preview hold.' : 'Not selected in gallery-only mode.' } };
const mime = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = resolve(root, '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) throw Error('Invalid path');
    const body = await readFile(path);
    res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    if (extname(path) === '.mp3') {
      res.setHeader('Accept-Ranges', 'bytes');
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      if (range) {
        const start = Number(range[1]), end = Math.min(body.length - 1, range[2] ? Number(range[2]) : body.length - 1);
        if (start > end || start >= body.length) { res.writeHead(416, { 'Content-Range': `bytes */${body.length}` }); res.end(); return; }
        res.writeHead(206, { 'Content-Range': `bytes ${start}-${end}/${body.length}`, 'Content-Length': end - start + 1 });
        res.end(body.subarray(start, end + 1)); return;
      }
    }
    res.setHeader('Content-Length', body.length); res.end(body);
  } catch { res.writeHead(404); res.end('Not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
let browser, page, failure;
const passed = name => { report.checks.push(name); console.log('Wordcraft cinematic:', name); };

function installFixture({ seed, reduced = false, muted = false }) {
  // This is a fresh isolated BrowserContext. Existing profiles/saves are never
  // opened; reload deliberately keeps this context's real persisted progress.
  const key = 'arshavin.wordcraft.save.v1';
  if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
    version: 1, score: 0, stars: 30, round: 1, biome: 0,
    settings: { muted, music: false, volume: .7, largeText: true,
      reducedMotion: reduced, quality: 'high', language: 'en', difficulty: '1',
      support: 'independent', focus: 'all', speechSource: 'device' }
  }));
  if (Number.isFinite(seed)) Math.random = () => seed;
  window.__qaSpeechMode = 'success'; window.__qaSpeechCalls = [];
  let current = null;
  const voices = [
    { voiceURI: 'qa-th', name: 'QA Thai clear', lang: 'th-TH', localService: true },
    { voiceURI: 'qa-en', name: 'QA English clear', lang: 'en-US', localService: true }
  ];
  const speech = {
    getVoices: () => voices, addEventListener() {}, removeEventListener() {}, resume() {},
    speak(utterance) {
      current = utterance;
      window.__qaSpeechCalls.push({ text: utterance.text, lang: utterance.lang, rate: utterance.rate });
      const mode = window.__qaSpeechMode;
      queueMicrotask(() => {
        if (current !== utterance) return;
        utterance.onstart?.();
        if (mode === 'pending') return;
        if (mode === 'failure') utterance.onerror?.({ error: 'synthesis-failed' });
        else utterance.onend?.();
      });
    },
    cancel() { const old = current; current = null; old?.onerror?.({ error: 'canceled' }); }
  };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: speech });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class { constructor(text) { this.text = text; } } });

  // A passive analyser branch observes the REAL game mixer. No fake oscillator,
  // gain, AudioContext clock, or synthetic "played" result is substituted.
  window.__qaAudio = { peak: 0, rms: 0, samples: 0, contextState: 'missing' };
  const Context = window.AudioContext || window.webkitAudioContext;
  if (Context) {
    const createCompressor = Context.prototype.createDynamicsCompressor;
    Context.prototype.createDynamicsCompressor = function (...args) {
      const node = createCompressor.apply(this, args), analyser = this.createAnalyser();
      analyser.fftSize = 512; node.connect(analyser);
      const values = new Float32Array(analyser.fftSize), ctx = this;
      const timer = setInterval(() => {
        if (ctx.state === 'closed') { clearInterval(timer); return; }
        analyser.getFloatTimeDomainData(values);
        let peak = 0, squared = 0;
        for (const value of values) { peak = Math.max(peak, Math.abs(value)); squared += value * value; }
        window.__qaAudio.peak = Math.max(window.__qaAudio.peak, peak);
        window.__qaAudio.rms = Math.sqrt(squared / values.length);
        window.__qaAudio.samples++; window.__qaAudio.contextState = ctx.state;
      }, 10);
      return node;
    };
  }

  window.__qaCapturePreview = false;
  window.__qaFxRuns = [];
  const installFxProbe = () => {
    const prototype = window.WordcraftCombatFX?.prototype;
    if (!prototype || prototype.__qaObserved) return;
    Object.defineProperty(prototype, '__qaObserved', { value: true });
    const play = prototype.play, update = prototype.update, runs = new WeakMap();
    prototype.play = function (spec = {}) {
      const fx = this;
      const run = { sequence: window.__qaFxRuns.length, preview: !!spec.preview, moveId: spec.moveId,
        startedAt: performance.now(), finishedAt: null, controlledUpdates: 0, nativeUpdates: 0,
        maxNativeDt: 0, impactCallbacks: 0, completeCallbacks: 0, start: null, final: null };
      window.__qaFxRuns.push(run); runs.set(this, run);
      const onImpact = spec.onImpact, onComplete = spec.onComplete;
      const result = play.call(this, { ...spec,
        onImpact(payload) {
          run.impactCallbacks++;
          if (typeof onImpact === 'function') onImpact.call(this, payload);
        },
        onComplete(payload) {
          run.completeCallbacks++; run.finishedAt = performance.now();
          run.reason = payload.reason; run.skipped = !!payload.skipped; run.cancelled = !!payload.cancelled;
          run.final = fx.diagnostics();
          if (typeof onComplete === 'function') onComplete.call(this, payload);
        }
      });
      run.start = fx.diagnostics();
      return result;
    };
    prototype.update = function (dt) {
      const state = this.diagnostics(), run = runs.get(this);
      let elapsed = dt;
      if (window.__qaCapturePreview === true && state.active && state.preview === true) {
        // Only constrain time supplied to the shipped update. Its phase/SFX,
        // geometry, materials, camera, rendering and callbacks remain intact.
        elapsed = Math.min(dt, Math.max(0, state.duration * .45 - state.elapsed));
        if (run) run.controlledUpdates++;
      } else if (run && state.active) {
        run.nativeUpdates++; run.maxNativeDt = Math.max(run.maxNativeDt, dt);
      }
      return update.call(this, elapsed);
    };
  };
  document.addEventListener('DOMContentLoaded', installFxProbe, { once: true });
  installFxProbe();

  // Observe the native world without changing spawn, motion, raycasting,
  // navigation or encounter decisions. A canvas test needs the rendered mesh
  // position rather than a generic label anchor above every species.
  window.__qaWorldProbe = { world: null, approaches: [], encounters: [], navigation: [], events: [] };
  window.__qaNavigationSnapshot = () => {
    const world = window.__qaWorldProbe.world;
    if (!world) return null;
    return { at: performance.now(), hidden: document.hidden, visibility: document.visibilityState,
      focused: document.hasFocus(), started: world.started, paused: world.paused,
      pending: world._pendingEncounter, contextLost: !!world._contextLost,
      lastFrame: world._lastFrame, frame: world.renderer.info.render.frame,
      age: world._age, fps: world._fps, player: { ...world.player },
      target: world.target ? { ...world.target } : null, path: world.path.map(point => ({ ...point })),
      move: { ...world.move }, keys: Array.from(world.keys) };
  };
  for (const name of ['webglcontextlost', 'webglcontextrestored', 'blur', 'focus', 'visibilitychange']) {
    window.addEventListener(name, () => queueMicrotask(() => {
      window.__qaWorldProbe.events.push({ type: name, navigation: window.__qaNavigationSnapshot() });
    }), true);
  }
  const installWorldProbe = () => {
    const prototype = window.WordcraftWorld?.prototype;
    if (!prototype || prototype.__qaEncounterObserved) return;
    Object.defineProperty(prototype, '__qaEncounterObserved', { value: true });
    const getStats = prototype.getStats, approach = prototype._approachEntity, encounter = prototype._encounter;
    prototype.getStats = function (...args) {
      window.__qaWorldProbe.world = this;
      const probe = window.__qaWorldProbe, current = window.__qaNavigationSnapshot(), previous = probe.navigation.at(-1);
      if (!previous || previous.frame !== current.frame || previous.paused !== current.paused ||
          previous.pending !== current.pending || previous.contextLost !== current.contextLost) {
        probe.navigation.push(current);
        if (probe.navigation.length > 160) probe.navigation.shift();
      }
      return getStats.apply(this, args);
    };
    prototype._approachEntity = function (entity, ...args) {
      const accepted = approach.call(this, entity, ...args);
      window.__qaWorldProbe.approaches.push({ id: entity?.id, accepted,
        target: this.target ? { type: this.target.type, subject: this.target.subject } : null,
        pending: this._pendingEncounter, navigation: window.__qaNavigationSnapshot() });
      return accepted;
    };
    prototype._encounter = function (entity, ...args) {
      const wasPending = this._pendingEncounter;
      const result = encounter.call(this, entity, ...args);
      if (!wasPending && this._pendingEncounter) {
        window.__qaWorldProbe.encounters.push({ id: entity?.id, navigation: window.__qaNavigationSnapshot() });
      }
      return result;
    };
  };
  document.addEventListener('DOMContentLoaded', installWorldProbe, { once: true });
  installWorldProbe();
}

const diagnose = () => page.evaluate(() => WordcraftGame.diagnostics());
const snapshot = () => page.evaluate(() => WordcraftGame.snapshot());
const ledger = state => ({ score: state.score, stars: state.stars, round: state.round, kills: state.kills,
  sentences: state.sentences, bosses: state.bosses, bossCleared: state.bossCleared,
  words: state.words, combat: state.combat, wood: state.wood, stone: state.stone, crystal: state.crystal });
const idle = () => page.waitForFunction(() => !WordcraftGame.diagnostics().adventure.cinematic, null, { timeout: 15000 });
const fxMarker = () => page.evaluate(() => window.__qaFxRuns.length);
async function completedFx(marker, { preview = false, stage = 'answer', reason = 'complete' } = {}) {
  await page.waitForFunction(({ marker, preview }) => window.__qaFxRuns.slice(marker).some(run =>
    run.preview === preview && run.finishedAt !== null), { marker, preview }, { timeout: 15000 });
  const runs = await page.evaluate(({ marker, preview }) => window.__qaFxRuns.slice(marker).filter(run =>
    run.preview === preview), { marker, preview });
  assert.equal(runs.length, 1, stage + ': one FX run');
  const run = runs[0];
  assert.equal(run.completeCallbacks, 1, stage + ': one completion callback');
  assert.equal(run.reason, reason); assert.equal(run.cancelled, false);
  assert.equal(run.impactCallbacks, preview ? 0 : 1, stage + ': one gameplay impact; previews have none');
  if (!preview) {
    assert.equal(run.controlledUpdates, 0, stage + ': answer clock must never be controlled');
    assert.ok(run.nativeUpdates > 0);
    assert.ok(run.final.elapsed >= run.final.duration - .001, stage + ': native scene reaches its full duration');
    assert.ok(run.finishedAt - run.startedAt < 15000, stage + ': completion cannot stall on physics-clamped time');
    report.answerRuns.push({ stage, moveId: run.final.moveId, tier: run.final.tier, mode: run.final.mode,
      duration: run.final.duration, elapsed: run.final.elapsed, wallSeconds: (run.finishedAt - run.startedAt) / 1000,
      nativeUpdates: run.nativeUpdates, maxNativeDt: run.maxNativeDt, controlledUpdates: run.controlledUpdates,
      impactCallbacks: run.impactCallbacks, completeCallbacks: run.completeCallbacks });
  }
  return run;
}
async function observe(p) {
  p.on('pageerror', error => { const detail = error.stack || error.message; if (!report.errors.includes(detail)) report.errors.push(detail); });
  p.on('console', message => {
    if (message.type() === 'error' && !/Failed to load resource|favicon/.test(message.text())) report.consoleErrors.push(message.text());
  });
}
async function startPage(context) {
  const p = await context.newPage(); await observe(p);
  await p.bringToFront();
  await p.goto(base + '/wordcraft/index.html');
  await p.waitForFunction(() => !!window.WordcraftGame, null, { timeout: 45000 });
  const beforeFrame = await p.evaluate(() => {
    WordcraftGame.diagnostics();
    return window.__qaWorldProbe.world.renderer.info.render.frame;
  });
  await p.locator('#start-btn').click();
  await p.waitForFunction(previous => {
    const d = WordcraftGame.diagnostics(), world = window.__qaWorldProbe.world;
    return d.started && !document.hidden && world.started && !world.paused &&
      d.world.drawCalls >= 4 && world.renderer.info.render.frame > previous;
  }, beforeFrame);
  assert.equal(await p.evaluate(() => WordcraftGame.diagnostics().world.software), false, 'Release cinematics must render with actual WebGL');
  return p;
}
async function tapVisibleEncounter(rarity) {
  const tap = await page.evaluate(rarity => {
    const diagnostics = WordcraftGame.diagnostics(), probe = window.__qaWorldProbe, world = probe.world;
    const rect = world.renderer.domElement.getBoundingClientRect();
    const groups = world.entities.filter(entity => entity.alive).map(entity => world.entityViews.get(entity.id).group);
    const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
    function hitAt(x, y) {
      pointer.set((x - rect.left) / rect.width * 2 - 1, -(y - rect.top) / rect.height * 2 + 1);
      raycaster.setFromCamera(pointer, world.camera);
      let object = raycaster.intersectObjects(groups, true)[0]?.object;
      while (object && !object.userData.entityId) object = object.parent;
      return object?.userData.entityId;
    }
    for (const candidate of diagnostics.world.encounters.filter(entity => entity.rarity === rarity)) {
      const parts = [];
      world.entityViews.get(candidate.id).group.traverse(part => {
        if (part.isMesh && !part.material.isMeshBasicMaterial) parts.push(part);
      });
      // The largest real body voxels give a stable interior point; tiny eyes,
      // horns and the floating encounter diamond are not suitable tap targets.
      parts.sort((a, b) => Math.abs(b.matrixWorld.determinant()) - Math.abs(a.matrixWorld.determinant()));
      for (const part of parts) {
        const projected = new THREE.Vector3().setFromMatrixPosition(part.matrixWorld).project(world.camera);
        const x = rect.left + (projected.x + 1) * rect.width / 2, y = rect.top + (1 - projected.y) * rect.height / 2;
        if (Math.abs(projected.x) > 1 || projected.z < -1 || projected.z > 1 || y <= 130 || y >= innerHeight - 150 ||
            !document.elementFromPoint(x, y)?.closest('#world')) continue;
        if (![[0, 0], [-3, 0], [3, 0], [0, -3], [0, 3]].every(([dx, dy]) => hitAt(x + dx, y + dy) === candidate.id)) continue;
        return { candidate, before: WordcraftGame.snapshot(), screen: { x, y }, approachCount: probe.approaches.length };
      }
    }
    return null;
  }, rarity);
  assert.ok(tap, `${rarity}: a visible real body mesh must provide a verified native raycast target`);
  // No extra browser round trip between locating a moving body and tapping it.
  await page.mouse.click(tap.screen.x, tap.screen.y);
  const approaches = await page.evaluate(start => window.__qaWorldProbe.approaches.slice(start), tap.approachCount);
  report.encounterTaps.push({ rarity, id: tap.candidate.id, point: tap.screen, approaches });
  assert.equal(approaches.length, 1, `${rarity}: the actual canvas tap must select exactly one creature`);
  assert.equal(approaches[0].id, tap.candidate.id, `${rarity}: the native tap must select the body that was clicked`);
  assert.equal(approaches[0].accepted, true, `${rarity}: the native approach must accept the selected creature`);
  return tap;
}
async function waitForNativeEncounter(candidate, tier) {
  // SwiftShader may render only a few frames per wall-clock second. Movement
  // deliberately caps each native physics step, so allow slow *progress* while
  // still rejecting a frozen renderer, lost target, pause or broken route.
  await page.evaluate(({ id, tier }) => {
    const origin = window.__qaWorldProbe.approaches.at(-1)?.navigation || window.__qaNavigationSnapshot();
    window.__qaEncounterWait = { id, tier, startedAt: origin.at, startAge: origin.age, startFrame: origin.frame,
      startPlayer: origin.player, lastPlayer: origin.player, lastAge: origin.age, lastFrame: origin.frame,
      lastRenderedAt: origin.at, lastSimulationAt: origin.at, distanceMoved: 0,
      wallSeconds: 0, simulationSeconds: 0, renderedFrames: 0, status: 'waiting', samples: [] };
  }, { id: candidate.id, tier });
  let failure;
  try {
    await page.waitForFunction(({ id, tier }) => {
      const diagnostics = WordcraftGame.diagnostics(), probe = window.__qaWorldProbe;
      const current = window.__qaNavigationSnapshot(), wait = window.__qaEncounterWait;
      wait.wallSeconds = (current.at - wait.startedAt) / 1000;
      wait.simulationSeconds = current.age - wait.startAge;
      wait.renderedFrames = current.frame - wait.startFrame;
      wait.distanceMoved += Math.hypot(current.player.x - wait.lastPlayer.x, current.player.z - wait.lastPlayer.z);
      wait.displacement = Math.hypot(current.player.x - wait.startPlayer.x, current.player.z - wait.startPlayer.z);
      wait.lastPlayer = current.player;
      if (current.frame > wait.lastFrame) { wait.lastFrame = current.frame; wait.lastRenderedAt = current.at; }
      if (current.age > wait.lastAge + .000001) { wait.lastAge = current.age; wait.lastSimulationAt = current.at; }
      const previous = wait.samples.at(-1);
      if (!previous || current.frame !== previous.frame || current.pending !== previous.pending || current.paused !== previous.paused) {
        wait.samples.push(current);
        if (wait.samples.length > 120) wait.samples.shift();
      }
      const actualId = probe.encounters.at(-1)?.id;
      const ready = actualId === id && (tier === 2 ? diagnostics.phase === 'listen' : diagnostics.adventure.lesson?.entityId === id);
      function fail(reason) {
        wait.status = 'failed'; wait.reason = reason; wait.last = current;
        throw Error(`Native ${tier}-tier encounter ${id}: ${reason}; wall=${wait.wallSeconds.toFixed(2)}s, simulation=${wait.simulationSeconds.toFixed(3)}s, frames=${wait.renderedFrames}`);
      }
      if (current.contextLost) fail('WebGL context lost');
      if (current.hidden) fail('game page became hidden');
      if (ready) { wait.status = 'ready'; wait.readyKind = tier === 2 ? 'word-listen' : 'lesson'; return true; }
      if (current.paused) fail('world paused before the intended challenge opened');
      if (current.target?.type !== 'monster' || current.target.subject !== id) fail('native approach dropped or changed its target');
      if (current.at - wait.lastRenderedAt >= 15000) fail('no rendered-frame progress for 15 seconds');
      if (current.at - wait.lastSimulationAt >= 15000) fail('no native simulation progress for 15 seconds');
      if (wait.simulationSeconds >= 6) fail('route did not reach the encounter within six native simulation seconds');
      return false;
    }, { id: candidate.id, tier }, { timeout: 90000, polling: 100 });
  } catch (error) { failure = error; }
  const summary = await page.evaluate(() => window.__qaEncounterWait).catch(() => null);
  if (summary) {
    if (failure && summary.status === 'waiting') { summary.status = 'failed'; summary.reason = '90-second wall-clock navigation bound exceeded'; }
    report.encounterNavigation.push({ rarity: candidate.rarity, ...summary });
  }
  if (failure) throw failure;
  assert.equal(summary?.status, 'ready', `${candidate.rarity}: intended encounter must open through native navigation`);
}
async function dismiss() {
  await idle();
  if (await page.locator('#knowledge-close').isVisible()) await page.locator('#knowledge-close').click();
  if (await page.locator('#challenge-close').isVisible()) await page.locator('#challenge-close').click();
  if (await page.locator('#panel-close').isVisible()) await page.locator('#panel-close').click();
}
async function openMoves(tier = 1) {
  await dismiss(); await page.locator('#book-btn').click();
  await page.locator('[data-book-tab="powers"]').click();
  await page.locator(`[data-power-tier="${tier}"]`).click();
}
async function openLessons(tier = 3) {
  await openMoves(); await page.locator('.adventure-tabs [data-adventure-tab="lessons"]').click();
  await page.locator(`[data-lesson-tier="${tier}"]`).click();
  await page.locator('#lesson-subject').selectOption('all');
}
async function noOverflow(selector, label) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: viewport overflow`);
  assert.ok(await page.locator(selector).evaluate(el => el.scrollWidth <= el.clientWidth + 1), `${label}: ${selector} overflow`);
}
async function solveWord() {
  await page.waitForFunction(() => WordcraftGame.diagnostics().phase === 'listen', null, { timeout: 20000 });
  const word = await page.evaluate(() => WORDCRAFT_CONTENT.words.find(w => w.id === WordcraftGame.diagnostics().wordId));
  await page.waitForFunction(() => ['played', 'fallback'].includes(document.querySelector('#challenge').dataset.audio));
  await page.getByRole('button', { name: word.word, exact: true }).and(page.locator('.word-choice')).click();
  for (const tile of word.tiles) await page.getByRole('button', { name: 'ชิ้นคำ ' + tile, exact: true }).and(page.locator('.letter-tile:not([disabled])')).first().click();
  const marker = await fxMarker();
  await page.locator('#submit-word').click();
  await completedFx(marker, { stage: 'word-correct' });
  await idle(); await page.locator('#success-next').waitFor({ state: 'visible' });
  return word;
}
function compareCamera(before, after, label) {
  assert.ok(before && after, label + ': camera diagnostics required');
  for (const key of ['position', 'quaternion']) for (let i = 0; i < before[key].length; i++) {
    assert.ok(Math.abs(before[key][i] - after[key][i]) < .002, `${label}: ${key}[${i}] was not restored`);
  }
  assert.ok(Math.abs(before.zoom - after.zoom) < .00001, label + ': zoom was not restored');
}
async function makeContactSheets() {
  for (let start = 0; start < report.moves.length; start += 20) {
    const rows = report.moves.slice(start, start + 20), width = 352, height = 248;
    const canvas = createCanvas(width * 4, height * Math.ceil(rows.length / 4)), ctx = canvas.getContext('2d');
    ctx.fillStyle = '#112b29'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < rows.length; i++) {
      const x = i % 4 * width, y = Math.floor(i / 4) * height, image = await loadImage(resolve(output, rows[i].file));
      ctx.drawImage(image, x + 4, y + 4, width - 8, 215);
      ctx.fillStyle = '#f3edce'; ctx.font = '15px sans-serif';
      ctx.fillText(`${rows[i].id}  ${rows[i].pattern}`, x + 8, y + 238, width - 16);
    }
    await writeFile(resolve(output, `moves-contact-${1 + start / 20}.jpg`), canvas.toBuffer('image/jpeg', 88));
  }
}

try {
  browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 840 }, hasTouch: true, serviceWorkers: 'block' });
  await context.addInitScript(installFixture, {});
  page = await startPage(context);
  const content = await page.evaluate(() => ({ moves: WordcraftCombatFX.moves, questions: WordcraftCombatContent.questions,
    lessons: WordcraftCombatContent.lessons, monsters: WordcraftCombatContent.monsters,
    effects: WORDCRAFT_SOUND_CATALOG.effects, music: WORDCRAFT_SOUND_CATALOG.music, sentences: WORDCRAFT_CONTENT.sentences }));
  assert.deepEqual([1, 2, 3, 4].map(t => content.moves.filter(m => m.tier === t).length), [32, 16, 8, 4]);
  assert.equal(new Set(content.moves.map(m => m.signature)).size, 60);
  assert.equal(new Set(content.moves.map(m => m.pattern)).size, 60);
  assert.equal(content.questions.length, 104); assert.equal(content.lessons.length, 52);
  assert.deepEqual([2, 3, 4].map(t => content.monsters.filter(m => m.tier === t).length), [20, 10, 5]);
  assert.equal(content.effects.length, 50); assert.equal(content.music.length, 10);
  const galleryMoves = runGallery ? content.moves.filter((_, index) => !galleryShard || index % galleryShard.total === galleryShard.index - 1) : [];
  const expectedGalleryIds = galleryMoves.map(move => move.id);
  const galleryIds = new Set(expectedGalleryIds);
  report.galleryShard = galleryShard ? { ...galleryShard, expectedIds: expectedGalleryIds } : null;
  report.counts = (await diagnose()).adventure.counts;
  passed('Exact 32/16/8/4 move, 20/10/5 creature, 104 question, 50 SFX and 10 BGM catalogues');

  // The first two creatures are deliberately common in the real world spawn
  // routine. The actual attack button opens a genuine encounter.
  const beforeBattle = await snapshot(), hpBefore = (await diagnose()).world.encounters.reduce((sum, e) => sum + e.hp, 0);
  await page.locator('#attack-btn').click();
  const word = await solveWord();
  const afterBattle = await snapshot(), battle = await diagnose();
  assert.equal(afterBattle.round, beforeBattle.round + 1); assert.equal(afterBattle.words[word.id].correct, 1);
  assert.equal(afterBattle.combat.casts[0], beforeBattle.combat.casts[0] + 1);
  assert.equal(battle.adventure.lastAttack.tier, 1); assert.equal(battle.adventure.lastAttack.preview, false);
  assert.equal(battle.adventure.lastAttack.impacted, true); assert.equal(battle.adventure.fx.impactDelivered, true);
  assert.equal(hpBefore - battle.world.encounters.reduce((sum, e) => sum + e.hp, 0), 1, 'One word applies exactly one tier-1 hit');
  assert.ok(afterBattle.score > beforeBattle.score && afterBattle.stars === beforeBattle.stars + 1);
  await page.locator('#success-next').click();
  assert.deepEqual(ledger(await snapshot()), ledger(afterBattle), 'Closing success cannot award or hit again');
  passed('Correct word automatically plays tier 1, applies one hit and one learning reward');

  await page.locator('#book-btn').click(); await page.locator('[data-book-tab="sentences"]').click();
  const sentence = content.sentences.filter(s => s.lang === 'en').sort((a, b) => a.parts.length - b.parts.length)[0];
  await page.locator('#book-search').fill(sentence.text);
  await page.locator(`[data-sentence="${sentence.id}"]`).click();
  const beforeSentence = await snapshot();
  for (const part of sentence.parts) await page.getByRole('button', { name: part, exact: true })
    .and(page.locator('[data-sent-tile]:not([disabled])')).first().click();
  const sentenceMarker = await fxMarker();
  await page.locator('#sentence-check').click();
  await completedFx(sentenceMarker, { stage: 'sentence-correct' });
  assert.equal((await diagnose()).adventure.lastAttack.tier, 2);
  await idle(); await page.locator('#sentence-check').waitFor({ state: 'visible' });
  const afterSentence = await snapshot();
  assert.equal(afterSentence.sentences, beforeSentence.sentences + 1);
  assert.equal(afterSentence.score, beforeSentence.score + 50);
  assert.equal(afterSentence.combat.casts[1], beforeSentence.combat.casts[1] + 1);
  assert.equal(await page.locator('#sentence-check').isDisabled(), true);
  await page.locator('#panel-close').click();
  assert.deepEqual(ledger(await snapshot()), ledger(afterSentence), 'Closing sentence success cannot duplicate its reward');
  passed('Correct sentence automatically plays tier 2 and returns with one saved reward/cast');
  report.suites.foundation.status = 'passed';

  if (runGallery) {
    await openMoves();
    const previewLedger = ledger(await snapshot());
    for (const tier of [4, 3, 2, 1]) {
      await page.locator(`[data-power-tier="${tier}"]`).click();
      const tierMoves = content.moves.filter(m => m.tier === tier);
      assert.deepEqual((await page.locator('[data-preview-move]').evaluateAll(nodes => nodes.map(n => n.dataset.previewMove))).sort(), tierMoves.map(m => m.id).sort());
      const moves = tierMoves.filter(move => galleryIds.has(move.id));
      for (let index = 0; index < moves.length; index++) {
        const move = moves[index], camera = (await diagnose()).world.camera;
        const marker = await page.evaluate(() => { window.__qaCapturePreview = true; return window.__qaFxRuns.length; });
        try {
          await page.locator(`[data-preview-move="${move.id}"]`).click();
          await page.waitForFunction(id => {
            const d = WordcraftGame.diagnostics().adventure;
            return d.cinematic && d.fx.moveId === id && Math.abs(d.fx.progress - .45) < .00001 && d.fx.voxelCount > 0 && d.fx.meshCount > 0;
          }, move.id, { timeout: 15000 });
          const during = await diagnose();
          assert.equal(during.adventure.fx.mode, 'webgl'); assert.equal(during.adventure.fx.preview, true);
          assert.ok(during.adventure.fx.liveResources > 0); assert.ok(during.world.drawCalls >= 4);
          if (tier >= 3) assert.ok(during.world.camera.zoom > camera.zoom, 'Upper-tier cinematic camera actually moves');
          const frame = await page.screenshot({ type: 'jpeg', quality: 78 });
          const file = `moves/${move.id}.jpg`; await writeFile(resolve(output, file), frame);
          const image = await loadImage(frame), crop = createCanvas(640, 320), paint = crop.getContext('2d');
          // Exclude the title banner and controls: this digest samples rendered
          // world/effect pixels, while live voxel/mesh counts establish geometry.
          paint.drawImage(image, 160, 255, 960, 420, 0, 0, 640, 320);
          const sceneHash = createHash('sha256').update(paint.getImageData(0, 0, 640, 320).data).digest('hex');
          report.moves.push({ id: move.id, tier, pattern: move.pattern, signature: move.signature,
            voxelCount: during.adventure.fx.voxelCount, budget: during.adventure.fx.budget,
            drawCalls: during.world.drawCalls, sceneHash, file, captureClock: 'test-only-preview-hold', captureProgress: during.adventure.fx.progress });
          if (report.moves.length % 10 === 0) console.log(`Wordcraft cinematic: captured ${report.moves.length}/${galleryMoves.length} selected rendered moves at controlled 45% presentation time`);
          if (index === 0) await writeFile(resolve(output, `tier-${tier}-cinematic.jpg`), frame);
        } finally {
          await page.evaluate(() => { window.__qaCapturePreview = false; });
        }
        const previewRun = await completedFx(marker, { preview: true, stage: move.id + '-preview' });
        assert.ok(previewRun.controlledUpdates > 0 && previewRun.nativeUpdates > 0, 'Capture hold is released for native preview completion');
        await idle(); await page.locator(`[data-preview-move="${move.id}"]`).waitFor({ state: 'visible' });
        const done = await diagnose();
        assert.equal(done.adventure.fx.liveResources, 0, move.id + ' must release temporary GPU resources');
        assert.equal(done.adventure.fx.impactDelivered, false, move.id + ' preview never delivers gameplay damage');
        assert.ok(done.adventure.fx.peakVoxels > 0 && done.adventure.fx.peakVoxels <= done.adventure.fx.budget);
        compareCamera(camera, done.world.camera, move.id);
        assert.deepEqual(ledger(await snapshot()), previewLedger, move.id + ' preview cannot change progress');
      }
      if (moves.length) passed(`All ${moves.length} selected tier-${tier} previews render actual geometry and preserve score, kills, casts and camera`);
    }
    assert.deepEqual(report.moves.map(move => move.id).sort(), [...expectedGalleryIds].sort(), 'Every selected move must render exactly once');
    assert.equal(new Set(report.moves.map(m => m.sceneHash)).size, galleryMoves.length, 'Every selected move has a distinct rendered scene crop');
    await makeContactSheets();
    report.suites.gallery.status = 'passed';
  }

  if (runGameplay) {
    // Every checked-in lesson must be reachable in both comprehension tiers.
    // Enter explicitly: gameplay-only has not opened the move gallery above.
    await openLessons(3);
    for (const tier of [3, 4]) {
      await page.locator(`[data-lesson-tier="${tier}"]`).click();
      const ids = await page.locator('[data-knowledge-id]').evaluateAll(nodes => nodes.map(n => n.dataset.knowledgeId));
      assert.equal(ids.length, 52);
      assert.deepEqual(ids.sort(), content.questions.filter(q => q.tier === tier).map(q => q.id).sort());
      assert.equal(new Set(ids.map(id => content.questions.find(q => q.id === id).lessonId)).size, 52);
    }
    const subjects = [...new Set(content.questions.map(q => q.subject))];
    for (const subject of subjects) {
      await page.locator('#lesson-subject').selectOption(subject);
      assert.equal(await page.locator('[data-knowledge-id]').count(), content.questions.filter(q => q.tier === 4 && q.subject === subject).length);
    }
    await page.locator('#lesson-subject').selectOption('all');
    for (const [width, height] of [[768, 1024], [390, 844]]) {
      await page.setViewportSize({ width, height }); await noOverflow('.menu-card', `Lesson gallery ${width}`);
      await page.screenshot({ path: resolve(output, `lesson-gallery-${width}.png`) });
    }
    passed('All 52 lessons reachable at tiers 3 and 4, subject filters and tablet galleries');

    const completedQuestions = [];
    for (const tier of [3, 4]) {
      await page.setViewportSize({ width: 768, height: 1024 }); await openLessons(tier);
      const question = content.questions.filter(q => q.tier === tier).sort((a, b) => (b.prompt.length + Math.max(...b.choices.map(c => c.length))) - (a.prompt.length + Math.max(...a.choices.map(c => c.length))))[0];
      await page.evaluate(mode => { window.__qaSpeechMode = mode; }, tier === 3 ? 'failure' : 'success');
      const before = await snapshot();
      await page.locator(`[data-knowledge-id="${question.id}"]`).click();
      await page.locator('#knowledge-dialog').waitFor({ state: 'visible' });
      assert.equal((await diagnose()).adventure.lesson.id, question.id);
      assert.equal(await page.locator('.knowledge-answer').count(), question.choices.length);
      if (tier === 3) {
        await page.waitForFunction(() => document.querySelector('#knowledge-feedback').textContent.includes('ไม่ต้องเดา'));
        await page.locator(`[data-answer="${(question.correctIndex + 1) % question.choices.length}"]`).click();
        assert.equal((await diagnose()).adventure.lesson.wrong, 1);
        assert.deepEqual(ledger(await snapshot()), ledger(before), 'Wrong answer never grants score/casts');
        await page.locator('#knowledge-hint').click();
        assert.ok((await page.locator('#knowledge-hint-text').textContent()).includes(question.hint));
        await page.locator('#knowledge-slow').click();
        assert.ok(await page.evaluate(() => __qaSpeechCalls.at(-1).rate < __qaSpeechCalls[__qaSpeechCalls.length - 2].rate));
        await page.evaluate(() => { window.__qaSpeechMode = 'pending'; });
        await page.locator('#knowledge-chunks').click();
        await page.locator('[data-reading-chunk="0"].reading-now').waitFor({ state: 'visible' });
        assert.equal(await page.locator('[data-reading-chunk="0"]').getAttribute('aria-current'), 'true');
        await page.locator('#knowledge-stop').click();
        assert.equal(await page.locator('#knowledge-dialog .reading-now').count(), 0);
      }
      for (const [width, height] of [[768, 1024], [390, 844]]) {
        await page.setViewportSize({ width, height });
        await noOverflow('.knowledge-card', `Tier ${tier} question ${width}`);
        await noOverflow('.knowledge-choices', `Tier ${tier} answers ${width}`);
        assert.ok(await page.locator('.knowledge-prompt').evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 26));
        await page.screenshot({ path: resolve(output, `knowledge-tier-${tier}-${width}.png`) });
      }
      const questionMarker = await fxMarker();
      await page.locator(`[data-answer="${question.correctIndex}"]`).click();
      await completedFx(questionMarker, { stage: 'knowledge-tier-' + tier });
      await idle(); await page.locator('#knowledge-next').waitFor({ state: 'visible' });
      const after = await snapshot(), row = after.combat.questions[question.id];
      assert.equal(after.score, before.score + (tier === 4 ? 80 : 60));
      assert.equal(after.stars, before.stars + 1); assert.equal(after.kills, before.kills);
      assert.equal(row.correct, (before.combat.questions[question.id]?.correct || 0) + 1);
      assert.equal(after.combat.casts[tier - 1], before.combat.casts[tier - 1] + 1);
      if (tier === 3) { assert.equal(row.assisted, 1); assert.equal(row.wrong, 1); assert.equal(row.hints, 1); assert.ok(row.reads >= 3); }
      assert.equal(await page.locator('.knowledge-answer:not([disabled])').count(), 0);
      assert.ok((await page.locator('#knowledge-explanation').textContent()).includes(question.explanation));
      await page.keyboard.press('Escape');
      assert.deepEqual(ledger(await snapshot()), ledger(after), 'Closing completed lesson must not grant a second reward/cast');
      completedQuestions.push({ id: question.id, row, tier });
    }
    passed('Wrong answer, read failure, slow reading, chunk highlighting and hints lead to one stored reward/cast; Escape does not duplicate');

    // An unfinished retry must preserve the earlier completion without adding it.
    await openLessons(4); const cancelledBefore = ledger(await snapshot());
    await page.locator(`[data-knowledge-id="${completedQuestions[1].id}"]`).click();
    await page.keyboard.press('Escape'); assert.deepEqual(ledger(await snapshot()), cancelledBefore);
    await page.reload(); await page.waitForFunction(() => !!window.WordcraftGame); await page.locator('#start-btn').click();
    assert.deepEqual(ledger(await snapshot()), cancelledBefore, 'Reload preserves question records and casts exactly');
    passed('Question progress survives reload and an abandoned retry never changes prior rewards');

    // Hold only the preview presentation for deterministic user skip actions.
    // The following reduced-motion completion still runs on its native clock.
    await page.setViewportSize({ width: 1280, height: 840 });
    const skipLedger = ledger(await snapshot());
    for (const [tier, method] of [[4, 'button'], [3, 'Escape']]) {
      await openMoves(tier);
      const cameraBeforeSkip = (await diagnose()).world.camera;
      const marker = await page.evaluate(() => { window.__qaCapturePreview = true; return window.__qaFxRuns.length; });
      try {
        await page.locator(`[data-preview-move="t${tier}-01"]`).click();
        await page.waitForFunction(() => { const f = WordcraftGame.diagnostics().adventure.fx; return f.active && Math.abs(f.progress - .45) < .00001; });
        if (method === 'button') await page.locator('.combat-fx-skip').click();
        else await page.keyboard.press('Escape');
      } finally {
        await page.evaluate(() => { window.__qaCapturePreview = false; });
      }
      const skipped = await completedFx(marker, { preview: true, stage: 'preview-skip-' + method, reason: 'skip' });
      assert.equal(skipped.skipped, true); await idle();
      compareCamera(cameraBeforeSkip, (await diagnose()).world.camera, 'Explicit ' + method + ' skip');
      assert.deepEqual(ledger(await snapshot()), skipLedger);
    }
    await dismiss(); await page.locator('#settings-btn').click();
    await page.locator('[data-setting="reducedMotion"]').check(); await page.locator('#panel-close').click();
    await openMoves(4); const reducedCamera = (await diagnose()).world.camera;
    const reducedMarker = await fxMarker();
    await page.locator('[data-preview-move="t4-04"]').click();
    const reducedRun = await completedFx(reducedMarker, { preview: true, stage: 'reduced-motion-native-clock' });
    const reduced = reducedRun.final;
    assert.equal(reducedRun.controlledUpdates, 0); assert.ok(reducedRun.nativeUpdates > 0);
    assert.equal(reduced.mode, 'reduced'); assert.ok(reduced.peakVoxels > 0 && reduced.peakVoxels <= 24);
    assert.ok(reduced.budget <= 24 && reduced.duration <= .6 && reduced.elapsed >= reduced.duration - .001);
    assert.ok(reducedRun.finishedAt - reducedRun.startedAt < 15000);
    report.reducedMotionRun = { ...reduced, controlledUpdates: reducedRun.controlledUpdates,
      wallSeconds: (reducedRun.finishedAt - reducedRun.startedAt) / 1000 };
    await idle(); compareCamera(reducedCamera, (await diagnose()).world.camera, 'Reduced motion');
    assert.equal((await diagnose()).adventure.fx.liveResources, 0);
    assert.deepEqual(ledger(await snapshot()), skipLedger);
    passed('Full-motion skip and reduced-motion equivalent restore the camera and release resources');

    await page.locator('.adventure-tabs [data-adventure-tab="sounds"]').click();
    assert.equal(await page.locator('[data-sfx]').count(), 50);
    await page.waitForFunction(() => WordcraftGame.diagnostics().sound.activeVoices === 0);
    for (const effect of content.effects) {
      const before = (await diagnose()).sound.sfxPlayed;
      await page.evaluate(() => { window.__qaAudio.peak = 0; });
      await page.locator(`[data-sfx="${effect.id}"]`).click();
      await page.waitForFunction(({ id, before }) => {
        const s = WordcraftGame.diagnostics().sound;
        return s.lastSfx?.id === id && s.sfxPlayed === before + 1 && __qaAudio.peak > .00001;
      }, { id: effect.id, before }, { timeout: 5000 });
      const signal = await page.evaluate(() => ({ ...__qaAudio })), sound = (await diagnose()).sound;
      assert.equal(signal.contextState, 'running'); assert.ok(Number.isFinite(signal.peak) && signal.peak < 1);
      assert.equal(sound.lastSfx.voices, effect.events.length);
      report.effects.push({ id: effect.id, peak: signal.peak, voices: sound.lastSfx.voices });
      await page.waitForFunction(() => WordcraftGame.diagnostics().sound.activeVoices === 0, null, { timeout: 4000 });
    }
    for (const music of content.music) {
      await page.locator('#music-track').selectOption(music.id);
      await page.evaluate(() => { window.__qaAudio.peak = 0; });
      await page.locator('#music-play').click();
      await page.waitForFunction(id => {
        const m = WordcraftGame.diagnostics().sound.music;
        return m.id === id && m.playing && __qaAudio.peak > .00001;
      }, music.id, { timeout: 5000 });
      report.tracks.push({ id: music.id, ...await page.evaluate(() => ({ peak: __qaAudio.peak, samples: __qaAudio.samples })) });
    }
    let previous = (await diagnose()).sound.music.id;
    for (let i = 0; i < 12; i++) {
      await page.locator('#music-next').click();
      const selected = (await diagnose()).sound.music.id; assert.notEqual(selected, previous); previous = selected;
    }
    for (const [width, height] of [[768, 1024], [390, 844]]) {
      await page.setViewportSize({ width, height }); await noOverflow('.menu-card', `Sound gallery ${width}`);
      await page.screenshot({ path: resolve(output, `sound-gallery-${width}.png`) });
    }
    passed('All 50 SFX produce real finite Web Audio output; all 10 BGM selections play and next-track never immediately repeats');

    await dismiss(); await page.locator('#book-btn').click(); await page.locator('[data-book-tab="words"]').click();
    await page.locator('#book-search').fill('cat');
    const cat = await page.evaluate(() => WORDCRAFT_CONTENT.words.find(w => w.lang === 'en' && w.word === 'cat'));
    await page.evaluate(() => { window.__qaSpeechMode = 'pending'; });
    await page.locator(`[data-practice="${cat.id}"]`).click();
    await page.waitForFunction(() => WordcraftGame.diagnostics().sound.music.pausedReason === 'speech');
    assert.equal((await diagnose()).sound.activeVoices, 0);
    await page.waitForFunction(() => __qaAudio.rms < .000001);
    await page.locator('#audio-help-btn').click(); await page.locator('#challenge-close').click();
    await page.evaluate(() => { window.__qaSpeechMode = 'success'; });
    await page.waitForFunction(() => WordcraftGame.diagnostics().sound.music.playing && __qaAudio.rms > .000001);
    passed('Listening immediately silences real synth output; completion/cancellation safely resumes music');

    await context.close();
    // Only isolated fixture RNG is controlled. Production spawn and encounter
    // code, world raycasting, navigation, lessons and HP logic remain untouched.
    for (const [seed, rarity, tier] of [[.7, 'uncommon', 2], [.9, 'elite', 3], [.99, 'boss', 4]]) {
      const seeded = await browser.newContext({ viewport: { width: 1280, height: 840 }, hasTouch: true, serviceWorkers: 'block' });
      await seeded.addInitScript(installFixture, { seed, reduced: true, muted: true });
      page = await startPage(seeded);
      const initial = await diagnose();
      assert.ok(initial.world.rarityCounts[rarity] > 0, `Actual ${rarity} spawn`);
      assert.ok(initial.world.rarityCounts.elite <= 2 && initial.world.rarityCounts.boss <= 1, 'Living rare encounter caps');
      const { candidate, before } = await tapVisibleEncounter(rarity);
      await waitForNativeEncounter(candidate, tier);
      if (tier === 2) await solveWord();
      else {
        await page.waitForFunction(id => WordcraftGame.diagnostics().adventure.lesson?.entityId === id, candidate.id, { timeout: 20000 });
        const lesson = (await diagnose()).adventure.lesson;
        assert.equal(lesson.tier, tier);
        const q = content.questions.find(q => q.id === lesson.id);
        const marker = await fxMarker();
        await page.locator(`[data-answer="${q.correctIndex}"]`).click();
        await completedFx(marker, { stage: 'roaming-' + rarity }); await idle();
        await page.locator('#knowledge-next').waitFor({ state: 'visible' });
      }
      let after = await snapshot(), d = await diagnose();
      assert.equal(d.adventure.lastAttack.tier, tier); assert.equal(d.adventure.lastAttack.preview, false);
      assert.equal(after.combat.casts[tier - 1], before.combat.casts[tier - 1] + 1);
      let survivor = d.world.encounters.find(e => e.id === candidate.id);
      assert.equal(survivor?.hp || 0, Math.max(0, candidate.hp - tier), `${rarity}: exactly one tier-appropriate hit`);
      assert.equal(after.kills - before.kills, candidate.hp <= tier ? 1 : 0);
      if (rarity === 'boss') {
        let casts = 1;
        while (survivor && casts < 4) {
          const priorHp = survivor.hp;
          await page.locator('#knowledge-next').click();
          await page.waitForFunction(() => WordcraftGame.diagnostics().adventure.lesson?.done === false);
          const activeId = (await diagnose()).adventure.lesson.id;
          const activeQuestion = content.questions.find(q => q.id === activeId);
          const marker = await fxMarker();
          await page.locator(`[data-answer="${activeQuestion.correctIndex}"]`).click();
          await completedFx(marker, { stage: 'roaming-boss-next-hit' }); await idle();
          await page.locator('#knowledge-next').waitFor({ state: 'visible' });
          d = await diagnose(); after = await snapshot(); survivor = d.world.encounters.find(e => e.id === candidate.id); casts++;
          assert.equal(survivor?.hp || 0, Math.max(0, priorHp - 4));
        }
        assert.equal(survivor, undefined, 'The actual roaming boss must be defeated');
        assert.equal(after.combat.casts[3], before.combat.casts[3] + casts);
        assert.equal(after.combat.wins.boss, before.combat.wins.boss + 1);
        assert.equal(after.kills, before.kills + 1);
        assert.equal(after.bosses, before.bosses, 'Roaming boss cannot increment legacy guardian completion');
        assert.deepEqual(after.bossCleared, before.bossCleared, 'Roaming boss cannot unlock a guardian biome');
        const won = ledger(after); await page.locator('#knowledge-next').click();
        assert.deepEqual(ledger(await snapshot()), won, 'Closing boss victory cannot award it twice');
      }
      await page.screenshot({ path: resolve(output, `encounter-${rarity}.png`) });
      report.encounters.push({ rarity, tier, speciesId: candidate.speciesId, beforeHp: candidate.hp, afterHp: survivor?.hp || 0 });
      await seeded.close(); passed(`Seeded ${rarity} spawns in the actual world and routes to tier-${tier} learning/combat`);
    }
    assert.equal(report.effects.length, 50, 'Gameplay suite requires every real SFX check');
    assert.equal(report.tracks.length, 10, 'Gameplay suite requires every BGM selection');
    assert.deepEqual(report.encounters.map(entry => entry.rarity), ['uncommon', 'elite', 'boss']);
    assert.ok(report.reducedMotionRun, 'Gameplay suite requires native reduced-motion completion');
    report.suites.gameplay.status = 'passed';
  } else {
    await context.close();
  }

  assert.equal(report.moves.length, galleryMoves.length, 'Selected gallery evidence must have its complete scope');
  for (const [name, suite] of Object.entries(report.suites)) {
    assert.equal(suite.status, suite.required ? 'passed' : 'not-selected', name + ': selected suite must finish');
  }
  assert.deepEqual(report.errors, [], 'No browser runtime errors');
  assert.deepEqual(report.consoleErrors, [], 'No caught cinematic/render errors');
  report.passed = report.success = true;
} catch (error) {
  failure = error; report.passed = report.success = false; report.failure = error.stack || String(error);
  try { if (page && !page.isClosed()) report.failureDiagnostics = await diagnose(); } catch {}
  try { if (page && !page.isClosed()) report.failureNavigation = await page.evaluate(() => ({
    current: window.__qaNavigationSnapshot?.(), trace: window.__qaWorldProbe?.navigation,
    events: window.__qaWorldProbe?.events, approaches: window.__qaWorldProbe?.approaches,
    encounters: window.__qaWorldProbe?.encounters, encounterWait: window.__qaEncounterWait
  })); } catch {}
  try { if (page && !page.isClosed()) await page.screenshot({ path: resolve(output, 'failure.png') }); } catch {}
  console.error(report.failure);
} finally {
  report.elapsedSeconds = Math.round((Date.now() - began) / 1000);
  await writeFile(resolve(output, 'report.json'), JSON.stringify(report, null, 2));
  if (browser) await browser.close();
  await new Promise(r => server.close(r));
}
if (failure) throw failure;
console.log(`WORDCRAFT_CINEMATIC_PASS mode=${report.mode}: ${report.checks.length} checks, ${report.moves.length} rendered moves, ${report.effects.length} real SFX, ${report.tracks.length} BGM tracks`);
