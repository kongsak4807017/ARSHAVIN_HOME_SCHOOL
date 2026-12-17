import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = file => readFileSync(new URL('../wordcraft/' + file, import.meta.url), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const content = { words: [], recipes: [], monsters: [], achievements: [] };
const rulesContext = vm.createContext({ window: {} });
for (const file of ['rules.js', 'persistence.js']) vm.runInContext(source(file), rulesContext, { filename: file });
const R = rulesContext.window.WordcraftRules;

test('channel defaults migrate without changing saved master, mute, music or reading preferences', () => {
  assert.equal(R.fresh().settings.sfxVolume, .85);
  assert.equal(R.fresh().settings.musicVolume, .75);
  for (const volume of [0, .05, .35, 1]) {
    const legacy = { version: 1, settings: { volume, muted: true, music: false, speechSource: 'device', voiceTh: 'chosen-th', voiceEn: 'chosen-en' } };
    const migrated = R.normalize(legacy, content);
    for (const [key, value] of Object.entries(legacy.settings)) assert.equal(migrated.settings[key], value, key);
    assert.equal(migrated.settings.sfxVolume, .85);
    assert.equal(migrated.settings.musicVolume, .75);
    assert.deepEqual(legacy.settings, { volume, muted: true, music: false, speechSource: 'device', voiceTh: 'chosen-th', voiceEn: 'chosen-en' });
  }
});

test('channel settings preserve intentional silence and sanitize malformed backups independently', () => {
  for (const [key, fallback] of [['sfxVolume', .85], ['musicVolume', .75]]) {
    for (const [value, expected] of [[0, 0], [.15, .15], [1, 1], [-2, 0], [4, 1], ['0', 0], ['0.4', .4], [null, fallback], [true, fallback], [false, fallback], ['', fallback], ['  ', fallback], [[], fallback], [{}, fallback], [NaN, fallback], [Infinity, fallback], ['bad', fallback]]) {
      const state = R.fresh();
      state.settings[key] = value;
      state.settings.volume = .05;
      state.settings.muted = true;
      const clean = R.normalize(state, content);
      assert.equal(clean.settings[key], expected, key + ': ' + String(value));
      assert.equal(clean.settings.volume, .05);
      assert.equal(clean.settings.muted, true);
      assert.deepEqual(plain(R.normalize(clean, content).settings), plain(clean.settings));
    }
  }
});

test('saved channel choices round-trip through actual persistence and normalization', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const state = R.fresh();
  Object.assign(state.settings, { volume: .25, sfxVolume: 0, musicVolume: .4, muted: true, music: false });
  rulesContext.window.WordcraftPersistence.write(storage, state);
  const loaded = R.normalize(rulesContext.window.WordcraftPersistence.read(storage), content);
  assert.deepEqual(plain(loaded.settings), plain(state.settings));
});

// Exercise the production gallery's event handlers against controlled DOM and
// audio boundaries. Real rendering and Web Audio are checked by browser QA.
function gallery(overrides = {}) {
  const nodes = new Map();
  const calls = { unlock: 0, sfx: [], levels: [], muted: [], music: [], selected: [], next: 0, save: 0 };
  const timers = new Map();
  let elements = [], nextTimer = 1, unlocked = false, nextUnlock = null;
  function node(attributes = {}) {
    const classes = new Set((attributes.class || '').split(/\s+/).filter(Boolean));
    const dataset = {};
    for (const [key, value] of Object.entries(attributes)) if (key.startsWith('data-')) dataset[key.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())] = value;
    return {
      id: attributes.id || '', dataset, value: attributes.value || '', checked: 'checked' in attributes,
      textContent: '', className: attributes.class || '',
      classList: { contains: key => classes.has(key), add: key => classes.add(key), remove: key => classes.delete(key), toggle(key, force) { const enabled = force ?? !classes.has(key); if (enabled) classes.add(key); else classes.delete(key); return enabled; } },
      setAttribute(key, value) { attributes[key] = String(value); },
      getAttribute: key => attributes[key], querySelectorAll: () => [], focus() {}
    };
  }
  nodes.set('panel-overlay', node({ id: 'panel-overlay', class: 'hidden' }));
  const document = {
    createElement: () => node(),
    body: { append(element) { nodes.set(element.id, element); } },
    getElementById: id => nodes.get(id) || null,
    querySelectorAll(selector) {
      const attribute = /^\[([^\]]+)\]$/.exec(selector)?.[1];
      return attribute ? elements.filter(element => element.getAttribute(attribute) !== undefined) : [];
    }
  };
  const context = vm.createContext({ window: {}, document, console,
    setInterval: callback => { const id = nextTimer++; timers.set(id, callback); return id; },
    clearInterval: id => timers.delete(id) });
  for (const file of ['rules.js', 'sound-catalog.js']) vm.runInContext(source(file), context, { filename: file });
  context.window.WordcraftCombatFX = class {};
  context.window.WordcraftCombatContent = {};
  vm.runInContext(source('adventure.js'), context, { filename: 'adventure.js' });
  const state = context.window.WordcraftRules.fresh();
  Object.assign(state.settings, overrides);
  const catalogue = context.window.WORDCRAFT_SOUND_CATALOG;
  let track = catalogue.music[0];
  const audio = {
    async unlock() { calls.unlock++; const pending = nextUnlock; nextUnlock = null; const result = pending ? await pending : true; unlocked ||= result; return result; },
    sfx(id) { assert.ok(unlocked, 'effects must wait for the actual unlock result'); calls.sfx.push(id); return true; },
    setMuted(value) { calls.muted.push(value); },
    setVolume(value) { calls.levels.push(['volume', value]); },
    setSfxVolume(value) { calls.levels.push(['sfxVolume', value]); },
    setMusicVolume(value) { calls.levels.push(['musicVolume', value]); },
    setMusic(value) { calls.music.push(value); },
    selectMusic(id) { assert.ok(unlocked); calls.selected.push(id); track = catalogue.music.find(item => item.id === id); },
    nextMusic() { assert.ok(unlocked); calls.next++; track = catalogue.music[(catalogue.music.indexOf(track) + 1) % catalogue.music.length]; },
    getMusicStatus() {
      const s = state.settings;
      const pausedReason = !s.music ? 'disabled' : s.muted ? 'muted' : s.volume === 0 ? 'volume' : s.musicVolume === 0 ? 'music-volume' : !unlocked ? 'context' : '';
      return { id: track.id, name: track.name, playing: !pausedReason, pausedReason };
    }
  };
  const adventure = new context.window.WordcraftAdventure({ world: {}, audio, getState: () => state,
    save: () => calls.save++,
    openPanel(kind, title, html) {
      assert.equal(kind, 'sound-gallery');
      for (const element of elements) if (element.id) nodes.delete(element.id);
      elements = [];
      // Only attributes are needed to wire real handlers. The browser test
      // checks layout, native range interaction and accessibility separately.
      for (const tag of html.matchAll(/<[a-z][a-z\d-]*\b([^>]*)>/gi)) {
        const attributes = {};
        for (const attr of tag[1].matchAll(/([^\s=]+)(?:="([^"]*)")?/g)) attributes[attr[1]] = attr[2] ?? '';
        const element = node(attributes);
        elements.push(element);
        if (element.id) nodes.set(element.id, element);
      }
      nodes.get('panel-overlay').classList.remove('hidden');
      nodes.get('music-track').value = catalogue.music[0].id;
    }
  });
  adventure.openSounds();
  const deferUnlock = () => {
    let resolve;
    nextUnlock = new Promise(done => { resolve = done; });
    return resolve;
  };
  return { adventure, state, calls, nodes, catalogue, audio, timers, deferUnlock,
    effects: () => document.querySelectorAll('[data-sfx]'),
    close: () => nodes.get('panel-overlay').classList.add('hidden'),
    click: id => nodes.get(id).onclick(),
    change(key, value) { const element = nodes.get('sound-' + key); element.value = String(value); element.oninput(); element.onchange(); } };
}

test('opening the gallery preserves user choices; channel sliders update percentages and only their channel', () => {
  const h = gallery({ volume: .3, muted: true, music: false });
  assert.equal(h.calls.unlock, 0);
  assert.equal(h.calls.save, 0);
  assert.equal(h.effects().length, 50);
  assert.equal(h.nodes.get('sound-volume-value').textContent, '30%');
  h.change('sfxVolume', .4);
  h.change('musicVolume', 0);
  assert.equal(h.state.settings.volume, .3);
  assert.equal(h.state.settings.muted, true);
  assert.equal(h.state.settings.music, false);
  assert.deepEqual(h.calls.levels.map(([key]) => key), ['sfxVolume', 'sfxVolume', 'musicVolume', 'musicVolume']);
  assert.equal(h.nodes.get('sound-sfxVolume-value').textContent, '40%');
  assert.equal(h.nodes.get('sound-musicVolume').getAttribute('aria-valuetext'), '0%');
  assert.match(h.nodes.get('sound-level-status').textContent, /เพลง 0%/);
  assert.equal(h.calls.save, 2);
});

test('the first effect waits for resumed audio and reports success or a failed context without changing levels', async () => {
  const h = gallery();
  const resume = h.deferUnlock();
  const effect = h.effects()[0];
  const pending = effect.onclick();
  assert.deepEqual(h.calls.sfx, []);
  resume(true);
  assert.equal(await pending, true);
  assert.deepEqual(h.calls.sfx, [effect.dataset.sfx]);
  assert.match(h.nodes.get('sound-preview-status').textContent, /กำลังเล่นเอฟเฟกต์/);

  const failed = gallery({ volume: .05 });
  const reject = failed.deferUnlock();
  const attempt = failed.effects()[0].onclick();
  reject(false);
  assert.equal(await attempt, false);
  assert.match(failed.nodes.get('sound-preview-status').textContent, /ยังเปิดเสียงของอุปกรณ์ไม่ได้/);
  assert.equal(failed.state.settings.volume, .05);
  assert.equal(failed.calls.save, 0);
  assert.equal(failed.nodes.get('sound-enable-test').classList.contains('hidden'), false);
  assert.equal(await failed.click('sound-enable-test'), true);
  assert.equal(failed.state.settings.volume, .05, 'a positive low master must never be raised automatically');
  assert.deepEqual(failed.calls.levels, []);
});

test('closing, replacing or superseding the gallery cancels pending effect previews after unlock', async () => {
  for (const mode of ['close', 'replace', 'new-preview']) {
    const h = gallery();
    const resume = h.deferUnlock();
    const pending = h.effects()[0].onclick();
    if (mode === 'close') h.close();
    else if (mode === 'replace') h.adventure.openSounds();
    else assert.equal(await h.effects()[1].onclick(), true);
    resume(true);
    assert.equal(await pending, false, mode);
    assert.equal(h.calls.sfx.length, mode === 'new-preview' ? 1 : 0, mode);
  }
});

test('muted and zero-volume previews disclose recovery and require the explicit enable button', async () => {
  const h = gallery({ volume: 0, muted: true, sfxVolume: 0, musicVolume: .15, music: false });
  const before = plain(h.state.settings);
  assert.equal(await h.effects()[0].onclick(), false);
  assert.deepEqual(plain(h.state.settings), before);
  assert.deepEqual(h.calls.sfx, []);
  assert.equal(h.calls.save, 0);
  assert.match(h.nodes.get('sound-enable-detail').textContent, /เสียงรวม 70%/);
  assert.match(h.nodes.get('sound-enable-detail').textContent, /เอฟเฟกต์ 85%/);
  assert.equal(await h.click('sound-enable-test'), true);
  assert.equal(h.state.settings.muted, false);
  assert.equal(h.state.settings.volume, .7);
  assert.equal(h.state.settings.sfxVolume, .85);
  assert.equal(h.state.settings.musicVolume, .15);
  assert.equal(h.state.settings.music, false);
  assert.equal(h.nodes.get('sound-muted').checked, false);
  assert.equal(h.nodes.get('sound-volume-value').textContent, '70%');
  assert.equal(h.calls.sfx.length, 1);
});

test('music previews await unlock; close and music-off gestures cancel the queued action', async () => {
  for (const mode of ['play', 'next', 'close', 'toggle']) {
    const h = gallery({ music: mode === 'toggle' });
    const resume = h.deferUnlock();
    const pending = h.click(mode === 'next' ? 'music-next' : 'music-play');
    assert.deepEqual(h.calls.music, []);
    assert.deepEqual(h.calls.selected, []);
    assert.equal(h.calls.next, 0);
    if (mode === 'close') h.close();
    if (mode === 'toggle') h.click('music-toggle');
    resume(true);
    assert.equal(await pending, mode === 'play' || mode === 'next', mode);
    assert.equal(h.state.settings.music, mode === 'play' || mode === 'next', mode);
    assert.equal(h.calls.selected.length, mode === 'play' ? 1 : 0, mode);
    assert.equal(h.calls.next, mode === 'next' ? 1 : 0, mode);
  }
});

test('an explicit blocked music audition restores only its channel and retains a quiet speech level', async () => {
  const h = gallery({ volume: .05, musicVolume: 0, sfxVolume: 0, music: false });
  assert.equal(await h.click('music-play'), false);
  assert.equal(h.state.settings.music, false);
  assert.match(h.nodes.get('sound-preview-status').textContent, /เพลงอยู่ที่ 0%/);
  assert.match(h.nodes.get('sound-enable-detail').textContent, /ตั้งเพลง 75%/);
  assert.doesNotMatch(h.nodes.get('sound-enable-detail').textContent, /เสียงรวม 70%|เอฟเฟกต์ 85%/);
  assert.equal(await h.click('sound-enable-test'), true);
  assert.equal(h.state.settings.volume, .05);
  assert.equal(h.state.settings.sfxVolume, 0);
  assert.equal(h.state.settings.musicVolume, .75);
  assert.equal(h.state.settings.music, true);
  assert.equal(h.calls.selected.length, 1);
  assert.deepEqual(h.calls.levels, [['musicVolume', .75]]);
});

test('enabling the music toggle awaits resume and cannot enable ambient music after the gallery closes', async () => {
  for (const close of [false, true]) {
    const h = gallery({ music: false });
    const resume = h.deferUnlock();
    const pending = h.click('music-toggle');
    assert.equal(h.state.settings.music, false);
    assert.deepEqual(h.calls.music, []);
    assert.equal(h.calls.save, 0);
    if (close) h.close();
    resume(true);
    assert.equal(await pending, !close);
    assert.equal(h.state.settings.music, !close);
    assert.deepEqual(h.calls.music, close ? [] : [true]);
    assert.equal(h.calls.selected.length, close ? 0 : 1);
    assert.equal(h.calls.save, close ? 0 : 1);
  }
});
