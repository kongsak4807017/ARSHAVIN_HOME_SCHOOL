import assert from 'node:assert/strict';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// A small integration gate for the actual shipped settings and sound room.
// Native AudioContext processing/resume and real click/keyboard input are used.
// Signal loudness is measured separately by measure-wordcraft-audio.mjs.
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'qa/wordcraft-audio-controls');
const started = Date.now();
const report = { passed: false, startedAt: new Date().toISOString(), checks: [],
  runtimeErrors: [], screenshots: [], viewport: { width: 1024, height: 768 },
  evidence: 'Shipped game, native Chromium AudioContext, real UI input, blocked service workers. A minimal returning-player save avoids the spoken first-run guide; no audio implementation or playback result is mocked.' };
let browser, page, server;
await mkdir(output, { recursive: true });
const passed = name => { report.checks.push(name); console.log('Wordcraft audio controls:', name); };

async function startServer() {
  const mime = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript;charset=utf-8',
    '.css': 'text/css;charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
  server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      let path = resolve(root, '.' + pathname);
      if (path !== resolve(root) && !path.startsWith(resolve(root) + sep)) {
        response.writeHead(403); response.end(); return;
      }
      if ((await stat(path)).isDirectory()) path = resolve(path, 'index.html');
      const body = await readFile(path);
      response.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream',
        'Cache-Control': 'no-store', 'Content-Length': body.length });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch (_) { response.writeHead(404); response.end('Not found'); }
  });
  await new Promise((resolveReady, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveReady);
  });
  return 'http://127.0.0.1:' + server.address().port + '/wordcraft/';
}

const settings = () => page.evaluate(() => WordcraftGame.snapshot().settings);
const sound = () => page.evaluate(() => WordcraftGame.diagnostics().sound);
async function assertLevels(expected, prefix) {
  const current = await settings();
  const mix = (await sound()).mix;
  for (const [key, value] of Object.entries(expected)) {
    assert.equal(current[key], value, prefix + ': saved ' + key);
    assert.equal(mix[key === 'volume' ? 'masterVolume' : key], value, prefix + ': mixer ' + key);
  }
}
async function setLevel(selector, value) {
  const input = page.locator(selector);
  const minimum = Number(await input.getAttribute('min'));
  const step = Number(await input.getAttribute('step'));
  const count = Math.round((value - minimum) / step);
  assert.ok(Math.abs(minimum + count * step - value) < 1e-8, 'Requested value fits slider step');
  await input.focus();
  await input.press('Home');
  for (let i = 0; i < count; i++) await input.press('ArrowRight');
  await input.press('Tab');
  assert.equal(Number(await input.inputValue()), value, selector + ': keyboard changes range');
}
async function openSettings() {
  await page.locator('#settings-btn').click();
  await page.locator('#settings-sfxVolume').waitFor({ state: 'visible' });
}
async function startGame(url) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.WordcraftGame);
  await page.locator('#start-btn').click();
  await page.waitForFunction(() => WordcraftGame.diagnostics().started);
  await openSettings();
}
async function openSounds() {
  await page.locator('#open-sound-gallery').click();
  await page.locator('#sound-sfxVolume').waitFor({ state: 'visible' });
}
async function stopMusic() {
  if ((await settings()).music) await page.locator('#music-toggle').click();
  await page.waitForFunction(() => !WordcraftGame.diagnostics().sound.music.playing);
}
async function previewSfx() {
  const before = (await sound()).sfxPlayed;
  await page.locator('[data-sfx="menu-peek"]').click();
  await page.waitForFunction(count => WordcraftGame.diagnostics().sound.sfxPlayed === count + 1, before);
  assert.equal((await sound()).lastSfx.id, 'menu-peek');
  assert.match(await page.locator('#sound-preview-status').innerText(), /กำลังเล่นเอฟเฟกต์/);
}
async function previewMusic() {
  await page.locator('#music-track').selectOption('meadow-window');
  await page.locator('#music-play').click();
  await page.waitForFunction(() => {
    const status = WordcraftGame.diagnostics().sound.music;
    return status.playing && status.id === 'meadow-window';
  });
  assert.match(await page.locator('#sound-preview-status').innerText(), /กำลังทดลองเพลง/);
}
async function screenshot(name) {
  await page.screenshot({ path: resolve(output, name), fullPage: true });
  report.screenshots.push(name);
}
async function blockedPreview(kind, expected, reason) {
  const before = (await sound()).sfxPlayed;
  await page.locator(kind === 'music' ? '#music-play' : '[data-sfx="menu-peek"]').click();
  await page.waitForFunction(text => document.getElementById('sound-preview-status').textContent.includes(text), reason);
  await assertLevels(expected, reason + ' preserved before consent');
  assert.equal((await sound()).sfxPlayed, before, reason + ': no SFX started');
  if (kind === 'music') assert.equal((await sound()).music.playing, false);
  assert.equal(await page.locator('#sound-enable-test').isVisible(), true);
  assert.ok((await page.locator('#sound-enable-detail').innerText()).length > 20, 'Recovery explains its changes');
  await page.locator('#sound-enable-test').click();
  if (kind === 'music') await page.waitForFunction(() => WordcraftGame.diagnostics().sound.music.playing);
  else await page.waitForFunction(count => WordcraftGame.diagnostics().sound.sfxPlayed === count + 1, before);
}

try {
  const url = await startServer();
  browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const context = await browser.newContext({ viewport: report.viewport, serviceWorkers: 'block' });
  await context.addInitScript(() => {
    // Only initialize an empty profile; reloads must exercise the real saved data.
    const key = 'arshavin.wordcraft.save.v1';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ version: 1, round: 1,
      settings: { quality: 'low', reducedMotion: true, music: false } }));
    // Observe the production-created native context without replacing any node,
    // resume promise, oscillator, destination, or audio processing.
    const nativeCreate = AudioContext.prototype.createDynamicsCompressor;
    AudioContext.prototype.createDynamicsCompressor = function (...args) {
      const node = Reflect.apply(nativeCreate, this, args);
      window.__audioControlsContext = this;
      return node;
    };
  });
  page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => report.runtimeErrors.push(error.message));
  await startGame(url);
  await setLevel('#settings-volume', .7);
  await setLevel('#settings-sfxVolume', .35);
  await setLevel('#settings-musicVolume', .45);
  await assertLevels({ volume: .7, sfxVolume: .35, musicVolume: .45 }, 'Separate settings controls');
  await screenshot('01-settings-tablet.png');
  await startGame(url);
  await assertLevels({ volume: .7, sfxVolume: .35, musicVolume: .45 }, 'Reload persistence');
  for (const [key, value] of Object.entries({ volume: .7, sfxVolume: .35, musicVolume: .45 })) {
    assert.equal(Number(await page.locator('#settings-' + key).inputValue()), value);
  }
  await openSounds();
  for (const [key, value] of Object.entries({ volume: .7, sfxVolume: .35, musicVolume: .45 })) {
    assert.equal(Number(await page.locator('#sound-' + key).inputValue()), value);
  }
  passed('Independent master/SFX/BGM controls persist across reload and agree in both screens');

  for (const key of ['volume', 'sfxVolume', 'musicVolume']) await setLevel('#sound-' + key, .1);
  await previewSfx();
  await previewMusic();
  await assertLevels({ volume: .1, sfxVolume: .1, musicVolume: .1 }, 'Low positive preview');
  assert.match(await page.locator('#sound-level-status').innerText(), /ระดับเสียงต่ำ/);
  assert.equal(await page.locator('#sound-enable-test').isVisible(), false);
  passed('Successful SFX and BGM previews preserve explicitly saved low positive levels');
  await stopMusic();

  for (const kind of ['sfx', 'music']) {
    const suspendedAt = await page.evaluate(async () => {
      const ctx = window.__audioControlsContext;
      if (!(ctx instanceof AudioContext)) throw Error('Production must use a real AudioContext');
      await ctx.suspend();
      return { state: ctx.state, time: ctx.currentTime };
    });
    assert.equal(suspendedAt.state, 'suspended');
    if (kind === 'sfx') await previewSfx(); else await previewMusic();
    await page.waitForFunction(time => window.__audioControlsContext.state === 'running' &&
      window.__audioControlsContext.currentTime > time, suspendedAt.time);
    await assertLevels({ volume: .1, sfxVolume: .1, musicVolume: .1 }, 'Resume preserves preferences');
    passed('The first ' + kind.toUpperCase() + ' preview click resumes the actual suspended native context and plays');
    await stopMusic();
  }

  await page.locator('#sound-muted').check();
  await blockedPreview('sfx', { volume: .1, sfxVolume: .1, musicVolume: .1, muted: true }, 'ปิดเสียงทั้งหมดอยู่');
  await assertLevels({ volume: .1, sfxVolume: .1, musicVolume: .1, muted: false }, 'Explicit unmute');
  passed('Muted preview stays muted until explicit recovery, which preserves positive levels');

  await setLevel('#sound-volume', 0);
  await blockedPreview('sfx', { volume: 0, sfxVolume: .1, musicVolume: .1, muted: false }, 'เสียงรวมอยู่ที่ 0%');
  await assertLevels({ volume: .7, sfxVolume: .1, musicVolume: .1 }, 'Explicit master recovery');
  passed('Master-zero recovery restores the announced 70% without changing either channel');

  await setLevel('#sound-sfxVolume', 0);
  await blockedPreview('sfx', { volume: .7, sfxVolume: 0, musicVolume: .1 }, 'เอฟเฟกต์อยู่ที่ 0%');
  await assertLevels({ volume: .7, sfxVolume: .85, musicVolume: .1 }, 'Explicit SFX recovery');
  passed('SFX-zero recovery restores the announced 85% and preserves the music channel');

  await setLevel('#sound-musicVolume', 0);
  await blockedPreview('music', { volume: .7, sfxVolume: .85, musicVolume: 0 }, 'เพลงอยู่ที่ 0%');
  await assertLevels({ volume: .7, sfxVolume: .85, musicVolume: .75 }, 'Explicit BGM recovery');
  passed('BGM-zero recovery restores the announced 75%, starts music and preserves SFX/master');
  const layout = await page.evaluate(() => ({ width: innerWidth,
    documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth }));
  assert.ok(Math.max(layout.documentWidth, layout.bodyWidth) <= layout.width + 1, 'Tablet layout has no horizontal document overflow');
  report.layout = layout;
  await screenshot('02-sound-room-tablet.png');
  passed('Tablet sound room remains within the viewport');

  await startGame(url);
  await assertLevels({ volume: .7, sfxVolume: .85, musicVolume: .75, muted: false }, 'Recovery persistence');
  report.finalSettings = await settings();
  report.finalSound = await sound();
  passed('Explicit recovery preferences remain saved after reload');
  assert.deepEqual(report.runtimeErrors, [], 'No uncaught page errors');
  report.passed = true;
} catch (error) {
  report.error = error.stack || String(error);
  if (page) await screenshot('failure.png').catch(() => {});
  console.error(report.error);
  process.exitCode = 1;
} finally {
  report.durationMs = Date.now() - started;
  await writeFile(resolve(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  if (browser) await browser.close();
  if (server) await new Promise(resolveClose => { server.close(resolveClose); server.closeAllConnections(); });
}
