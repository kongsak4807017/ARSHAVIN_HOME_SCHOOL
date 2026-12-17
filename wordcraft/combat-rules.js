/* Learning outcomes and encounter rolls are independent of rendering/audio. */
(function (root) {
  'use strict';
  const clamp = (value, max = 1e7) => Number.isFinite(Number(value)) ? Math.max(0, Math.min(max, Math.floor(Number(value)))) : 0;
  const randomIndex = (size, rng) => Math.min(size - 1, Math.max(0, Math.floor(Number(rng()) * size) || 0));
  const rarities = ['common', 'uncommon', 'elite', 'boss'];
  const weights = Object.freeze({ common: 58, uncommon: 28, elite: 11, boss: 3 });
  function fresh() {
    return { version: 1, questions: {}, recentQuestions: [], casts: [0, 0, 0, 0], discoveredMoves: [], lastMoves: {}, encountered: [], wins: { uncommon: 0, elite: 0, boss: 0 }, correct: 0, assisted: 0 };
  }
  function normalize(raw, content, moves = []) {
    const out = fresh();
    if (!raw || typeof raw !== 'object') return out;
    const questionIds = new Set((content?.questions || []).map(q => q.id));
    const monsterIds = new Set((content?.monsters || []).map(m => m.id));
    const moveIds = new Set(moves.map(m => m.id));
    const keep = (a, ids, max) => Array.isArray(a) ? [...new Set(a.filter(id => typeof id === 'string' && ids.has(id)))].slice(-max) : [];
    out.recentQuestions = keep(raw.recentQuestions, questionIds, 12);
    out.discoveredMoves = keep(raw.discoveredMoves, moveIds, 60);
    out.encountered = keep(raw.encountered, monsterIds, 35);
    out.casts = [0, 1, 2, 3].map(i => clamp(raw.casts?.[i]));
    for (const rarity of ['uncommon', 'elite', 'boss']) out.wins[rarity] = clamp(raw.wins?.[rarity]);
    for (const tier of [1, 2, 3, 4]) if (moves.some(m => m.tier === tier && m.id === raw.lastMoves?.[tier])) out.lastMoves[tier] = raw.lastMoves[tier];
    for (const id of questionIds) {
      const entry = raw.questions?.[id];
      if (!entry || typeof entry !== 'object') continue;
      const correct = clamp(entry.correct);
      out.questions[id] = { correct, assisted: Math.min(correct, clamp(entry.assisted)), wrong: clamp(entry.wrong), hints: clamp(entry.hints), reads: clamp(entry.reads) };
      out.correct += correct;
      out.assisted += out.questions[id].assisted;
    }
    return out;
  }
  function tierFor(entity) {
    const species = entity?.species || entity || {};
    const tier = Number(species.tier || entity?.tier);
    return tier >= 1 && tier <= 4 ? Math.floor(tier) : (entity?.boss || species.boss ? 4 : 1);
  }
  function rollRarity({ bosses = 0, elites = 0 } = {}, rng = Math.random) {
    const roll = Math.min(99.999999, Math.max(0, Number(rng()) * 100 || 0));
    const rarity = roll < 58 ? 'common' : roll < 86 ? 'uncommon' : roll < 97 ? 'elite' : 'boss';
    return rarity === 'boss' && bosses >= 1 || rarity === 'elite' && elites >= 2 ? 'common' : rarity;
  }
  function pickQuestion(state, content, tier, rng = Math.random, lessonId) {
    const all = content.questions.filter(q => q.tier === tier && (!lessonId || q.lessonId === lessonId));
    if (!all.length) return null;
    // Every lesson is visited before repeatedly selecting already-completed ones.
    const least = Math.min(...all.map(q => state.questions[q.id]?.correct || 0));
    let pool = all.filter(q => (state.questions[q.id]?.correct || 0) === least);
    const recent = pool.filter(q => !state.recentQuestions.includes(q.id));
    if (recent.length) pool = recent;
    return pool[randomIndex(pool.length, rng)];
  }
  function recordQuestion(state, question, result) {
    if (result?.correct !== true) return null;
    const row = state.questions[question.id] || { correct: 0, assisted: 0, wrong: 0, hints: 0, reads: 0 };
    const helped = clamp(result.hints) > 0 || clamp(result.wrong) > 0;
    row.correct++;
    row.assisted += Number(helped);
    row.wrong += clamp(result.wrong);
    row.hints += clamp(result.hints);
    row.reads += clamp(result.reads);
    state.questions[question.id] = row;
    state.correct++;
    state.assisted += Number(helped);
    state.recentQuestions = [...state.recentQuestions.filter(id => id !== question.id), question.id].slice(-12);
    return { score: question.tier === 4 ? 80 : 60, stars: 1, assisted: helped };
  }
  function pickMove(state, moves, tier, rng = Math.random) {
    const all = moves.filter(move => move.tier === tier);
    const unseen = all.filter(move => !state.discoveredMoves.includes(move.id));
    const different = all.filter(move => move.id !== state.lastMoves[tier]);
    const pool = unseen.length ? unseen : different.length ? different : all;
    return pool.length ? pool[randomIndex(pool.length, rng)] : null;
  }
  function recordCast(state, move) {
    if (!move || move.tier < 1 || move.tier > 4) return;
    state.casts[move.tier - 1]++;
    state.lastMoves[move.tier] = move.id;
    if (!state.discoveredMoves.includes(move.id)) state.discoveredMoves.push(move.id);
  }
  root.WordcraftCombatRules = Object.freeze({ fresh, normalize, tierFor, rollRarity, pickQuestion, recordQuestion, pickMove, recordCast, rarities, weights });
})(typeof window !== 'undefined' ? window : globalThis);
