import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({ window: {} });
for (const file of ['content-th-daily.js', 'content-en-daily.js', 'content.js',
  'combat-content.js', 'combat-fx.js', 'combat-rules.js', 'rules.js']) {
  vm.runInContext(readFileSync(new URL('../wordcraft/' + file, import.meta.url), 'utf8'), context, { filename: file });
}
const { WORDCRAFT_CONTENT: curriculum, WordcraftCombatContent: content,
  WordcraftCombatRules: rules, WordcraftRules: learning, WordcraftCombatFX: FX } = context.window;
const moves = FX.moves;
const originalMonsters = [...curriculum.monsters];
// This is the same catalog composition used by game.js before save normalization.
curriculum.monsters.push(...content.monsters);
const plain = value => JSON.parse(JSON.stringify(value));
const successful = { correct: true, wrong: 0, hints: 0, reads: 1 };
const question = (lesson, tier) => content.questionById['combat-' + lesson + '-t' + tier];

test('legacy creatures and every new species select their actual question/cast tier', () => {
  assert.equal(originalMonsters.length, 28);
  assert.equal(content.monsters.length, 35);
  for (const species of originalMonsters) {
    assert.equal(rules.tierFor({ species, boss: species.boss }), species.boss ? 4 : 1, species.id);
  }
  for (const species of content.monsters) {
    assert.equal(rules.tierFor(species), species.tier, species.id);
    assert.equal(rules.tierFor({ species }), species.tier, species.id + ' live entity');
  }
  assert.equal(rules.tierFor(null), 1);
  assert.equal(rules.tierFor({ boss: true }), 4, 'a legacy guardian needs no new species metadata');
});

test('each tier visits all 52 lessons before repeating any completed question', () => {
  const state = rules.fresh();
  const random = content.makeRng('curriculum-fairness');
  for (const tier of [3, 4]) {
    const eligible = content.questions.filter(q => q.tier === tier);
    assert.equal(eligible.length, 52);
    for (let cycle = 0; cycle < 2; cycle++) {
      const lessons = new Set();
      for (let i = 0; i < 52; i++) {
        const selected = rules.pickQuestion(state, content, tier, random);
        assert.equal(selected.tier, tier);
        assert.equal(state.questions[selected.id]?.correct || 0, cycle, selected.id);
        assert.ok(!lessons.has(selected.lessonId), 'completed lesson repeated before the round was covered: ' + selected.lessonId);
        lessons.add(selected.lessonId);
        rules.recordQuestion(state, selected, successful);
      }
      assert.deepEqual([...lessons].sort(), plain(content.lessons.map(lesson => lesson.id)).sort());
    }
  }
  assert.equal(state.correct, 208);
  assert.equal(Object.keys(state.questions).length, 104);
  assert.ok(Object.values(state.questions).every(row => row.correct === 2));
});

test('question selection catches up a lagging lesson and treats recent history as a soft preference', () => {
  const state = rules.fresh();
  const lagging = question('MAKER-10', 3);
  for (const q of content.byTier[3]) {
    rules.recordQuestion(state, q, successful);
    if (q !== lagging) rules.recordQuestion(state, q, successful);
  }
  state.recentQuestions = [lagging.id];
  const before = plain(state);
  assert.equal(rules.pickQuestion(state, content, 3, () => .99), lagging,
    'being recent must not block the only under-practised lesson');
  assert.deepEqual(plain(state), before, 'selection alone cannot record learning');
  rules.recordQuestion(state, lagging, successful);
  assert.notEqual(rules.pickQuestion(state, content, 3, () => 0).id, lagging.id,
    'after catching up, another equally practised lesson should be preferred');
  for (const tier of [3, 4]) {
    const selected = rules.pickQuestion(state, content, tier, () => .5, 'HB-01');
    assert.equal(selected, question('HB-01', tier), 'an explicit lesson filter cannot drift to another subject');
  }
  assert.equal(rules.pickQuestion(state, content, 2), null);
  assert.equal(rules.pickQuestion(state, content, 3, () => 0, 'missing-lesson'), null);
});

test('the real 60-move catalog is discovered without repeats, then avoids the immediate previous move', () => {
  const state = rules.fresh();
  const random = content.makeRng('all-sixty-casts');
  assert.equal(moves.length, 60);
  assert.deepEqual([1, 2, 3, 4].map(tier => moves.filter(move => move.tier === tier).length), [32, 16, 8, 4]);
  for (const tier of [1, 2, 3, 4]) {
    const expected = moves.filter(move => move.tier === tier);
    const discovered = new Set();
    for (let i = 0; i < expected.length; i++) {
      const before = plain(state);
      const move = rules.pickMove(state, moves, tier, random);
      assert.equal(move.tier, tier);
      assert.ok(!discovered.has(move.id), 'a cast repeats before its tier is fully discovered');
      assert.deepEqual(plain(state), before, 'choosing a preview must not unlock or count a cast');
      discovered.add(move.id);
      rules.recordCast(state, move);
    }
    assert.deepEqual([...discovered].sort(), plain(expected.map(move => move.id)).sort());
    for (let i = 0; i < 8; i++) {
      const move = rules.pickMove(state, moves, tier, random);
      assert.notEqual(move.id, state.lastMoves[tier], 'fully discovered tiers still avoid immediate repeats');
      rules.recordCast(state, move);
    }
    assert.equal(state.casts[tier - 1], expected.length + 8);
  }
  assert.equal(new Set(state.discoveredMoves).size, 60);
  assert.equal(state.discoveredMoves.length, 60, 'repeat casts cannot duplicate journal entries');
  assert.equal(rules.pickMove(state, moves, 5), null);
  const before = plain(state);
  for (const move of [null, { tier: 0 }, { tier: 5 }]) rules.recordCast(state, move);
  assert.deepEqual(plain(state), before);
});

test('encounter rolls have exact 58/28/11/3 odds and enforce the living boss and elite caps', () => {
  const distribution = counts => {
    const observed = { common: 0, uncommon: 0, elite: 0, boss: 0 };
    for (let i = 0; i < 100; i++) observed[rules.rollRarity(counts, () => (i + .5) / 100)]++;
    return observed;
  };
  assert.deepEqual(plain(rules.weights), { common: 58, uncommon: 28, elite: 11, boss: 3 });
  assert.deepEqual(distribution({}), { common: 58, uncommon: 28, elite: 11, boss: 3 });
  assert.deepEqual(distribution({ bosses: 0, elites: 1 }), { common: 58, uncommon: 28, elite: 11, boss: 3 });
  assert.deepEqual(distribution({ bosses: 1, elites: 0 }), { common: 61, uncommon: 28, elite: 11, boss: 0 });
  assert.deepEqual(distribution({ bosses: 0, elites: 2 }), { common: 69, uncommon: 28, elite: 0, boss: 3 });
  assert.deepEqual(distribution({ bosses: 1, elites: 2 }), { common: 72, uncommon: 28, elite: 0, boss: 0 });
  // Check both sides of each boundary without making binary floating-point
  // rounding at an exact decimal threshold part of the game contract.
  for (const [roll, expected] of [[0, 'common'], [.579999, 'common'], [.580001, 'uncommon'],
    [.859999, 'uncommon'], [.860001, 'elite'], [.969999, 'elite'], [.970001, 'boss'], [1, 'boss']]) {
    assert.equal(rules.rollRarity({}, () => roll), expected, 'boundary ' + roll);
  }
});

test('only a successful answer records learning; listening support alone does not mark an assisted answer', () => {
  const state = rules.fresh();
  const concept = question('HB-01', 3), application = question('HB-01', 4);
  const before = plain(state);
  for (const result of [undefined, null, {}, { correct: false, wrong: 2 }, { correct: 1 }]) {
    assert.equal(rules.recordQuestion(state, concept, result), null);
    assert.deepEqual(plain(state), before, 'unsolved or abandoned questions must not gain score or progress');
  }
  assert.deepEqual(plain(rules.recordQuestion(state, concept,
    { correct: true, wrong: 0, hints: 0, reads: 8 })), { score: 60, stars: 1, assisted: false });
  assert.deepEqual(plain(rules.recordQuestion(state, concept,
    { correct: true, wrong: 1, hints: 0, reads: 2 })), { score: 60, stars: 1, assisted: true });
  assert.deepEqual(plain(rules.recordQuestion(state, concept,
    { correct: true, wrong: 0, hints: 2, reads: 3 })), { score: 60, stars: 1, assisted: true });
  assert.deepEqual(plain(rules.recordQuestion(state, application, successful)),
    { score: 80, stars: 1, assisted: false });
  assert.deepEqual(plain(state.questions[concept.id]), { correct: 3, assisted: 2, wrong: 1, hints: 2, reads: 13 });
  assert.equal(state.correct, 4);
  assert.equal(state.assisted, 2);
  assert.deepEqual(plain(state.recentQuestions), [concept.id, application.id]);
  assert.equal(state.casts.reduce((sum, n) => sum + n, 0), 0, 'learning success is separate from a delivered attack');
});

test('successful answers keep a bounded recent-question list with no duplicate IDs', () => {
  const state = rules.fresh();
  const chosen = content.byTier[3].slice(0, 15);
  for (const q of chosen) rules.recordQuestion(state, q, successful);
  assert.deepEqual(plain(state.recentQuestions), plain(chosen.slice(3).map(q => q.id)));
  rules.recordQuestion(state, chosen[5], successful);
  assert.equal(state.recentQuestions.length, 12);
  assert.equal(new Set(state.recentQuestions).size, 12);
  assert.equal(state.recentQuestions.at(-1), chosen[5].id);
  const before = plain(state);
  rules.recordQuestion(state, chosen[0], { correct: false, wrong: 1 });
  assert.deepEqual(plain(state), before);
});

test('combat normalization rejects unknown content and derives consistent totals from real question progress', () => {
  const first = question('HB-01', 3), second = question('AI-01', 4);
  const recent = content.byTier[3].slice(0, 20).map(q => q.id);
  const raw = {
    version: 99, correct: 9999, assisted: 9999,
    questions: {
      [first.id]: { correct: '3.9', assisted: 99, wrong: -2, hints: '2.9', reads: Infinity },
      [second.id]: { correct: 2, assisted: 1, wrong: 1, hints: 0, reads: 4 },
      'unknown-question': { correct: 1000 }
    },
    recentQuestions: [...recent, recent[0], 'unknown-question', 3],
    discoveredMoves: [...moves.map(m => m.id), moves[0].id, 'retired-move'],
    lastMoves: { 1: FX.forTier(4)[0].id, 2: FX.forTier(2)[0].id, 3: 'retired-move' },
    casts: ['3.9', -1, Infinity, 1e12],
    encountered: [...content.monsters.map(m => m.id), content.monsters[0].id, originalMonsters[0].id, 'unknown-monster'],
    wins: { uncommon: '4', elite: -5, boss: 3.9 }
  };
  const before = structuredClone(raw);
  const clean = rules.normalize(raw, content, moves);
  assert.deepEqual(raw, before, 'loading must not alter the raw backup');
  assert.equal(clean.version, 1);
  assert.deepEqual(Object.keys(clean.questions).sort(), [first.id, second.id].sort());
  assert.deepEqual(plain(clean.questions[first.id]), { correct: 3, assisted: 3, wrong: 0, hints: 2, reads: 0 });
  assert.equal(clean.correct, 5);
  assert.equal(clean.assisted, 4);
  assert.deepEqual(plain(clean.recentQuestions), plain(recent.slice(-12)));
  assert.deepEqual(plain(clean.discoveredMoves), plain(moves.map(m => m.id)));
  assert.deepEqual(plain(clean.lastMoves), { 2: FX.forTier(2)[0].id });
  assert.deepEqual(plain(clean.casts), [3, 0, 0, 10000000]);
  assert.deepEqual(plain(clean.encountered), plain(content.monsters.map(m => m.id)));
  assert.deepEqual(plain(clean.wins), { uncommon: 4, elite: 0, boss: 3 });
  assert.deepEqual(plain(rules.normalize(clean, content, moves)), plain(clean), 'normalization must be idempotent');
});

test('the actual learning normalizer preserves combat, legacy words, daily words and guardian progress together', () => {
  assert.equal(curriculum.words.length, 800);
  assert.equal(curriculum.sentences.length, 200);
  const state = learning.fresh();
  for (const id of ['th-001', 'th-560', 'en-240']) {
    const word = curriculum.words.find(w => w.id === id);
    assert.ok(word, id);
    learning.record(state, word, { listenPlayed: true, guided: false, mode: 'spell' }, curriculum);
  }
  rules.recordQuestion(state.combat, question('ENV-01', 3), successful);
  rules.recordQuestion(state.combat, question('CIT-10', 4), { ...successful, hints: 1 });
  rules.recordCast(state.combat, FX.forTier(3)[0]);
  rules.recordCast(state.combat, FX.forTier(4)[0]);
  state.combat.encountered.push(content.monstersByTier[3][0].id, content.monstersByTier[4][0].id);
  state.combat.wins.elite = 1;
  state.combat.wins.boss = 1;
  state.bosses = 1;
  state.bossCleared = [0];
  state.seenMonsters = [originalMonsters[0].id, content.monstersByTier[4][0].id];
  state.settings.focus = 'th-ho-nam';
  state.owned = [curriculum.recipes[0].id];
  state.builds = [{ x: 1, y: 1, z: 1, type: 'wood', biome: 0 }];
  const before = plain(state);
  const loaded = learning.normalize(plain(state), curriculum);
  assert.deepEqual(plain(loaded.combat), before.combat);
  assert.deepEqual(plain(loaded.words), before.words);
  for (const field of ['score', 'stars', 'round', 'bosses', 'bossCleared', 'seenMonsters', 'history', 'recent', 'settings', 'owned', 'builds']) {
    assert.deepEqual(plain(loaded[field]), before[field], field);
  }
  assert.deepEqual(plain(state), before);
});

test('legacy progress without combat upgrades to an empty combat journal without losing learning', () => {
  const state = learning.fresh();
  learning.record(state, curriculum.words.find(word => word.id === 'en-153'),
    { listenPlayed: true, guided: false, mode: 'spell' }, curriculum);
  const legacy = plain(state);
  delete legacy.combat;
  legacy.contentRelease = 'daily1000-v1';
  const loaded = learning.normalize(legacy, curriculum);
  assert.deepEqual(plain(loaded.combat), plain(rules.fresh()));
  assert.deepEqual(plain(loaded.words), legacy.words);
  assert.deepEqual(plain(loaded.history), legacy.history);
  assert.equal(loaded.round, legacy.round);
  assert.equal(loaded.stars, legacy.stars);
  assert.equal(loaded.score, legacy.score);
  assert.equal(Object.hasOwn(legacy, 'combat'), false, 'migration cannot mutate the imported object');
});
