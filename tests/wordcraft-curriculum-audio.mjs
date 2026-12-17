import assert from 'node:assert/strict';
import { readFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

// Release gate: real HTMLAudio, the shipped WordcraftAudio, and browser PCM
// decoding. No speech/media mocks, autoplay bypass, world renderer, or optional
// incomplete-pack skip. Playback/PCM evidence does not review pronunciation.
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'qa/wordcraft-curriculum-audio');
const started = Date.now();
const report = { passed: false, checks: [], coverage: {}, samples: [], runtimeErrors: [],
  consoleErrors: [], requestFailures: [], pronunciationReviewed: false,
  evidence: 'Exact local manifest coverage for all curriculum speech; six real class playback/decoder/mix checks. No human pronunciation review.' };
await mkdir(output, { recursive: true });
let browser, page, server;
const passed = name => { report.checks.push(name); console.log('Wordcraft curriculum audio:', name); };
const clean = text => text.trim().normalize('NFC');
const localThaiPath = /^speech-natural\/th\/[a-f0-9]{24}\.mp3$/;
const thaiNeuralVoice = /^th-[a-z]{2}-[a-z][a-z0-9]*Neural$/i;
async function within(promise, milliseconds, fallback) {
  let timer;
  try {
    return await Promise.race([promise, new Promise(resolveWait => {
      timer = setTimeout(() => resolveWait(fallback), milliseconds);
    })]);
  } finally { clearTimeout(timer); }
}

async function coverageAndSamples() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  for (const file of ['combat-content.js', 'speech-manifest.js']) {
    vm.runInContext(await readFile(resolve(root, 'wordcraft', file), 'utf8'), sandbox, { filename: file });
  }
  const content = sandbox.window.WordcraftCombatContent;
  const manifest = sandbox.window.WORDCRAFT_SPEECH;
  const meta = sandbox.window.WORDCRAFT_SPEECH_META;
  assert.equal(content?.questions?.length, 104, 'Exactly 104 curriculum questions are required');
  assert.equal(content.lessons.length, 52, 'Exactly 52 lesson sources are required');
  assert.equal(new Set(content.questions.map(q => q.id)).size, 104, 'Question IDs are unique');
  assert.equal(content.questions.filter(q => q.tier === 3).length, 52);
  assert.equal(content.questions.filter(q => q.tier === 4).length, 52);
  assert.equal(meta?.schemaVersion, 2, 'A complete schema-2 natural speech pack is mandatory');
  assert.equal(meta.engine, 'edge-tts', 'Legacy MMS recordings cannot satisfy this gate');
  assert.match(meta.voices?.th || '', thaiNeuralVoice, 'Thai default voice is a Thai Neural voice');
  assert.ok(manifest && typeof manifest === 'object' && !Array.isArray(manifest));
  const assignments = Object.hasOwn(meta, 'voiceAssignments') ? meta.voiceAssignments : {};
  assert.ok(assignments && typeof assignments === 'object' && !Array.isArray(assignments),
    'Explicit per-path voice assignments must be an object');

  const required = new Map();
  const questions = [];
  for (const question of content.questions) {
    assert.equal(question.lang, 'th', question.id + ': exact Thai speech language');
    assert.ok(Array.isArray(question.choices) && question.choices.length === 3, question.id + ': all three choices');
    assert.ok(Array.isArray(question.readingChunks) && question.readingChunks.length > 0, question.id + ': reading chunks');
    const fields = [['prompt', question.prompt], ...question.choices.map((text, i) => [`choices[${i}]`, text]),
      ['hint', question.hint], ['explanation', question.explanation],
      ...question.readingChunks.map((text, i) => [`readingChunks[${i}]`, text])];
    for (const [field, text] of fields) {
      assert.equal(typeof text, 'string', `${question.id}.${field}: authored speech text`);
      assert.ok(clean(text), `${question.id}.${field}: nonempty speech text`);
      // Match speak() and the corpus exporter exactly. Leading spaces between
      // displayed reading chunks are not spoken keys; words/digits stay intact.
      const key = 'th|' + clean(text);
      if (!required.has(key)) required.set(key, { key, lang: 'th', text: clean(text), origins: [] });
      required.get(key).origins.push({ questionId: question.id, tier: question.tier, field });
    }
    questions.push({ id: question.id, tier: question.tier, requests: fields.length,
      choices: question.choices.length, readingChunks: question.readingChunks.length });
  }
  const missing = [], invalid = [];
  for (const entry of required.values()) {
    if (!Object.hasOwn(manifest, entry.key)) { missing.push(entry); continue; }
    const path = manifest[entry.key];
    if (typeof path !== 'string' || !localThaiPath.test(path)) {
      invalid.push({ ...entry, path, reason: 'Not a local exact-language natural Thai MP3 path' }); continue;
    }
    const voice = Object.hasOwn(assignments, path) ? assignments[path] : meta.voices.th;
    if (typeof voice !== 'string' || !thaiNeuralVoice.test(voice)) {
      invalid.push({ ...entry, path, voice, reason: 'Wrong-language or malformed actual voice assignment' }); continue;
    }
    entry.path = path; entry.voice = voice;
  }
  report.coverage = { questionCount: questions.length, lessonCount: content.lessons.length,
    requestCount: questions.reduce((sum, q) => sum + q.requests, 0), uniqueKeys: required.size,
    manifestEntries: Object.keys(manifest).length, questions, missing, invalid,
    metadata: { schemaVersion: meta.schemaVersion, engine: meta.engine, voices: meta.voices,
      voicesUsed: meta.voicesUsed || null, assignmentCount: Object.keys(assignments).length } };
  assert.equal(missing.length, 0,
    `Curriculum pack incomplete: ${missing.length}/${required.size} exact Thai keys missing. ` +
    'The old 1778-clip daily pack cannot pass. Examples: ' + missing.slice(0, 8).map(x => x.key).join(' | '));
  assert.equal(invalid.length, 0, 'Invalid curriculum recordings: ' + JSON.stringify(invalid.slice(0, 8)));

  const files = [...new Set([...required.values()].map(entry => entry.path))];
  const absent = []; let bytes = 0;
  for (let offset = 0; offset < files.length; offset += 32) {
    await Promise.all(files.slice(offset, offset + 32).map(async path => {
      try {
        const info = await stat(resolve(root, 'wordcraft', path));
        if (!info.isFile() || info.size < 256) absent.push({ path, reason: 'Missing or empty MP3' });
        else bytes += info.size;
      } catch (error) { absent.push({ path, reason: error.code || error.message }); }
    }));
  }
  Object.assign(report.coverage, { localFiles: files.length, localBytes: bytes, absent });
  assert.equal(absent.length, 0, 'Every required local MP3 exists: ' + JSON.stringify(absent.slice(0, 8)));
  passed(`All 104 questions / 52 lessons have ${required.size} exact-language local speech keys across every spoken field`);

  const question = id => { const value = content.questions.find(q => q.id === id); assert.ok(value, id); return value; };
  const time = question('combat-HB-01-t4');
  const sample = (role, q, field, text, slow = false) => {
    const entry = required.get('th|' + clean(text));
    assert.ok(entry?.path, role + ': representative is covered');
    return { role, questionId: q.id, tier: q.tier, field, lang: 'th', text: clean(text),
      path: entry.path, voice: entry.voice, slow };
  };
  const ai = question('combat-AI-05-t3');
  const hint = question('combat-HB-02-t3');
  const environment = question('combat-ENV-01-t3');
  const numericIndex = time.choices.findIndex(text => text === '6 ชั่วโมง');
  assert.ok(numericIndex >= 0, 'Include the numeric-hours choice that previously failed generation');
  const clockIndex = time.readingChunks.findIndex(text => text.includes('06:30'));
  assert.ok(clockIndex >= 0, 'Include an actual clock reading chunk');
  return { required: [...required.values()], samples: [
    sample('tier3-prompt-with-acronym', ai, 'prompt', ai.prompt),
    sample('tier4-prompt-with-overnight-time', time, 'prompt', time.prompt),
    sample('numeric-time-choice', time, `choices[${numericIndex}]`, time.choices[numericIndex]),
    sample('hint', hint, 'hint', hint.hint),
    sample('reading-chunk-slow', time, `readingChunks[${clockIndex}]`, time.readingChunks[clockIndex], true),
    sample('explanation', environment, 'explanation', environment.explanation)
  ] };
}

async function startServer() {
  const mime = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript;charset=utf-8', '.mp3': 'audio/mpeg' };
  server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/wordcraft/__qa_curriculum_audio.html') {
        res.writeHead(200, { 'Content-Type': mime['.html'], 'Cache-Control': 'no-store' });
        res.end('<!doctype html><html lang="th"><meta charset="utf-8"><title>Wordcraft curriculum audio gate</title>' +
          '<link rel="icon" href="data:,"><button id="enable-audio">Enable real audio</button>' +
          '<button id="prepare-sfx">Play real SFX tail</button><button id="play-sample">Play curriculum sample</button>' +
          '<output id="status">Waiting for gesture</output>' +
          '<script src="combat-content.js"></script><script src="sound-catalog.js"></script>' +
          '<script src="speech-manifest.js"></script><script src="audio.js"></script></html>');
        return;
      }
      const path = resolve(root, '.' + decodeURIComponent(url.pathname));
      if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) throw Error('Invalid path');
      const body = await readFile(path);
      res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      if (extname(path) === '.mp3') {
        res.setHeader('Accept-Ranges', 'bytes');
        const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
        if (range) {
          const start = Number(range[1]);
          const end = Math.min(body.length - 1, range[2] ? Number(range[2]) : body.length - 1);
          if (!Number.isSafeInteger(start) || start > end || start >= body.length) {
            res.writeHead(416, { 'Content-Range': `bytes */${body.length}` }); res.end(); return;
          }
          res.writeHead(206, { 'Content-Range': `bytes ${start}-${end}/${body.length}`, 'Content-Length': end - start + 1 });
          res.end(body.subarray(start, end + 1)); return;
        }
      }
      res.setHeader('Content-Length', body.length); res.end(body);
    } catch { res.statusCode = 404; res.end('Not found'); }
  });
  await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen));
  return `http://127.0.0.1:${server.address().port}`;
}

function installObservation() {
  const qa = window.__curriculumQA = { ready: false, current: null, pending: null, speechEnds: [], statuses: [] };
  const audio = qa.audio = new WordcraftAudio({ onStatus: message => qa.statuses.push(message),
    onSpeechEnd: completed => qa.speechEnds.push({ completed, at: performance.now() }) });
  audio.setMuted(false); audio.setVolume(.5); audio.setMusic(false); audio.setStudyMode(false); audio.setSpeechSource('auto');
  let analyser, sfxAnalyser, waveform, sfxWaveform;
  const peakOf = (node, samples) => {
    if (!node) return 0;
    node.getFloatTimeDomainData(samples);
    let peak = 0;
    for (const value of samples) { if (!Number.isFinite(value)) return null; peak = Math.max(peak, Math.abs(value)); }
    return peak;
  };
  qa.synthPeak = () => peakOf(analyser, waveform);
  qa.sfxPeak = () => peakOf(sfxAnalyser, sfxWaveform);
  qa.mixState = () => ({ speaking: audio._speaking, muted: audio.muted, studyMode: audio.studyMode,
    visibility: document.visibilityState, contextState: audio.ctx?.state,
    sfxGain: audio._sfxBus?.gain.value, musicGain: audio._musicBus?.gain.value,
    masterGain: audio._master?.gain.value,
    activeSfx: [...audio._activeVoices].filter(voice => voice.bus === 'sfx').length,
    ...audio.getSoundStatus() });
  const mediaState = media => ({ currentTime: media.currentTime,
    duration: Number.isFinite(media.duration) ? media.duration : null,
    paused: media.paused, ended: media.ended, seeking: media.seeking,
    playbackRate: media.playbackRate, preservesPitch: media.preservesPitch,
    muted: media.muted, volume: media.volume, readyState: media.readyState,
    networkState: media.networkState, src: media.currentSrc || media.src,
    error: media.error && { code: media.error.code, message: media.error.message } });
  qa.liveState = () => ({ diagnostics: audio.getSpeechDiagnostics(), mix: qa.mixState(),
    media: audio._recordedAudio && mediaState(audio._recordedAudio), current: qa.current, statuses: qa.statuses });
  document.getElementById('enable-audio').addEventListener('click', async () => {
    try {
      qa.unlocked = await audio.unlock();
      if (audio._recordingPrimePromise) await audio._recordingPrimePromise;
      // Passive parallel analyser: production nodes still feed their original
      // destination. A zero-gain tap keeps analysis pulled without extra output.
      analyser = audio.ctx.createAnalyser(); analyser.fftSize = 256;
      waveform = new Float32Array(analyser.fftSize);
      const silentTap = audio.ctx.createGain(); silentTap.gain.value = 0;
      audio._master.connect(analyser); analyser.connect(silentTap); silentTap.connect(audio.ctx.destination);
      sfxAnalyser = audio.ctx.createAnalyser(); sfxAnalyser.fftSize = 256;
      sfxWaveform = new Float32Array(sfxAnalyser.fftSize);
      const silentSfxTap = audio.ctx.createGain(); silentSfxTap.gain.value = 0;
      audio._sfxBus.connect(sfxAnalyser); sfxAnalyser.connect(silentSfxTap); silentSfxTap.connect(audio.ctx.destination);
      audio.selectMusic('meadow-window'); audio.setMusic(true);
      qa.activation = { unlocked: qa.unlocked, contextState: audio.ctx.state,
        hasBeenActive: navigator.userActivation?.hasBeenActive, visible: !document.hidden };
      qa.ready = true; document.getElementById('status').textContent = 'Real audio enabled';
    } catch (error) { qa.activationError = error.stack || error.message; }
  });
  document.getElementById('prepare-sfx').addEventListener('click', () => {
    qa.preparedSfx = { accepted: audio.sfx('moon-warp'), contextTime: audio.ctx.currentTime };
  });
  document.getElementById('play-sample').addEventListener('click', () => {
    const clip = qa.pending;
    if (!clip || qa.current && !qa.current.done) throw Error('Invalid concurrent sample');
    const media = audio._recordedAudio;
    const at = performance.now();
    const result = qa.current = { ...clip, done: false, trace: [], speechEndCountBefore: qa.speechEnds.length,
      played: false, ended: null, maxTime: 0, duration: null, playing: null,
      mix: { observations: 0, maxSynthPeakDuringSpeech: 0, violations: [] } };
    const note = event => {
      const state = mediaState(media);
      result.maxTime = Math.max(result.maxTime, state.currentTime);
      if (state.duration !== null) result.duration = state.duration;
      if (event === 'playing') { result.played = true; result.playing = state; }
      if (event === 'ended') result.ended = state;
      if (result.trace.length < 90 || event === 'ended' || event === 'error') {
        result.trace.push({ event, elapsedMs: Math.round(performance.now() - at), ...state });
      }
    };
    const names = ['loadstart', 'loadedmetadata', 'loadeddata', 'play', 'playing', 'timeupdate',
      'waiting', 'stalled', 'ended', 'error', 'pause', 'abort', 'emptied'];
    const handlers = names.map(name => [name, () => note(name)]);
    // Capture the real ended state before the class releases/reuses its element.
    for (const [name, handler] of handlers) media.addEventListener(name, handler, true);
    result.mix.sfxBeforeAccepted = qa.preparedSfx?.accepted;
    result.mix.sfxAgeSeconds = audio.ctx.currentTime - qa.preparedSfx.contextTime;
    result.mix.before = qa.mixState();
    const completion = audio.speak(clip.text, clip.lang, clip.slow);
    result.mix.immediate = qa.mixState();
    result.mix.sfxDuringAccepted = audio.sfx('tap');
    const observe = () => {
      result.maxTime = Math.max(result.maxTime, media.currentTime);
      // Queued/load time is not evidence of speech isolation. Observe only
      // while the real element's playback clock is running, even if a future
      // regression incorrectly clears the engine's speaking flag early.
      if (!result.played || media.paused || media.ended || media.currentTime <= 0) return;
      const mix = qa.mixState();
      if (!mix.speaking || mix.activeVoices !== 0 || mix.music.playing ||
          mix.music.pausedReason !== 'speech') result.mix.violations.push(mix);
      // Let the finite analyser window drain. With every source disconnected,
      // Chromium may retain an AudioParam.value from its last processed block;
      // that getter is diagnostic, while actual PCM/source state gates silence.
      if (performance.now() - at >= 100) {
        const gains = { elapsedMs: Math.round(performance.now() - at),
          sfxGain: mix.sfxGain, musicGain: mix.musicGain, activeVoices: mix.activeVoices };
        if (!result.mix.firstGainObservation) result.mix.firstGainObservation = gains;
        result.mix.lastGainObservation = gains;
        const peak = qa.synthPeak(); result.mix.observations += 1;
        if (peak === null) result.mix.violations.push({ reason: 'Non-finite synth PCM' });
        else result.mix.maxSynthPeakDuringSpeech = Math.max(result.mix.maxSynthPeakDuringSpeech, peak);
      }
    };
    const interval = setInterval(observe, 30);
    observe();
    completion.then(completed => {
      clearInterval(interval);
      for (const [name, handler] of handlers) media.removeEventListener(name, handler, true);
      result.completed = completed; result.diagnostics = audio.getSpeechDiagnostics();
      result.elapsedMs = Math.round(performance.now() - at);
      result.speechEndCountAfter = qa.speechEnds.length;
      result.done = true; document.getElementById('status').textContent = completed ? 'Playback completed' : 'Playback failed';
    }, error => {
      clearInterval(interval);
      for (const [name, handler] of handlers) media.removeEventListener(name, handler, true);
      result.error = error.stack || error.message; result.done = true;
    });
  });
}

async function runGate() {
  const { required, samples } = await coverageAndSamples();
  const base = await startServer();
  const { chromium } = await import('playwright');
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ serviceWorkers: 'block' });
  page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => report.runtimeErrors.push(error.stack || error.message));
  page.on('console', message => { if (message.type() === 'error') report.consoleErrors.push(message.text()); });
  page.on('requestfailed', request => report.requestFailures.push({ url: request.url(), error: request.failure()?.errorText }));
  await page.goto(base + '/wordcraft/__qa_curriculum_audio.html');
  await page.evaluate(installObservation);
  const rejected = await page.evaluate(entries => entries.filter(entry => {
    const audio = window.__curriculumQA.audio;
    return audio._recordingFor(entry.text, entry.lang) !== entry.path || audio._recordingVoices[entry.key] !== entry.voice;
  }), required);
  assert.deepEqual(rejected, [], 'The shipped WordcraftAudio accepts every exact curriculum path and actual voice assignment');
  passed('The production audio quality/language gates accept all required recordings and assigned voices');

  await page.locator('#enable-audio').click();
  await page.waitForFunction(() => __curriculumQA.ready || __curriculumQA.activationError);
  report.activation = await page.evaluate(() => __curriculumQA.activation || { error: __curriculumQA.activationError });
  assert.equal(report.activation.unlocked, true); assert.equal(report.activation.contextState, 'running');
  assert.equal(report.activation.hasBeenActive, true); assert.equal(report.activation.visible, true);

  for (const clip of samples) {
    assert.ok(Date.now() - started < 150000, 'Curriculum media gate must remain within its three-minute budget');
    report.activeSample = clip;
    console.log('Wordcraft curriculum audio: playing', clip.role, clip.text, clip.voice);
    const decoded = await page.evaluate(async clip => {
      const response = await fetch(clip.path);
      if (!response.ok) throw Error(`MP3 HTTP ${response.status}: ${clip.path}`);
      const bytes = await response.arrayBuffer();
      const decoded = await __curriculumQA.audio.ctx.decodeAudioData(bytes.slice(0));
      let peak = 0, sumSquares = 0, nonzero = 0, count = 0;
      for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
        for (const value of decoded.getChannelData(channel)) {
          if (!Number.isFinite(value)) throw Error('Non-finite native decoded PCM');
          peak = Math.max(peak, Math.abs(value)); sumSquares += value * value;
          if (Math.abs(value) > 1e-5) nonzero += 1;
          count += 1;
        }
      }
      return { bytes: bytes.byteLength, durationSeconds: decoded.duration, sampleRate: decoded.sampleRate,
        channels: decoded.numberOfChannels, samples: count, peak, rms: Math.sqrt(sumSquares / count), nonzeroFraction: nonzero / count };
    }, clip);
    assert.ok(decoded.durationSeconds > .25 && decoded.durationSeconds < 24, clip.role + ': finite representative duration');
    assert.ok(decoded.peak > .01 && decoded.rms > .001 && decoded.nonzeroFraction > .01, clip.role + ': finite non-silent native decoded PCM');
    const warmMusic = await page.waitForFunction(() => {
      const qa = __curriculumQA, mix = qa.mixState(), peak = qa.synthPeak();
      return mix.music.playing && mix.activeVoices > 0 && peak > 1e-5 ? { peak, mix } : false;
    }, null, { timeout: 6000 });
    const audibleMusicBefore = await warmMusic.jsonValue(); await warmMusic.dispose();
    await page.evaluate(clip => { __curriculumQA.pending = clip; }, clip);
    await page.locator('#prepare-sfx').click();
    const warmSfx = await page.waitForFunction(() => {
      const qa = __curriculumQA, mix = qa.mixState(), peak = qa.sfxPeak();
      const ageSeconds = qa.audio.ctx.currentTime - qa.preparedSfx.contextTime;
      return ageSeconds >= .12 && mix.activeSfx > 0 && peak > 1e-5 ? { peak, ageSeconds, mix } : false;
    }, null, { timeout: 3000 });
    const audibleSfxBefore = await warmSfx.jsonValue(); await warmSfx.dispose();
    await page.locator('#play-sample').click();
    await page.waitForFunction(() => __curriculumQA.current?.done, null,
      { timeout: Math.min(33000, Math.max(9000, decoded.durationSeconds / (clip.slow ? .9 : 1) * 1000 + 7000)) });
    const result = await page.evaluate(() => __curriculumQA.current);
    Object.assign(result, { decoded, audibleMusicBefore, audibleSfxBefore }); report.samples.push(result);
    assert.equal(result.error, undefined, clip.role + ': class did not reject unexpectedly');
    assert.equal(result.completed, true, clip.role + ': actual WordcraftAudio playback completed');
    assert.equal(result.diagnostics.source, 'recorded'); assert.equal(result.diagnostics.status, 'completed');
    assert.equal(result.diagnostics.completed, true); assert.equal(result.diagnostics.lang, clip.lang);
    assert.equal(result.diagnostics.recording, clip.path); assert.equal(result.diagnostics.voice, clip.voice);
    assert.equal(result.diagnostics.fallbackFrom, ''); assert.equal(result.diagnostics.fallbackReason, '');
    assert.equal(result.speechEndCountAfter - result.speechEndCountBefore, 1, 'Exactly one speech completion callback');
    assert.equal(result.played, true); assert.equal(result.ended?.ended, true, clip.role + ': native ended event/state observed');
    assert.ok(result.maxTime > .1, 'Real HTMLAudio playback clock advanced');
    assert.ok(Math.abs(result.ended.currentTime - result.ended.duration) <= .06, 'HTMLAudio reached its actual duration');
    assert.ok(Math.abs(result.ended.duration - decoded.durationSeconds) <= .15, 'Native media duration agrees with independently decoded PCM');
    assert.equal(result.playing.playbackRate, clip.slow ? .9 : 1);
    assert.equal(result.playing.preservesPitch, true); assert.equal(result.playing.muted, false);
    assert.ok(result.playing.volume > 0, 'Recording was not muted');
    assert.equal(result.mix.sfxBeforeAccepted, true, 'A real SFX tail existed before speech');
    assert.ok(result.mix.sfxAgeSeconds >= .12 && result.mix.before.activeSfx > 0, 'A rendered SFX tail was still active when speech started');
    assert.equal(result.mix.before.music.playing, true, 'Actual BGM was active before speech');
    assert.ok(result.mix.before.activeVoices > 0);
    assert.equal(result.mix.immediate.speaking, true); assert.equal(result.mix.immediate.muted, false);
    assert.equal(result.mix.immediate.studyMode, false); assert.equal(result.mix.immediate.visibility, 'visible');
    assert.equal(result.mix.immediate.activeVoices, 0); assert.equal(result.mix.immediate.music.pausedReason, 'speech');
    assert.equal(result.mix.sfxDuringAccepted, false, 'Speech blocks new SFX');
    assert.deepEqual(result.mix.violations, [], 'No synth voices or resumed BGM returned during actual speech playback');
    assert.ok(result.mix.observations >= 1, 'Actual synth output was sampled while the recording played');
    assert.ok(result.mix.maxSynthPeakDuringSpeech <= 1e-6, 'Real synth analyser output was silent during speech');
    await page.waitForFunction(() => __curriculumQA.audio.getMusicStatus().playing &&
      __curriculumQA.audio._musicBus.gain.value > .01, null, { timeout: 4000 });
    result.musicResumed = true;
    passed(`${clip.role}: native decoding and completed recorded playback, ${clip.voice}, speech-only mix${clip.slow ? ', 0.9× with pitch preservation' : ''}`);
  }
  assert.equal(report.samples.length, 6);
  assert.deepEqual(report.runtimeErrors, []); assert.deepEqual(report.consoleErrors, []);
  // Releasing a completed media request may cancel its final speculative range;
  // request diagnostics are retained, while playback and HTTP checks are strict.
  assert.ok(Date.now() - started < 170000, 'The full gate finished within its runtime budget');
  delete report.activeSample;
  report.passed = true;
}

let deadlineTimer;
try {
  await Promise.race([runGate(), new Promise((_, reject) => {
    deadlineTimer = setTimeout(() => reject(Error('Curriculum audio gate exceeded its 170-second runtime budget')), 170000);
  })]);
} catch (error) {
  report.failure = error.stack || error.message;
  if (page && !page.isClosed()) report.liveFailure = await within(
    page.evaluate(() => window.__curriculumQA?.liveState()).catch(() => null), 2000,
    { diagnosticTimeout: true });
  throw error;
} finally {
  clearTimeout(deadlineTimer);
  report.elapsedMs = Date.now() - started;
  if (page && !page.isClosed()) await within(page.evaluate(() => window.__curriculumQA?.audio.dispose()).catch(() => {}), 2000, null);
  await writeFile(resolve(output, 'report.json'), JSON.stringify(report, null, 2));
  if (browser) await browser.close();
  if (server) { server.closeAllConnections(); await new Promise(resolveClose => server.close(resolveClose)); }
}
