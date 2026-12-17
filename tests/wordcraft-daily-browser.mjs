import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// UI behavior uses controlled device voices. Actual MP3 decoding/playback is
// checked separately, with native Audio and AudioContext in a clean context.
// Neither a decoder nor an ended event establishes pronunciation quality.
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'qa/wordcraft-daily');
await mkdir(output, { recursive: true });
const report = { checks: [], runtimeErrors: [], decodedAudio: [], pronunciationReviewed: false };
const mediaOnly = process.argv.includes('--media-only');
const mime = { '.html':'text/html;charset=utf-8', '.js':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.mp3':'audio/mpeg', '.svg':'image/svg+xml', '.png':'image/png',
  '.ttf':'font/ttf', '.webmanifest':'application/manifest+json' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/wordcraft/__qa_media.html') {
      res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('<!doctype html><html lang="en"><meta charset="utf-8"><title>Wordcraft media check</title><button id="enable-audio-check">Enable audio check</button></html>');
      return;
    }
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
  } catch { res.statusCode = 404; res.end('Not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
let browser, page;
const passed = name => { report.checks.push(name); console.log('Wordcraft daily:', name); };

function installFixture({ mocked }) {
  const key = 'arshavin.wordcraft.save.v1';
  if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
    version: 1, stars: 25, round: 1,
    settings: { muted: !mocked, music: false, volume: .7, largeText: true,
      reducedMotion: true, quality: 'low', language: 'mixed', difficulty: '3',
      support: 'independent', focus: 'all', speechSource: mocked ? 'device' : 'auto' }
  }));
  if (!mocked) return;
  window.__qaSpeechMode = 'success'; window.__qaSpeechCalls = [];
  const voices = [
    { voiceURI: 'qa-th-a', name: 'QA Thai Natural A', lang: 'th-TH', localService: true },
    { voiceURI: 'qa-th-b', name: 'QA Thai Natural B', lang: 'th-TH', localService: true },
    { voiceURI: 'qa-en-a', name: 'QA English Natural A', lang: 'en-US', localService: true },
    { voiceURI: 'qa-en-b', name: 'QA English Natural B', lang: 'en-US', localService: true },
    { voiceURI: 'qa-fr', name: 'QA French Natural', lang: 'fr-FR', localService: true }
  ];
  let current = null;
  const speech = {
    getVoices: () => voices, paused: false, addEventListener() {}, removeEventListener() {}, resume() {},
    speak(utterance) {
      current = utterance;
      window.__qaSpeechCalls.push({ text: utterance.text, lang: utterance.lang, rate: utterance.rate, voice: utterance.voice?.voiceURI });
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
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class {
    constructor(text) { this.text = text; }
  } });
}

async function visibleWords() {
  return page.locator('[data-practice]').evaluateAll(nodes => nodes.map(node =>
    window.WORDCRAFT_CONTENT.words.find(word => word.id === node.dataset.practice)));
}
async function openBook(tab = 'words') {
  const state = await page.evaluate(() => WordcraftGame.diagnostics());
  if (state.phase) await page.locator('#challenge-close').click();
  if (state.panel && state.panel !== 'book') await page.locator('#panel-close').click();
  if (state.panel !== 'book') await page.locator('#book-btn').click();
  await page.locator(`[data-book-tab="${tab}"]`).click();
  await page.locator('[data-book-lang="all"]').click();
  if (tab === 'words') await page.locator('[data-book-skill="all"]').click();
}
async function practiceWord(word) {
  await openBook(); await page.locator('#book-search').fill(word.word);
  await page.locator(`[data-practice="${word.id}"]`).click();
  await page.waitForFunction(id => WordcraftGame.diagnostics().wordId === id, word.id);
}
async function finishWord(word) {
  for (const tile of word.tiles) {
    await page.getByRole('button', { name: 'ชิ้นคำ ' + tile, exact: true })
      .and(page.locator('.letter-tile:not([disabled])')).first().click();
  }
  await page.locator('#submit-word').click();
  await page.waitForFunction(() => WordcraftGame.diagnostics().phase === 'success');
  await page.waitForFunction(() => !WordcraftGame.diagnostics().adventure.cinematic);
  await page.locator('#success-next').waitFor({ state: 'visible' });
}
async function noOverflow(selector, label) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: page overflow`);
  assert.ok(await page.locator(selector).evaluate(el => el.scrollWidth <= el.clientWidth + 1), `${label}: ${selector} overflow`);
}

try {
  browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  if (!mediaOnly) {
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, serviceWorkers: 'block' });
  await context.addInitScript(installFixture, { mocked: true });
  page = await context.newPage();
  page.on('pageerror', error => { const detail = error.stack || error.message; if (!report.runtimeErrors.includes(detail)) report.runtimeErrors.push(detail); });
  await page.goto(base + '/wordcraft/index.html');
  await page.waitForFunction(() => !!window.WordcraftGame, {}, { timeout: 45000 });
  await page.locator('#start-btn').click();
  const content = await page.evaluate(() => ({ words: WORDCRAFT_CONTENT.words, sentences: WORDCRAFT_CONTENT.sentences }));
  report.content = { words: content.words.length, sentences: content.sentences.length, total: content.words.length + content.sentences.length };
  assert.ok(report.content.total >= 1000, 'Daily curriculum must contain at least 1,000 words and sentences combined');
  assert.ok(content.words.some(w => w.id === 'th-001') && content.words.some(w => w.id === 'en-120'), 'Legacy saved IDs retained');
  passed('1,000+ items loaded with legacy IDs retained');

  const englishWord = content.words.find(w => w.lang === 'en' && w.word === 'brush');
  const helpedWord = content.words.filter(w => w.skill === 'th-ho-nam').sort((a, b) => b.tiles.length - a.tiles.length)[0];
  assert.ok(englishWord && helpedWord, 'New everyday English and ห นำ examples exist');
  await openBook(); await page.locator('[data-book-lang="en"]').click();
  await page.locator('#book-search').fill('brush');
  assert.equal(await page.locator(`[data-practice="${englishWord.id}"]`).count(), 1, 'Search reaches the new English word');
  assert.ok((await visibleWords()).every(w => w.lang === 'en'), 'Language filter stays active during search');
  await page.locator('[data-book-topic]').selectOption(englishWord.topic);
  assert.deepEqual((await visibleWords()).map(w => w.id), [englishWord.id], 'Search plus topic leaves exactly brush');
  await page.locator('#practice-group').click();
  assert.equal(await page.evaluate(() => WordcraftGame.diagnostics().wordId), englishWord.id,
    'Practice from this list must honor the current search and topic, not select from the broader language group');
  await page.locator('#challenge-close').click();
  await page.locator('#book-btn').click();
  passed('Filtered-list practice honors the brush search and everyday topic');
  await page.locator('#book-search').fill('qa-unmatched-word-94871');
  assert.equal(await page.locator('[data-practice]').count(), 0);
  assert.equal(await page.locator('#practice-group').isDisabled(), true);
  await page.locator('#book-search').fill('');
  await page.locator('[data-book-skill="th-clusters"]').click();
  await page.locator('[data-book-topic]').selectOption('food');
  const foodClusters = await visibleWords();
  assert.ok(foodClusters.length > 0 && foodClusters.every(w => w.topic === 'food' && /^th-cluster-[rlw]$/.test(w.skill)));
  await page.screenshot({ path: resolve(output, 'catalog-search-and-clusters.png') });
  passed('New-word search, no-result state, language, cluster and everyday topic filters');

  const focusChecks = {
    'th-clusters': w => w.lang === 'th' && ['th-cluster-r', 'th-cluster-l', 'th-cluster-w'].includes(w.skill),
    'th-ho-nam': w => w.lang === 'th' && w.skill === 'th-ho-nam',
    daily: w => w.tags?.includes('daily')
  };
  for (const [focus, matches] of Object.entries(focusChecks)) {
    await openBook(); await page.locator(`[data-book-skill="${focus}"]`).click();
    const rows = await visibleWords(); assert.ok(rows.length > 0 && rows.every(matches), focus + ' catalogue membership');
    await page.locator('#practice-group').click();
    const state = await page.evaluate(() => ({ save: WordcraftGame.snapshot(), active: WordcraftGame.diagnostics() }));
    assert.equal(state.save.settings.focus, focus); assert.ok(matches(content.words.find(w => w.id === state.active.wordId)), focus + ' active challenge');
    await page.locator('#challenge-close').click();
  }
  passed('Selected คำควบกล้ำ, ห นำ and daily groups drive the actual challenge');

  await page.evaluate(() => { window.__qaSpeechMode = 'pending'; });
  await practiceWord(helpedWord);
  assert.equal(await page.locator('#challenge .example-word').count(), 0, 'Independent prompt starts without an answer model');
  await page.getByRole('button', { name: helpedWord.word, exact: true }).and(page.locator('.word-choice')).click();
  assert.equal(await page.evaluate(() => WordcraftGame.diagnostics().phase), 'listen', 'Choice cannot bypass unfinished speech');
  await page.locator('#audio-help-btn').click();
  assert.equal(await page.locator('#challenge .example-word').textContent(), helpedWord.word);
  await page.getByRole('button', { name: helpedWord.word, exact: true }).and(page.locator('.word-choice')).click();
  await page.locator('#audio-help-btn').click();
  assert.ok((await page.locator('#challenge .help-model').textContent()).includes(helpedWord.word));
  for (const [width, height] of [[1024, 768], [768, 1024], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await noOverflow('.challenge-card', `Word help ${width}x${height}`);
    await noOverflow('#challenge .tile-bank', `Word tiles ${width}x${height}`);
    await page.screenshot({ path: resolve(output, `word-help-${width}x${height}.png`) });
  }
  await finishWord(helpedWord);
  const helped = await page.evaluate(id => WordcraftGame.snapshot().words[id], helpedWord.id);
  assert.equal(helped.listenErrors, 0); assert.equal(helped.spellErrors, 0);
  assert.equal(helped.independent, 0); assert.equal(helped.fullIndependent, 0); assert.equal(helped.assisted, 1);
  assert.equal(await page.locator('#audio-help-btn').isDisabled(), true);
  await page.locator('#success-next').click();
  passed('Unclear-audio help works in listening and spelling without errors or independent credit, including tablet layouts');

  await page.evaluate(() => { window.__qaSpeechMode = 'failure'; });
  await practiceWord(englishWord);
  await page.waitForFunction(() => document.querySelector('#challenge').dataset.audio === 'fallback');
  assert.equal(await page.locator('#challenge .example-word').textContent(), englishWord.word);
  assert.equal(await page.evaluate(() => WordcraftGame.diagnostics().voices.device.en), true, 'A listed voice exists even though playback failed');
  await page.getByRole('button', { name: englishWord.word, exact: true }).and(page.locator('.word-choice')).click();
  await finishWord(englishWord);
  const failedAudioWord = await page.evaluate(id => WordcraftGame.snapshot().words[id], englishWord.id);
  assert.equal(failedAudioWord.listenErrors, 0); assert.equal(failedAudioWord.spellErrors, 0);
  assert.equal(failedAudioWord.independent, 0); assert.equal(failedAudioWord.assisted, 1);
  await page.locator('#success-next').click();
  passed('Actual speech error reveals the word and permits assisted completion without guessing');

  const sentence = content.sentences.filter(s => s.lang === 'en').sort((a, b) => b.parts.length - a.parts.length || b.text.length - a.text.length)[0];
  await openBook('sentences'); await page.locator('#book-search').fill(sentence.text);
  await page.locator(`[data-sentence="${sentence.id}"]`).click();
  await page.waitForFunction(text => document.querySelector('#sentence-model')?.textContent === text, sentence.text);
  assert.ok((await page.locator('#sentence-feedback').textContent()).includes('ไม่ต้องเดา'));
  assert.equal(await page.evaluate(() => WordcraftGame.diagnostics().sentence.assisted), true);
  const normalSpeech = await page.evaluate(() => ({ count: window.__qaSpeechCalls.length, last: window.__qaSpeechCalls.at(-1) }));
  await page.locator('#sentence-slow').click();
  await page.waitForFunction(count => window.__qaSpeechCalls.length > count, normalSpeech.count);
  const slowSpeech = await page.evaluate(() => window.__qaSpeechCalls.at(-1));
  assert.equal(slowSpeech.text, sentence.text);
  assert.ok(slowSpeech.rate < normalSpeech.last.rate, 'Slow button must start a new utterance slower than normal replay');
  await page.locator('#sentence-hint').click();
  for (const [width, height] of [[768, 1024], [1024, 768], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await noOverflow('.menu-card', `Long sentence ${width}x${height}`);
    await noOverflow('.sentence-slots', `Sentence slots ${width}x${height}`);
    await noOverflow('.sentence-tiles', `Sentence tiles ${width}x${height}`);
    await page.screenshot({ path: resolve(output, `sentence-${width}x${height}.png`) });
  }
  await page.evaluate(() => { window.__qaSpeechMode = 'success'; });
  await page.locator('#sentence-listen').click();
  await page.waitForFunction(() => !document.querySelector('#sentence-feedback').textContent.includes('ยังเล่นไม่ได้'));
  assert.equal(await page.locator('#sentence-model').textContent(), sentence.text, 'Recovered audio retains the model already shown');
  assert.equal(await page.evaluate(() => WordcraftGame.diagnostics().sentence.assisted), true, 'Recovered audio cannot erase assistance');
  const sentencesBefore = await page.evaluate(() => WordcraftGame.snapshot().sentences);
  for (const part of sentence.parts) await page.getByRole('button', { name: part, exact: true })
    .and(page.locator('[data-sent-tile]:not([disabled])')).first().click();
  assert.ok(!(await page.locator('#sentence-feedback').textContent()).includes('ยังเล่นไม่ได้'), 'Tile rerender must not restore a stale audio failure message');
  assert.equal(await page.locator('#sentence-model').textContent(), sentence.text);
  await page.locator('#sentence-check').click();
  assert.equal(await page.evaluate(() => WordcraftGame.snapshot().sentences), sentencesBefore + 1);
  assert.equal(await page.evaluate(() => WordcraftGame.diagnostics().sentence.assisted), true);
  assert.equal(await page.evaluate(() => WordcraftGame.diagnostics().sentence.done), true);
  await page.waitForFunction(() => !WordcraftGame.diagnostics().adventure.cinematic);
  passed('Sentence failure/recovery preserves assistance, clears stale failure feedback, and supports slower replay and long sentence assembly');

  await page.locator('#panel-close').click(); await page.setViewportSize({ width: 1024, height: 768 });
  await page.evaluate(() => { window.__qaSpeechMode = 'success'; });
  await page.locator('#settings-btn').click();
  await page.locator('[data-setting="speechSource"]').selectOption('device');
  await page.locator('[data-setting="voiceTh"]').selectOption('qa-th-b');
  await page.locator('[data-setting="voiceEn"]').selectOption('qa-en-b');
  await page.locator('[data-setting="focus"]').selectOption('th-ho-nam');
  assert.equal(await page.locator('[data-setting="voiceTh"] option[value="qa-fr"]').count(), 0);
  await page.locator('#test-th').click();
  await page.waitForFunction(() => document.querySelector('#voice-diagnostic').textContent.includes('qa-th-b'));
  assert.equal(await page.evaluate(() => window.__qaSpeechCalls.at(-1).voice), 'qa-th-b');
  await page.locator('#test-en').click();
  await page.waitForFunction(() => document.querySelector('#voice-diagnostic').textContent.includes('qa-en-b'));
  await page.screenshot({ path: resolve(output, 'voice-settings.png') });
  await page.reload(); await page.waitForFunction(() => !!window.WordcraftGame); await page.locator('#start-btn').click();
  const settings = await page.evaluate(() => WordcraftGame.snapshot().settings);
  assert.equal(settings.speechSource, 'device'); assert.equal(settings.voiceTh, 'qa-th-b');
  assert.equal(settings.voiceEn, 'qa-en-b'); assert.equal(settings.focus, 'th-ho-nam');
  await page.locator('#settings-btn').click();
  assert.equal(await page.locator('[data-setting="voiceTh"]').inputValue(), 'qa-th-b');
  assert.equal(await page.locator('[data-setting="voiceEn"]').inputValue(), 'qa-en-b');
  assert.deepEqual(report.runtimeErrors, []);
  passed('Exact-language voice previews, diagnostics and source/voice/focus persistence');
  await context.close();
  }

  const real = await browser.newContext({ viewport: { width: 1024, height: 768 }, serviceWorkers: 'block' });
  await real.addInitScript(installFixture, { mocked: false });
  page = await real.newPage();
  page.on('pageerror', error => { const detail = error.stack || error.message; if (!report.runtimeErrors.includes(detail)) report.runtimeErrors.push(detail); });
  await page.goto(base + '/wordcraft/index.html'); await page.waitForFunction(() => !!window.WordcraftGame);
  await page.locator('#start-btn').click(); await page.locator('#settings-btn').click();
  const pack = await page.evaluate(() => {
    const qualified = window.WORDCRAFT_SPEECH_META?.schemaVersion === 2 && window.WORDCRAFT_SPEECH_META?.engine === 'edge-tts';
    const items = [...WORDCRAFT_CONTENT.words.map(w => ({ text: w.say || w.word, lang: w.lang })), ...WORDCRAFT_CONTENT.sentences];
    const missing = qualified ? items.filter(item => !window.WORDCRAFT_SPEECH?.[item.lang + '|' + item.text]).map(item => item.lang + '|' + item.text) : [];
    const picks = [WORDCRAFT_CONTENT.words.find(w => w.lang === 'en' && w.word === 'cat'),
      WORDCRAFT_CONTENT.words.find(w => w.skill === 'th-cluster-r'),
      WORDCRAFT_CONTENT.words.find(w => w.skill === 'th-cluster-w'),
      WORDCRAFT_CONTENT.words.find(w => w.skill === 'th-ho-nam'),
      WORDCRAFT_CONTENT.sentences.find(s => s.lang === 'en'), WORDCRAFT_CONTENT.sentences.find(s => s.lang === 'th')];
    return { qualified, missing, picks: picks.filter(Boolean).map(item => ({ text: item.say || item.word || item.text,
      lang: item.lang, path: window.WORDCRAFT_SPEECH?.[item.lang + '|' + (item.say || item.word || item.text)] })) };
  });
  if (pack.qualified) {
    assert.deepEqual(pack.missing, [], 'Natural pack covers every challenge word and sentence');
    // The game and its real engine are exercised by the upgrade gate. Keep
    // this six-file media check independent of SwiftShader compilation: a
    // first game frame can block JS long enough to reorder ended/timer tasks.
    await page.goto(base + '/wordcraft/__qa_media.html');
    await page.locator('#enable-audio-check').click();
    for (const clip of pack.picks) {
      assert.match(clip.path, /^speech-natural\/(th|en)\/[a-f0-9]{24}\.mp3$/);
      console.log('Wordcraft media: checking', clip.lang, clip.text, clip.path);
      const decoded = await page.evaluate(async clip => {
        const response = await fetch(clip.path); if (!response.ok) throw Error(`Audio HTTP ${response.status}: ${clip.path}`);
        const bytes = await response.arrayBuffer(); const ctx = new AudioContext();
        let duration, peak = 0, rms = 0;
        try {
          const decoded = await ctx.decodeAudioData(bytes.slice(0)); duration = decoded.duration;
          const samples = decoded.getChannelData(0);
          for (const sample of samples) { if (!Number.isFinite(sample)) throw Error('Non-finite decoded audio'); peak = Math.max(peak, Math.abs(sample)); rms += sample * sample; }
          rms = Math.sqrt(rms / samples.length);
        } finally { await ctx.close(); }
        const media = new Audio(clip.path); media.preload = 'auto';
        const trace = [], started = performance.now();
        const state = () => ({ currentTime: media.currentTime, duration: media.duration,
          paused: media.paused, ended: media.ended, seeking: media.seeking,
          readyState: media.readyState, networkState: media.networkState,
          error: media.error && { code: media.error.code, message: media.error.message },
          visibility: document.visibilityState, hidden: document.hidden,
          activated: navigator.userActivation?.hasBeenActive, src: media.currentSrc });
        const note = event => trace.push({ event, elapsed: Math.round(performance.now() - started), ...state() });
        for (const name of ['loadstart', 'loadedmetadata', 'loadeddata', 'canplay', 'canplaythrough',
          'play', 'playing', 'pause', 'waiting', 'stalled', 'suspend', 'seeking', 'seeked', 'timeupdate', 'ended', 'error', 'abort', 'emptied']) {
          media.addEventListener(name, () => note(name));
        }
        const events = [], playback = {};
        let phase = 'starting', initialResolved = false, resumeTimer, clockTimer, settled = false;
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => done(Error('Audio playback timed out')), Math.max(8000, duration * 2500 + 3000));
          function done(error) {
            if (settled) return; settled = true; clearTimeout(timer); clearTimeout(resumeTimer); clearInterval(clockTimer);
            if (error) {
              window.__qaMediaFailure = { ...clip, decoded: { duration, peak, rms, bytes: bytes.byteLength }, events, playback, phase, state: state(), trace };
              error = Error(error.message + ': ' + JSON.stringify(window.__qaMediaFailure));
            }
            media.onplaying = media.onended = media.onerror = null;
            media.pause(); media.removeAttribute('src'); media.load(); error ? reject(error) : resolve();
          }
          media.onerror = () => done(Error('Audio decode/playback error'));
          media.onplaying = () => { events.push('playing'); };
          // Pause only after the real playback clock has advanced, then resume
          // the same position. No arbitrary seek-at-start race or event-count
          // assumption can stand in for actual progress and completion.
          clockTimer = setInterval(() => {
            if (phase === 'starting' && initialResolved && media.currentTime >= .1 && !media.ended) {
              playback.pauseAt = media.currentTime;
              media.pause();
              if (!media.paused) { done(Error('Pause failed')); return; }
              phase = 'paused'; events.push('paused'); note('pause-after-progress');
              resumeTimer = setTimeout(() => {
                playback.pausedTime = media.currentTime;
                if (!media.paused || Math.abs(playback.pausedTime - playback.pauseAt) > .03) { done(Error('Playback clock advanced while paused')); return; }
                phase = 'resuming'; note('resume-call');
                media.play().then(() => { phase = 'resumed'; note('resume-resolved'); }).catch(done);
              }, 60);
            } else if (phase === 'resumed' && media.currentTime >= playback.pauseAt + .08) {
              playback.resumedAt = media.currentTime;
              phase = 'advancing'; note('resumed-progress');
            }
          }, 20);
          media.onended = () => {
            if (phase !== 'advancing') { done(Error('Audio ended without proven pause and resumed progress')); return; }
            playback.endedAt = media.currentTime; playback.duration = media.duration;
            if (!media.ended || Math.abs(media.currentTime - media.duration) > .05) { done(Error('Audio ended before its duration')); return; }
            events.push('ended'); done();
          };
          note('initial-play-call'); media.play().then(() => { initialResolved = true; note('initial-play-resolved'); }).catch(done);
        });
        return { ...clip, bytes: bytes.byteLength, durationSeconds: duration, peak, rms, events, playback, trace };
      }, clip);
      assert.ok(decoded.durationSeconds > .2 && decoded.durationSeconds < 30 && decoded.peak > .01 && decoded.rms > .001, clip.text + ': non-empty finite audio');
      const pauseIndex = decoded.events.indexOf('paused');
      assert.equal(decoded.events[0], 'playing'); assert.ok(pauseIndex > 0);
      assert.ok(decoded.events.slice(pauseIndex + 1).includes('playing'));
      assert.equal(decoded.events.at(-1), 'ended');
      assert.ok(decoded.playback.pauseAt >= .1 && decoded.playback.resumedAt >= decoded.playback.pauseAt + .08);
      assert.ok(Math.abs(decoded.playback.endedAt - decoded.playback.duration) <= .05);
      report.decodedAudio.push(decoded);
      console.log('Wordcraft media: passed', clip.lang, clip.text, JSON.stringify(decoded.events));
    }
    passed('Six natural MP3s decode, pause, resume and finish with real browser audio; all challenge items have a clip');
  } else {
    report.audioSkipped = 'Natural pack not yet installed; no pronunciation or playback success claimed';
    assert.notEqual(process.env.REQUIRE_NATURAL_SPEECH, '1', report.audioSkipped);
    console.log('Wordcraft daily: SKIP natural media validation — pack not yet installed');
  }
  assert.deepEqual(report.runtimeErrors, []); await real.close();
  report.passed = true;
} catch (error) {
  report.failure = error.stack || error.message;
  if (page && !page.isClosed()) report.mediaFailure = await page.evaluate(() => window.__qaMediaFailure || null).catch(() => null);
  if (page && !page.isClosed()) await page.screenshot({ path: resolve(output, 'failure.png') }).catch(() => {});
  throw error;
} finally {
  await writeFile(resolve(output, 'report.json'), JSON.stringify(report, null, 2));
  if (browser) await browser.close();
  server.closeAllConnections(); await new Promise(r => server.close(r));
}
