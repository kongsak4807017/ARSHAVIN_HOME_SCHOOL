import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const PRIMARY = 'arshavin.wordcraft.save.v1';
const BACKUP = 'arshavin.wordcraft.save.v1.backup.daily1000-v1';
const RELEASE = 'daily1000-v1';
const sandbox = { window: {} };
vm.createContext(sandbox);
for (const file of ['persistence.js', 'rules.js']) {
  vm.runInContext(readFileSync(new URL('../wordcraft/' + file, import.meta.url), 'utf8'), sandbox, { filename: file });
}
const P = sandbox.window.WordcraftPersistence;
const R = sandbox.window.WordcraftRules;
const plain = value => JSON.parse(JSON.stringify(value));
const marked = state => ({ ...plain(state), contentRelease: RELEASE });

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  const calls = [];
  return {
    values,
    calls,
    getItem(key) { calls.push(['get', key]); return values.get(key) ?? null; },
    setItem(key, value) { calls.push(['set', key]); values.set(key, String(value)); }
  };
}

function progress(stars = 25) {
  const state = plain(R.fresh());
  state.stars = stars;
  state.round = 12;
  state.words = {
    'th-001': { attempts: 3, correct: 3, independent: 2, fullIndependent: 2, dueAt: 20, lastRound: 2 },
    'en-153': { attempts: 2, correct: 2, independent: 1, fullIndependent: 1, dueAt: 18, lastRound: 8 },
    'th-560': { attempts: 1, correct: 1, independent: 0, fullIndependent: 0, dueAt: 15, lastRound: 12 }
  };
  state.recent = ['en-153', 'th-560'];
  state.history = [
    { wordId: 'en-153', lang: 'en', independent: true, round: 8 },
    { wordId: 'th-560', lang: 'th', independent: false, round: 12 }
  ];
  state.settings.focus = 'daily';
  return state;
}

test('a legacy v1 save is read unchanged and migrated only when explicitly written', () => {
  const legacy = { version: 1, stars: 7, words: { 'th-001': { attempts: 2, correct: 2 }, 'en-120': { correct: 1 } } };
  const originalText = JSON.stringify(legacy);
  const storage = memoryStorage({ [PRIMARY]: originalText });
  const loaded = P.read(storage);
  assert.deepEqual(plain(loaded), legacy);
  assert.equal(loaded.contentRelease, undefined);
  assert.deepEqual([...storage.values], [[PRIMARY, originalText]], 'reading must not migrate storage');
  assert.ok(storage.calls.every(([method]) => method === 'get'));

  P.write(storage, loaded);
  assert.deepEqual(JSON.parse(storage.values.get(PRIMARY)), marked(legacy));
  assert.equal(storage.values.get(BACKUP), storage.values.get(PRIMARY));
  assert.deepEqual(plain(loaded), legacy, 'writing must not mutate the caller state');
  assert.deepEqual(Object.keys(JSON.parse(storage.values.get(BACKUP)).words), ['th-001', 'en-120']);
});

test('writes protect the complete state in the release backup before updating the original key', () => {
  const state = progress();
  state.contentRelease = 'an-older-release';
  state.extraProgress = { chapter: 4, notes: ['retained without normalization'] };
  const before = plain(state);
  const storage = memoryStorage();
  P.write(storage, state);
  assert.deepEqual(storage.calls, [['set', BACKUP], ['set', PRIMARY]]);
  assert.deepEqual(JSON.parse(storage.values.get(BACKUP)), marked(state));
  assert.equal(storage.values.get(PRIMARY), storage.values.get(BACKUP));
  assert.deepEqual(state, before);
  assert.equal(JSON.parse(storage.values.get(PRIMARY)).version, 1);
});

test('new-word progress survives a legacy content whitelist overwriting the primary save', () => {
  const state = progress();
  const storage = memoryStorage();
  P.write(storage, state);
  // The old game knows only th-001..120 and en-001..120. Run the real
  // normalizer against that vocabulary boundary to reproduce the rollback.
  const legacyContent = {
    words: ['th', 'en'].flatMap(lang => Array.from({ length: 120 }, (_, i) => ({
      id: lang + '-' + String(i + 1).padStart(3, '0'), lang
    }))),
    recipes: [], monsters: [], achievements: []
  };
  const downgraded = R.normalize(JSON.parse(storage.values.get(PRIMARY)), legacyContent);
  assert.equal(downgraded.contentRelease, undefined);
  assert.equal(downgraded.words['en-153'], undefined);
  assert.equal(downgraded.words['th-560'], undefined);
  assert.ok(downgraded.words['th-001']);
  storage.setItem(PRIMARY, JSON.stringify(downgraded));
  const beforeRead = [...storage.values];
  storage.calls.length = 0;

  const restored = P.read(storage);
  assert.deepEqual(plain(restored), marked(state));
  assert.equal(restored.words['en-153'].fullIndependent, 1);
  assert.equal(restored.words['th-560'].correct, 1);
  assert.deepEqual(plain(restored.recent), state.recent);
  assert.deepEqual(plain(restored.history), state.history);
  assert.deepEqual([...storage.values], beforeRead, 'recovery read must not write');
  assert.ok(storage.calls.every(([method]) => method === 'get'));
});

test('a matching backup recovers missing, malformed, incompatible, and wrong-schema primary data', () => {
  const backup = marked(progress());
  const primaryCases = [
    null,
    '{unfinished JSON',
    'null',
    '[]',
    '17',
    JSON.stringify({ version: '1', contentRelease: RELEASE }),
    JSON.stringify({ version: 2, contentRelease: RELEASE }),
    JSON.stringify({ version: 1, stars: 999 }),
    JSON.stringify({ version: 1, stars: 999, contentRelease: 'another-content-release' })
  ];
  for (const text of primaryCases) {
    const storage = memoryStorage({ [BACKUP]: JSON.stringify(backup) });
    if (text !== null) storage.values.set(PRIMARY, text);
    const before = [...storage.values];
    assert.deepEqual(plain(P.read(storage)), backup, String(text));
    assert.deepEqual([...storage.values], before, String(text));
  }
});

test('a matching primary is authoritative even when the backup has more progress', () => {
  const primary = marked(progress(2));
  const backup = marked(progress(999));
  const storage = memoryStorage({ [PRIMARY]: JSON.stringify(primary), [BACKUP]: JSON.stringify(backup) });
  assert.deepEqual(plain(P.read(storage)), primary);
  assert.deepEqual(storage.calls, [['get', PRIMARY]], 'a valid current primary needs no backup access');
});

test('unmarked, incompatible, or invalid backups cannot replace a valid legacy primary', () => {
  const legacy = { version: 1, stars: 8, words: { 'th-001': { correct: 1 } } };
  for (const backup of [
    null,
    'not JSON',
    JSON.stringify({ version: 1, stars: 999 }),
    JSON.stringify({ version: 1, contentRelease: 'another-release', stars: 999 }),
    JSON.stringify({ version: 2, contentRelease: RELEASE, stars: 999 })
  ]) {
    const storage = memoryStorage({ [PRIMARY]: JSON.stringify(legacy) });
    if (backup !== null) storage.values.set(BACKUP, backup);
    assert.deepEqual(plain(P.read(storage)), legacy);
  }
  assert.equal(P.read(memoryStorage()), null);
  assert.equal(P.read(memoryStorage({ [PRIMARY]: '{broken', [BACKUP]: '[]' })), null);
  assert.equal(P.read(memoryStorage({ [PRIMARY]: JSON.stringify({ version: 2 }) })), null);
});

test('an explicit reset replaces the protected progress instead of resurrecting it after rollback', () => {
  const oldState = progress(100);
  const storage = memoryStorage();
  P.write(storage, oldState);
  const fresh = plain(R.fresh());
  P.write(storage, fresh);
  assert.deepEqual(JSON.parse(storage.values.get(BACKUP)), marked(fresh));
  assert.deepEqual(JSON.parse(storage.values.get(PRIMARY)), marked(fresh));
  // An old still-open tab can later write its unmarked, pre-reset memory.
  storage.setItem(PRIMARY, JSON.stringify(oldState));
  const restored = P.read(storage);
  assert.deepEqual(plain(restored), marked(fresh));
  assert.equal(restored.stars, 0);
  assert.deepEqual(plain(restored.words), {});
});

test('an explicit import replaces both copies, including progress and language settings', () => {
  const storage = memoryStorage();
  const previous = progress(90);
  P.write(storage, previous);
  const imported = { version: 1, stars: 3, round: 2, words: { 'en-240': { correct: 2 } }, settings: { language: 'en' } };
  P.write(storage, imported);
  assert.deepEqual(JSON.parse(storage.values.get(PRIMARY)), marked(imported));
  assert.deepEqual(JSON.parse(storage.values.get(BACKUP)), marked(imported));
  storage.setItem(PRIMARY, JSON.stringify(previous));
  assert.deepEqual(plain(P.read(storage)), marked(imported));
  assert.equal(P.read(storage).words['en-153'], undefined, 'old backup progress must not be merged back');
});

test('backup write errors are observable and prevent any primary overwrite', () => {
  const original = JSON.stringify(marked(progress(4)));
  const storage = memoryStorage({ [PRIMARY]: original, [BACKUP]: original });
  const failure = new Error('quota exceeded while writing backup');
  const setItem = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    if (key === BACKUP) { storage.calls.push(['set', key]); throw failure; }
    setItem(key, value);
  };
  assert.throws(() => P.write(storage, progress(5)), error => error === failure);
  assert.deepEqual(storage.calls, [['set', BACKUP]]);
  assert.equal(storage.values.get(PRIMARY), original);
  assert.equal(storage.values.get(BACKUP), original);
});

test('primary write errors remain observable after the full backup has been saved', () => {
  const original = JSON.stringify(marked(progress(4)));
  const storage = memoryStorage({ [PRIMARY]: original, [BACKUP]: original });
  const next = progress(5);
  const failure = new Error('primary storage write failed');
  const setItem = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    if (key === PRIMARY) { storage.calls.push(['set', key]); throw failure; }
    setItem(key, value);
  };
  assert.throws(() => P.write(storage, next), error => error === failure);
  assert.deepEqual(storage.calls, [['set', BACKUP], ['set', PRIMARY]]);
  assert.deepEqual(JSON.parse(storage.values.get(BACKUP)), marked(next));
  assert.equal(storage.values.get(PRIMARY), original);
});

test('read access errors are not mistaken for malformed JSON or an empty save', () => {
  const failure = new Error('storage access denied');
  assert.throws(() => P.read({ getItem() { throw failure; } }), error => error === failure);
  assert.throws(() => P.read({
    getItem(key) {
      if (key === PRIMARY) return JSON.stringify({ version: 1 });
      throw failure;
    }
  }), error => error === failure);
});

test('invalid states and serialization failures cannot partially overwrite either copy', () => {
  const original = JSON.stringify(marked(progress()));
  const storage = memoryStorage({ [PRIMARY]: original, [BACKUP]: original });
  for (const state of [null, [], 1, { version: 2 }, { version: '1' }]) {
    assert.throws(() => P.write(storage, state), /version 1 save object/);
  }
  const circular = { version: 1 };
  circular.self = circular;
  assert.throws(() => P.write(storage, circular), /circular/i);
  assert.deepEqual(storage.calls, []);
  assert.equal(storage.values.get(PRIMARY), original);
  assert.equal(storage.values.get(BACKUP), original);
});
