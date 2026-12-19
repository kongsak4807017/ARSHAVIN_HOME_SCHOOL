/* Pure, bounded learning-round rules. No OS locking, clock, storage or DOM. */
(function (root) {
  'use strict';
  const integer = (n, lo, hi, fallback) => Number.isFinite(Number(n)) ? Math.max(lo, Math.min(hi, Math.trunc(Number(n)))) : fallback;
  function policy(input = {}) {
    return {
      enabled: input.enabled === true,
      intervalMinutes: integer(input.intervalMinutes, 1, 120, 10),
      baseQuestions: integer(input.baseQuestions, 1, 5, 3),
      maxExtraQuestions: integer(input.maxExtraQuestions, 0, 12, 12),
      maxGateMinutes: integer(input.maxGateMinutes, 1, 15, 10),
      escalation: 'bounded-double'
    };
  }
  function fresh() { return { version: 1, usedMs: 0, cycle: 0, round: null }; }
  function normalize(raw, bank) {
    const out = fresh(), ids = new Set(bank.map(q => q.id));
    if (!raw || raw.version !== 1 || !ids.size) return out;
    out.usedMs = integer(raw.usedMs, 0, 120 * 60000, 0);
    out.cycle = integer(raw.cycle, 0, 1000000, 0);
    const r = raw.round;
    if (!r || typeof r !== 'object' || !Array.isArray(r.queue)) return out;
    const sourceQueue = r.queue.slice(0,17);
    const originalCursor = integer(r.cursor,0,sourceQueue.length,0);
    const restoredCursor = sourceQueue.slice(0,originalCursor).filter(item => item && ids.has(item.id)).length;
    const extraLimit = integer(r.extraLimit,0,12,12);
    const queue = sourceQueue.filter(item => item && ids.has(item.id)).map(item => ({
      id: item.id, wrong: integer(item.wrong,0,1000,0), hinted: item.hinted === true
    }));
    if (!queue.length) return out;
    out.round = {
      id: typeof r.id === 'string' ? r.id.slice(0,80) : 'restored',
      queue, cursor: restoredCursor,
      errors: integer(r.errors,0,1000,0), added: integer(r.added,0,extraLimit,0),
      extraLimit,
      elapsedMs: integer(r.elapsedMs,0,86400000,0),
      helpAfterMs: integer(r.helpAfterMs,60000,900000,600000),
      guided: r.guided === true, preview: r.preview === true
    };
    return out;
  }
  function begin(state, bank, input = {}, id = 'round', preview = false) {
    if (state.round || !bank.length) return false;
    const p = policy(input), count = Math.min(p.baseQuestions,bank.length);
    const start = (state.cycle * count) % bank.length;
    state.round = {
      id, queue: Array.from({length:count}, (_,i) => ({id:bank[(start+i)%bank.length].id,wrong:0,hinted:false})),
      cursor:0, errors:0, added:0, extraLimit:p.maxExtraQuestions,
      elapsedMs:0, helpAfterMs:p.maxGateMinutes*60000, guided:false, preview:!!preview
    };
    return true;
  }
  function tick(state, elapsedMs, input = {}) {
    const p = policy(input), ms = integer(elapsedMs,0,5000,0);
    if (state.round) {
      state.round.elapsedMs += ms;
      if (state.round.elapsedMs >= state.round.helpAfterMs) state.round.guided = true;
      return false;
    }
    if (!p.enabled) return false;
    state.usedMs = Math.min(120*60000, state.usedMs + ms);
    return state.usedMs >= p.intervalMinutes * 60000;
  }
  function current(state, bank) {
    const item = state.round?.queue[state.round.cursor];
    if (!item) return null;
    const question = bank.find(q=>q.id===item.id);
    return question ? { item, question } : null;
  }
  function hint(state) {
    const item = state.round?.queue[state.round.cursor];
    if (item) item.hinted = true;
  }
  function submit(state, bank, index) {
    const r = state.round, next = current(state,bank);
    if (!r || !next || !Number.isInteger(index) || index < 0 || index >= next.question.choices.length) return null;
    const {item,question} = next;
    const result = {
      question, given:question.choices[index], isCorrect:index===question.correctIndex,
      assisted:item.hinted || item.wrong >= 2 || r.guided, attemptNumber:item.wrong+1,
      added:0, done:false
    };
    if (result.isCorrect) {
      r.cursor++;
      result.done = r.cursor === r.queue.length;
      return result;
    }
    item.wrong++; r.errors++;
    // Preserve completed answers. Add 1, 2, 4, 8... targeted events up to the
    // round's explicit ceiling; an unlimited/exponentially growing lock is absent.
    const extra = Math.max(0,Math.min(Math.pow(2,Math.min(r.errors-1,4)),r.extraLimit-r.added,17-r.queue.length));
    const related = bank.filter(q=>q.subject===question.subject && q.id!==question.id);
    for (let i=0;i<extra;i++) {
      const q = related.length ? related[(r.added+i)%related.length] : question;
      r.queue.push({id:q.id,wrong:0,hinted:false});
    }
    r.added += extra; result.added = extra;
    if (r.added === r.extraLimit || item.wrong >= 2) item.hinted = true;
    return result;
  }
  function finish(state, reason = 'completed') {
    const r = state.round;
    if (!r) return null;
    if (reason === 'completed' && r.cursor < r.queue.length) return null;
    const summary = {
      id:r.id, reason, completed:r.cursor, total:r.queue.length,
      errors:r.errors, extra:r.added, elapsedMs:r.elapsedMs,
      assisted:r.guided || r.queue.some(x=>x.hinted||x.wrong>=2), preview:r.preview
    };
    state.round=null; state.usedMs=0; state.cycle++;
    return summary;
  }
  root.ArshavinGateRules = Object.freeze({ policy,fresh,normalize,begin,tick,current,hint,submit,finish });
})(typeof window !== 'undefined' ? window : globalThis);
