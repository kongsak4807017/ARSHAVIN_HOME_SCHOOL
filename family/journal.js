/* Learning evidence: record only an explicit submitted answer, not a click. */
(function (root) {
  'use strict';
  const family = root.ArshavinFamily;
  const profileId = family?.activeProfile()?.id || null;
  const sessionId = 's-' + (root.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
  let visibleMs = 0, mark = performance.now(), nativeActive = true, suspended = document.hidden || !document.hasFocus(), profileChanged = false;
  const formStart = new WeakMap(), formAttempts = new WeakMap();
  function accrue() {
    const now = performance.now();
    if (!suspended && now - mark <= 5000) visibleMs += Math.max(0, now - mark);
    mark = now;
    return visibleMs;
  }
  function visibility() { accrue(); suspended = document.hidden || !document.hasFocus() || !nativeActive || !!root.ArshavinGate?.isBlocking(); }
  document.addEventListener('visibilitychange', visibility);
  root.addEventListener('blur', visibility); root.addEventListener('focus', visibility);
  root.addEventListener('arshavin-native-lifecycle', event => { accrue(); nativeActive = event.detail?.active !== false; visibility(); });
  root.addEventListener('arshavin-gate', visibility);
  setInterval(accrue, 1000);
  function active() {
    return !!profileId && !profileChanged && family?.activeProfile()?.id === profileId;
  }
  root.addEventListener('storage', () => {
    if (family && (family.activeProfile()?.id || null) !== profileId) {
      profileChanged = true;
      root.dispatchEvent(new CustomEvent('arshavin-profile-conflict'));
    }
  });
  function begin(source, questionId) {
    return { source, questionId, startedAt: accrue(), attemptNumber: 0 };
  }
  function record(ticket, fields) {
    if (!active()) return false;
    const now = accrue();
    const token = ticket || { startedAt: now, attemptNumber: 0 };
    token.attemptNumber = (token.attemptNumber || 0) + 1;
    const durationMs = Math.max(0, Math.round(now - token.startedAt));
    token.startedAt = now;
    try {
      const result = family.recordAttempt({
        source: token.source || fields.source || 'lesson',
        questionId: token.questionId || fields.questionId,
        sessionId, attemptNumber: token.attemptNumber, durationMs,
        ...fields, profileId
      });
      if (result?.saved === false) throw new Error('Attempt could not be saved');
      return true;
    } catch (_) {
      // Do not interrupt learning if storage is full/unavailable.
      root.dispatchEvent(new CustomEvent('arshavin-journal-error'));
      return false;
    }
  }
  function event(type, data = {}) {
    if (!active()) return;
    try { family.recordEvent({ type, source: data.source || 'lesson', sessionId, meta:data, ...data, profileId }); } catch (_) {}
  }
  function text(node) { return String(node?.textContent || '').replace(/\s+/g, ' ').trim().slice(0,1500); }
  function answerText(form, name, value) {
    const named = [...form.elements].filter(x => x.name === name);
    const select = named.find(x => x.tagName === 'SELECT');
    if (select) return text([...select.options].find(x => String(x.value) === String(value))) || String(value);
    const field = named.find(x => String(x.value) === String(value));
    return text(field?.closest('label') || field?.labels?.[0]) || String(value ?? '');
  }
  function quiz(form, answers, options = {}) {
    if (!active() || !(form instanceof HTMLFormElement)) return;
    const data = new FormData(form);
    if (Object.keys(answers).some(name => !data.get(name))) return;
    const last = formStart.get(form) ?? accrue();
    const elapsed = Math.max(0, Math.round(accrue() - last));
    const round = (formAttempts.get(form) || 0) + 1;
    formAttempts.set(form, round); formStart.set(form, accrue());
    for (const [name, expected] of Object.entries(answers)) {
      const field = [...form.elements].find(x => x.name === name);
      const given = String(data.get(name));
      record(null, {
        source: 'lesson-quiz',
        questionId: (options.lessonId || root.location.pathname.split('/').pop()) + ':' + name,
        prompt: text(field?.closest('fieldset')?.querySelector('legend')) || text(form.querySelector('h2,h3')),
        given: answerText(form,name,given), correctAnswer: answerText(form,name,expected),
        isCorrect: given === expected, skill: options.lessonId || 'grade4',
        language: 'th-en', hints: 0, assisted: false, attemptNumber: round,
        // Every item shares the form's response duration. It is not per-item latency.
        durationMs: elapsed, timingScope: 'whole-form'
      });
    }
  }
  document.addEventListener('focusin', event => {
    const form = event.target.closest?.('form');
    if (form && !formStart.has(form)) formStart.set(form, accrue());
  });
  root.addEventListener('arshavin-progress', e => event('lesson-progress-saved', { key: e.detail.key }));
  root.ArshavinLearning = Object.freeze({ begin, record, event, quiz, sessionId, profileId, active });
})(window);
