import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { chromium } from 'playwright';

// Reproduce the deployed pre-expansion release, including its actual worker,
// cache manifest, normalizer and MP3s. CI checkout must use fetch-depth: 0.
const BASE_SHA = '9a6b85882779b370a337912a0ddac0f3983fbdd3';
const ASSET_RELEASE = 'family-android-v1';
const CONTENT_RELEASE = 'cinematic-v1';
const SAVE_KEY = 'arshavin.wordcraft.save.v1';
const BACKUP_KEY = SAVE_KEY + '.backup.' + CONTENT_RELEASE;
const root = fileURLToPath(new URL('../', import.meta.url));
const baselineFiles = new Map();
// Read the historical tree once. Per-file git processes make thousands of
// audio requests exceed worker-install deadlines on Windows; bytes stay exact.
const historicalArchive = execFileSync('git', ['-c', 'core.autocrlf=false', 'archive', '--format=tar', BASE_SHA, 'wordcraft'], {
  cwd: root, maxBuffer: 128 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe']
});
for (let offset = 0; offset + 512 <= historicalArchive.length;) {
  const header = historicalArchive.subarray(offset, offset + 512);
  if (header.every(byte => byte === 0)) break;
  const name = header.subarray(0, 100).toString().replace(/\0.*$/, '');
  const prefix = header.subarray(345, 500).toString().replace(/\0.*$/, '');
  const size = Number.parseInt(header.subarray(124, 136).toString().replace(/\0.*$/, '').trim() || '0', 8);
  if (!Number.isSafeInteger(size) || size < 0 || offset + 512 + size > historicalArchive.length) throw Error('Invalid historical tar entry');
  const type = String.fromCharCode(header[156]);
  if (type === '0' || type === '\0') baselineFiles.set(prefix ? prefix + '/' + name : name, historicalArchive.subarray(offset + 512, offset + 512 + size));
  offset += 512 + Math.ceil(size / 512) * 512;
}
function baselineFile(path) {
  if (!baselineFiles.has(path)) {
    baselineFiles.set(path, execFileSync('git', ['show', `${BASE_SHA}:${path}`], {
      cwd: root, maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe']
    }));
  }
  return baselineFiles.get(path);
}
function buildFrom(worker) {
  const match = worker.match(/const BUILD\s*=\s*(['"])([^'"]+)\1;/);
  assert.ok(match, 'Worker has a concrete build identity');
  return match[2];
}
function assetsFrom(worker) {
  return JSON.parse(worker.match(/const ASSETS\s*=\s*(\[[\s\S]*?\]);/)[1]);
}
const oldWorker = baselineFile('wordcraft/sw.js').toString();
const newWorker = await readFile(resolve(root, 'wordcraft/sw.js'), 'utf8');
const oldBuild = buildFrom(oldWorker), newBuild = buildFrom(newWorker);
assert.notEqual(newBuild, oldBuild, 'Regenerate the complete release cache before this upgrade gate');
const oldAssets = assetsFrom(oldWorker), newAssets = assetsFrom(newWorker);
const baseline = vm.createContext({ window: {} });
for (const path of ['wordcraft/content.js', 'wordcraft/rules.js', 'wordcraft/speech-manifest.js']) {
  vm.runInContext(baselineFile(path).toString(), baseline, { filename: path });
}
const current = vm.createContext({ window: {} });
vm.runInContext(await readFile(resolve(root, 'wordcraft/speech-manifest.js'), 'utf8'), current);
assert.equal(current.window.WORDCRAFT_SPEECH_META?.schemaVersion, 2, 'Natural pack is a release prerequisite');
assert.equal(current.window.WORDCRAFT_SPEECH_META?.engine, 'edge-tts');
const natural = current.window.WORDCRAFT_SPEECH;
// Hold an early cache request, independent of speech-map insertion order.
const heldClip = newAssets.find(asset => /^speech-natural\/(th|en)\/[a-f0-9]{24}\.mp3$/.test(asset.path))?.path;
assert.ok(heldClip, 'Natural pack has a recording to hold during installation');
const brushPath = natural['en|brush'];
assert.match(brushPath, /^speech-natural\/en\/[a-f0-9]{24}\.mp3$/);
const legacyPath = baseline.window.WORDCRAFT_SPEECH['en|cat'];
const legacyBytes = baselineFile('wordcraft/' + legacyPath);
const brushBytes = await readFile(resolve(root, 'wordcraft', brushPath));

const initial = {
  version: 1, score: 321, stars: 40, wood: 19, stone: 11, crystal: 3,
  round: 7, biome: 2, kills: 4, crafted: 1, independent: 1, spellingIndependent: 1,
  biomeKills: [2, 1, 1, 0], owned: [baseline.window.WORDCRAFT_CONTENT.recipes[0].id],
  builds: [{ x: 5, y: 1, z: 5, type: 'wood', biome: 2 }],
  words: { 'en-001': { attempts: 3, correct: 2, independent: 1, fullIndependent: 1,
    recallIndependent: 0, assisted: 1, hints: 1, listenErrors: 0, spellErrors: 1,
    dueAt: 10, lastRound: 6, firstListenCorrect: 2 } },
  history: [{ wordId: 'en-001', lang: 'en', independent: true, hints: 0,
    listenErrors: 0, spellErrors: 0, mode: 'spell', at: '2026-12-16T12:00:00.000Z', round: 6 }],
  settings: { muted: true, music: false, volume: .7, largeText: true,
    reducedMotion: true, quality: 'low', language: 'mixed', difficulty: '3', support: 'independent' },
  createdAt: '2026-12-16T10:00:00.000Z'
};
let stage = 'old', gateOpen = false, releaseGate, heldRequestSeen;
const installationGate = new Promise(resolveGate => { releaseGate = resolveGate; });
const installationHeld = new Promise(resolveHeld => { heldRequestSeen = resolveHeld; });
const mime = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  try {
    const version = stage;
    const url = new URL(req.url, 'http://localhost');
    const file = resolve(root, '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw Error('Invalid path');
    const relative = file.slice(root.length).split(sep).join('/').replace(/^\//, '');
    if (version === 'new' && relative === 'wordcraft/' + heldClip && !gateOpen) {
      heldRequestSeen();
      await installationGate;
    }
    const body = version === 'old' ? baselineFile(relative) : await readFile(file);
    res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream');
    // Both real workers reject no-store/no-cache static responses. Revalidate
    // ordinary HTTP entries while leaving worker-owned integrity caches valid.
    res.setHeader('Cache-Control', relative === 'wordcraft/sw.js' ? 'no-cache' : 'public, max-age=0, must-revalidate');
    if (extname(file) === '.mp3') {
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
  } catch {
    if (!res.headersSent) res.statusCode = 404;
    res.end('Not found');
  }
});
await new Promise(resolveListening => server.listen(0, '127.0.0.1', resolveListening));
const base = `http://127.0.0.1:${server.address().port}`;
const entry = base + '/wordcraft/index.html';
// Use parsed scripts as the navigation milestone. The assertions below must
// still prove game readiness, worker startup/adoption, the complete cache,
// offline media playback and save recovery before this upgrade can pass.
const navigationReady = { waitUntil: 'domcontentloaded', timeout: 45000 };
const cachePrefix = 'arshavin-wordcraft-static:' + encodeURIComponent('/wordcraft/') + ':';
let browser, page, oldTab;
const errors = [];
function watchErrors(tab) {
  tab.on('pageerror', error => { const detail = error.stack || error.message; if (!errors.includes(detail)) errors.push(detail); });
}
async function loaded(tab) {
  await tab.waitForFunction(() => !!window.WordcraftGame, {}, { timeout: 45000 });
}
async function assertNewRelease(tab) {
  const state = await tab.evaluate(() => ({ version: WordcraftGame.version,
    words: WORDCRAFT_CONTENT.words.length, sentences: WORDCRAFT_CONTENT.sentences.length,
    metadata: WORDCRAFT_SPEECH_META, voices: WordcraftGame.diagnostics().voices }));
  assert.equal(state.version, '1.4.0-family');
  assert.equal(state.words, 800); assert.equal(state.sentences, 200);
  assert.equal(state.metadata.schemaVersion, 2);
  assert.equal(state.voices.pack.qualified, true, 'The app accepts the actual recording metadata');
  assert.equal(state.voices.recorded.th, true); assert.equal(state.voices.recorded.en, true);
  assert.ok(state.voices.recordingCounts.th >= 560 && state.voices.recordingCounts.en >= 240);
}
async function byteRange(tab, path, expected) {
  const result = await tab.evaluate(async path => {
    const response = await fetch(path, { headers: { Range: 'bytes=0-63' } });
    return { status: response.status, range: response.headers.get('Content-Range'),
      bytes: Array.from(new Uint8Array(await response.arrayBuffer())) };
  }, path);
  assert.equal(result.status, 206, path + ': offline byte range');
  assert.equal(result.range, `bytes 0-63/${expected.length}`);
  assert.deepEqual(result.bytes, Array.from(expected.subarray(0, 64)));
}
async function controllerStatus(tab) {
  return tab.evaluate(release => new Promise((resolveStatus, reject) => {
    const controller = navigator.serviceWorker.controller;
    if (!controller) { reject(Error('No worker controls this existing tab')); return; }
    const channel = new MessageChannel();
    const timeout = setTimeout(() => { channel.port1.close(); reject(Error('Controlling worker did not identify its release')); }, 5000);
    channel.port1.onmessage = event => { clearTimeout(timeout); channel.port1.close(); resolveStatus(event.data); };
    controller.postMessage({ type: 'WORDCRAFT_GET_STATUS', release }, [channel.port2]);
  }), ASSET_RELEASE);
}

try {
  browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  await context.addInitScript(({ key, initial }) => {
    if (!/^https?:$/.test(location.protocol)) return;
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(initial));
  }, { key: SAVE_KEY, initial });
  page = await context.newPage(); watchErrors(page);
  await page.goto(entry, navigationReady); await loaded(page);
  assert.equal(await page.evaluate(() => WORDCRAFT_CONTENT.words.length), 240);
  await page.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/wordcraft/sw.js'), {}, { timeout: 60000 });
  const legacyCache = await page.evaluate(async name => (await (await caches.open(name)).keys()).length, cachePrefix + oldBuild);
  assert.equal(legacyCache, oldAssets.length, 'The real deployed worker installed its complete old cache');
  const legacySave = await page.evaluate(() => WordcraftGame.snapshot());
  oldTab = await context.newPage(); watchErrors(oldTab);
  await oldTab.goto(entry, navigationReady); await loaded(oldTab);
  assert.equal(await oldTab.evaluate(() => WORDCRAFT_CONTENT.words.length), 240);
  console.log('Wordcraft upgrade: actual old release active, populated save and second legacy tab ready');

  await page.bringToFront();
  stage = 'new';
  await page.reload(navigationReady); await loaded(page); await assertNewRelease(page);
  let heldTimeout;
  try {
    await Promise.race([installationHeld, new Promise((_, reject) => { heldTimeout = setTimeout(() => reject(Error('New worker did not start installing the natural pack')), 15000); })]);
  } finally { clearTimeout(heldTimeout); }
  assert.equal(await page.evaluate(() => WordcraftGame.diagnostics().offline.state), 'preparing', 'Incomplete cache must not be marked offline-ready');
  const migrated = await page.evaluate(() => WordcraftGame.snapshot());
  for (const key of ['score', 'stars', 'wood', 'stone', 'crystal', 'round', 'biome', 'createdAt']) assert.equal(migrated[key], legacySave[key], key + ' preserved');
  for (const key of ['words', 'owned', 'builds', 'history']) assert.deepEqual(migrated[key], legacySave[key], key + ' preserved');
  await page.locator('#start-btn').click(); await page.locator('#settings-btn').click();
  assert.ok((await page.locator('#panel-body [data-offline-status]').textContent()).includes('กำลังเตรียม'));
  await page.locator('#panel-close').click(); await page.locator('#book-btn').click();
  await page.locator('#book-search').fill('brush');
  await page.locator('[data-practice="en-153"]').click();
  const word = await page.evaluate(() => WORDCRAFT_CONTENT.words.find(w => w.id === 'en-153'));
  await page.locator('#audio-help-btn').click();
  await page.getByRole('button', { name: word.word, exact: true }).and(page.locator('.word-choice')).click();
  await page.getByRole('button', { name: 'ชิ้นคำ ' + word.tiles[0], exact: true }).and(page.locator('.letter-tile:not([disabled])')).first().click();
  await page.evaluate(() => { window.__upgradeDocument = 'same-practice-document'; });

  gateOpen = true; releaseGate();
  await page.waitForFunction(() => WordcraftGame.diagnostics().offline.state === 'ready', {}, { timeout: 60000 });
  const adopted = await page.evaluate(() => ({ offline: WordcraftGame.diagnostics().offline,
    phase: WordcraftGame.diagnostics().phase, wordId: WordcraftGame.diagnostics().wordId,
    document: window.__upgradeDocument, filled: document.querySelectorAll('.answer-slot.filled').length }));
  assert.equal(adopted.offline.release, ASSET_RELEASE); assert.equal(adopted.offline.build, newBuild);
  assert.equal(adopted.document, 'same-practice-document', 'Worker adoption does not reload a live challenge');
  assert.equal(adopted.phase, 'spell'); assert.equal(adopted.wordId, 'en-153'); assert.equal(adopted.filled, 1);
  assert.equal(await oldTab.evaluate(() => WORDCRAFT_CONTENT.words.length), 240, 'The other tab remains an actual old document');
  for (const tab of [page, oldTab]) {
    const controller = await controllerStatus(tab);
    assert.equal(controller.release, ASSET_RELEASE); assert.equal(controller.build, newBuild);
    assert.equal(controller.ready, true, 'The new complete worker controls both existing documents before either reloads');
  }
  const installed = await page.evaluate(async ({ prefix, build }) => {
    const names = (await caches.keys()).filter(name => name.startsWith(prefix));
    return { names, count: (await (await caches.open(prefix + build)).keys()).length };
  }, { prefix: cachePrefix, build: newBuild });
  assert.equal(installed.count, newAssets.length, 'The active build has its exact complete asset set');
  assert.ok(installed.names.includes(cachePrefix + oldBuild), 'Verified legacy speech remains available to the open old tab');
  for (const tile of word.tiles.slice(1)) {
    await page.getByRole('button', { name: 'ชิ้นคำ ' + tile, exact: true }).and(page.locator('.letter-tile:not([disabled])')).first().click();
  }
  await page.locator('#submit-word').click();
  await page.waitForFunction(() => WordcraftGame.diagnostics().phase === 'success');
  await page.locator('#success-next').click();
  const earned = await page.evaluate(() => WordcraftGame.snapshot());
  assert.equal(earned.words['en-153'].correct, 1); assert.equal(earned.stars, legacySave.stars + 1);
  const backup = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), BACKUP_KEY);
  assert.equal(backup.contentRelease, CONTENT_RELEASE); assert.equal(backup.words['en-153'].correct, 1);
  console.log('Wordcraft upgrade: installed worker adopted without closing the old tab or interrupting a half-completed word');

  await context.setOffline(true);
  await page.reload(navigationReady); await loaded(page); await assertNewRelease(page);
  await page.waitForFunction(() => WordcraftGame.diagnostics().offline.state === 'ready', {}, { timeout: 15000 });
  const offlineSave = await page.evaluate(() => WordcraftGame.snapshot());
  assert.deepEqual(offlineSave.words['en-153'], earned.words['en-153']);
  assert.deepEqual(offlineSave.words['en-001'], legacySave.words['en-001']);
  assert.deepEqual(offlineSave.builds, earned.builds); assert.equal(offlineSave.stars, earned.stars);
  await byteRange(page, brushPath, brushBytes);
  await byteRange(oldTab, legacyPath, legacyBytes);
  await page.locator('#start-btn').click(); await page.locator('#settings-btn').click();
  assert.ok((await page.locator('#panel-body [data-offline-status]').textContent()).includes('พร้อมเล่นออฟไลน์'));
  await page.locator('[data-setting="muted"]').uncheck();
  await page.locator('[data-setting="speechSource"]').selectOption('auto');
  await page.locator('#panel-close').click(); await page.locator('#book-btn').click();
  await page.locator('#book-search').fill('brush'); await page.locator('[data-practice="en-153"]').click();
  await page.waitForFunction(() => {
    const speech = WordcraftGame.diagnostics().speech;
    return speech.source === 'recorded' && speech.status === 'completed';
  }, {}, { timeout: 15000 });
  assert.equal(await page.evaluate(() => WordcraftGame.diagnostics().speech.recording), brushPath);
  await page.locator('#challenge-close').click();
  console.log('Wordcraft upgrade: offline reload retains 1,000 items/save, actual game plays natural speech, and both MP3 range routes work');

  // Leave the new document first, so its pagehide autosave cannot accidentally
  // undo the simulated old-normalizer overwrite before the next load.
  await page.goto('about:blank');
  const rolledBack = await oldTab.evaluate(({ key, backupKey }) => {
    const before = JSON.parse(localStorage.getItem(key));
    const previous = WordcraftRules.normalize(before, WORDCRAFT_CONTENT);
    localStorage.setItem(key, JSON.stringify(previous));
    return { hadNewWord: !!before.words['en-153'], keptNewWord: !!previous.words['en-153'],
      release: previous.contentRelease, backupWord: JSON.parse(localStorage.getItem(backupKey)).words['en-153'] };
  }, { key: SAVE_KEY, backupKey: BACKUP_KEY });
  assert.equal(rolledBack.hadNewWord, true); assert.equal(rolledBack.keptNewWord, false);
  assert.equal(rolledBack.release, undefined); assert.deepEqual(rolledBack.backupWord, earned.words['en-153']);
  await page.goto(entry, navigationReady); await loaded(page); await assertNewRelease(page);
  const recovered = await page.evaluate(() => WordcraftGame.snapshot());
  assert.deepEqual(recovered.words['en-153'], earned.words['en-153'], 'Release backup recovers progress discarded by the actual old normalizer');
  assert.deepEqual(recovered.words['en-001'], earned.words['en-001']);
  assert.deepEqual(recovered.builds, earned.builds); assert.equal(recovered.stars, earned.stars);
  assert.ok(recovered.history.some(item => item.wordId === 'en-153'));
  assert.deepEqual(errors, [], 'No runtime errors during old-to-new upgrade/offline recovery');
  console.log('Wordcraft upgrade: old-normalizer rollback recovered from the release backup; all upgrade checks PASS');
  await context.close();
} catch (error) {
  console.error('Wordcraft upgrade failure:', error.stack || error.message);
  if (page && !page.isClosed()) console.error('Current diagnostics:', await page.evaluate(() => window.WordcraftGame?.diagnostics()).catch(() => null));
  console.error('Runtime errors:', errors);
  throw error;
} finally {
  gateOpen = true; releaseGate();
  if (browser) await browser.close();
  server.closeAllConnections(); await new Promise(resolveClosed => server.close(resolveClosed));
}
