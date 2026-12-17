import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = file => readFileSync(new URL('../wordcraft/' + file, import.meta.url), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));

// These are orchestration tests, not rendered/browser tests. The production
// Adventure, combat rules and move catalog run unchanged. Only the DOM/audio
// endpoints and the FX callback boundary are controlled, so errors, duplicate
// callbacks and delayed callbacks can be delivered deterministically.
function setup({ playFailure = null, speechAvailable = true } = {}) {
  const calls = { save: 0, update: 0, battle: [], result: [], busy: [], focus: [], render: 0,
    speech: [], stopSpeech: 0, sound: [], errors: [] };
  const nodes = new Map();
  function node(id = '') {
    const classes = new Set();
    return {
      id, className: '', innerHTML: '', textContent: '',
      classList: { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name) },
      setAttribute() {}, removeAttribute() {},
      querySelectorAll: () => [], querySelector: () => null,
      focus: () => calls.focus.push(id)
    };
  }
  for (const id of ['knowledge-read', 'knowledge-next', 'knowledge-feedback', 'attack-btn', 'fx-skip']) nodes.set(id, node(id));
  const document = {
    createElement: () => node(), body: { append: element => nodes.set(element.id, element) },
    getElementById: id => nodes.get(id) || null,
    querySelector: selector => selector === '.combat-fx-skip' ? nodes.get('fx-skip') : null
  };
  const context = vm.createContext({ window: {}, document,
    console: { error: (...args) => calls.errors.push(args), log() {}, warn() {} } });
  for (const file of ['sound-catalog.js', 'combat-content.js', 'combat-rules.js', 'combat-fx.js']) {
    vm.runInContext(source(file), context, { filename: file });
  }
  const catalog = context.window.WordcraftCombatFX;
  class FXBoundary {
    static get moves() { return catalog.moves; }
    static getMove(id) { return catalog.getMove(id); }
    constructor(world, options) { this.sessions = []; this.active = false; this.options = options; }
    play(spec) {
      if (playFailure === 'before-session') throw new Error('fixture: presentation unavailable before session');
      this.sessions.push(spec);
      this.active = true;
      if (playFailure === 'after-error-completion') {
        this.complete({ cancelled: true, reason: 'error' });
        throw new Error('fixture: presentation creation failed after its cleanup callback');
      }
      return catalog.getMove(spec.moveId);
    }
    // Deliberately do not deduplicate here: Adventure must guard its own side
    // effects even when a callback is repeated or delivered after cancellation.
    impact(session = this.sessions.at(-1)) { session.onImpact({ phase: 'impact' }); }
    phase(phase, session = this.sessions.at(-1)) { this.options.onPhase({ phase, move: catalog.getMove(session.moveId) }); }
    complete(detail = { cancelled: false, reason: 'complete' }, session = this.sessions.at(-1)) {
      this.active = false;
      session.onComplete(detail);
    }
    cancel(reason) {
      if (!this.active) return false;
      this.complete({ cancelled: true, reason });
      return true;
    }
    skip() {
      if (!this.active) return false;
      const session = this.sessions.at(-1);
      if (!session.preview) this.impact(session);
      this.complete({ cancelled: false, skipped: true, reason: 'skip' }, session);
      return true;
    }
  }
  context.window.WordcraftCombatFX = FXBoundary;
  vm.runInContext(source('adventure.js'), context, { filename: 'adventure.js' });
  const content = context.window.WordcraftCombatContent;
  const rules = context.window.WordcraftCombatRules;
  const state = { score: 0, stars: 0, combat: rules.fresh() };
  const world = {};
  const audio = {
    stopSpeech: () => calls.stopSpeech++, unlock: () => Promise.resolve(),
    speak: text => { calls.speech.push(text); return Promise.resolve(speechAvailable); },
    sfx: cue => calls.sound.push(cue)
  };
  let adventure;
  adventure = new context.window.WordcraftAdventure({
    world, audio, getState: () => state,
    save: () => calls.save++, onUpdate: () => calls.update++,
    onBusy: () => calls.busy.push(adventure.cinematic),
    closePanel() {}, openPanel() {},
    applyBattle: battle => {
      calls.battle.push(battle);
      battle.battleResult = { title: 'fixture result', detail: 'one delivered impact' };
    },
    onBattleResult: result => calls.result.push(result)
  });
  // UI construction is covered by browser tests. Keep the real answer and
  // completion handlers, while observing requests to refresh their display.
  adventure.renderLesson = () => calls.render++;
  const entity = tier => {
    const species = content.monstersByTier[tier][0];
    return { id: 'fixture-' + species.id, speciesId: species.id, species,
      tier, rarity: species.rarity, boss: species.boss, alive: true, hp: species.hp, name: species.name };
  };
  return { adventure, fx: adventure.fx, state, calls, catalog, sounds: context.window.WORDCRAFT_SOUND_CATALOG, content, rules, entity, nodes, world };
}

test('all 60 gameplay attacks dispatch their authored sounds once per phase, including charge aliases', async () => {
  const h = setup();
  const reached = new Set();
  for (const move of h.catalog.moves) {
    const start = h.calls.sound.length;
    const pending = h.adventure.playAttack(null, { moveId: move.id });
    h.fx.phase('telegraph');
    h.fx.phase('charge');
    h.fx.phase('release');
    h.fx.phase('release');
    h.fx.phase('impact');
    h.fx.phase('impact');
    h.fx.phase('settle');
    const cues = h.sounds.attackCues[move.pattern];
    assert.deepEqual(h.calls.sound.slice(start), [cues.telegraph, cues.release, cues.impact], move.id);
    h.calls.sound.slice(start).forEach(id => reached.add(id));
    h.fx.impact();
    h.fx.complete();
    await pending;
    assert.equal(h.adventure.lastAttack.preview, false, 'coverage comes from the actual gameplay cast path');
    h.fx.phase('impact');
    assert.equal(h.calls.sound.length, start + 3, 'no late cue after completion');
  }
  assert.equal(h.calls.sound.length, 180);
  assert.equal(reached.size, 46, '46 new effects are reached by real attack phases; four menu cues have separate gameplay hooks');
  assert.equal(h.state.combat.casts.reduce((total, count) => total + count, 0), 60);
});

test('stale phase callbacks cannot play sounds for a newer attack and phase guards reset for every cast', async () => {
  const h = setup();
  const first = h.adventure.playAttack(null, { moveId: 't1-01' });
  h.fx.phase('charge');
  h.fx.phase('telegraph');
  assert.deepEqual(h.calls.sound, ['breeze-bell']);
  const old = h.fx.sessions[0];
  h.fx.complete(); await first;
  const second = h.adventure.playAttack(null, { moveId: 't1-04' });
  h.fx.phase('release', old);
  assert.deepEqual(h.calls.sound, ['breeze-bell'], 'old move cannot borrow the current sound palette');
  h.fx.phase('telegraph'); h.fx.phase('charge');
  assert.deepEqual(h.calls.sound, ['breeze-bell', 'stitch-pull']);
  h.fx.complete(); await second;
  const third = h.adventure.playAttack(null, { moveId: 't1-04' });
  h.fx.phase('telegraph');
  assert.deepEqual(h.calls.sound, ['breeze-bell', 'stitch-pull', 'stitch-pull']);
  h.fx.complete(); await third;
});

test('an asynchronous presentation failure delivers an authorized impact exactly once before completion', async () => {
  for (const reason of ['error', 'render-error', 'context-lost']) {
    const h = setup(), order = [];
    const pending = h.adventure.playAttack(h.entity(3), {
      moveId: h.catalog.forTier(3)[0].id,
      onImpact: () => order.push('impact'), onComplete: detail => order.push('complete:' + detail.reason)
    });
    assert.equal(h.adventure.cinematic, true);
    assert.equal(h.state.combat.casts[2], 0);
    await Promise.resolve();
    h.fx.complete({ cancelled: true, reason });
    h.fx.complete({ cancelled: true, reason });
    h.fx.impact();
    assert.equal(await pending, false, reason);
    assert.deepEqual(order, ['impact', 'complete:' + reason]);
    assert.equal(h.state.combat.casts[2], 1);
    assert.equal(h.state.combat.discoveredMoves.length, 1);
    assert.equal(h.calls.save, 1);
    assert.equal(h.adventure.cinematic, false);
    assert.equal(h.adventure.lastAttack.impacted, true);
    assert.deepEqual(h.calls.busy, [true, false]);
  }
});

test('world-change and disposal cancel without a cast or a late impact', async () => {
  for (const reason of ['world-change', 'dispose']) {
    const h = setup();
    let impacts = 0, completions = 0;
    const pending = h.adventure.playAttack(h.entity(4), {
      onImpact: () => impacts++, onComplete: () => completions++
    });
    h.fx.complete({ cancelled: true, reason });
    assert.equal(await pending, false);
    // A stale callback must not resurrect an attack after the target world is gone.
    h.fx.impact();
    h.fx.complete({ cancelled: true, reason: 'error' });
    assert.equal(impacts, 0, reason);
    assert.equal(completions, 1, reason);
    assert.equal(h.calls.save, 0, reason);
    assert.deepEqual(plain(h.state.combat.casts), [0, 0, 0, 0]);
    assert.deepEqual(plain(h.state.combat.discoveredMoves), []);
    assert.equal(h.adventure.cinematic, false);
  }
});

test('preview presentation errors never invoke battle impact, save progress, or unlock a move', async () => {
  for (const playFailure of [null, 'before-session', 'after-error-completion']) {
    const h = setup({ playFailure });
    let impacts = 0, completions = 0;
    const before = plain(h.state);
    const pending = h.adventure.playAttack(h.entity(4), {
      preview: true, onImpact: () => impacts++, onComplete: () => completions++
    });
    if (!playFailure) h.fx.complete({ cancelled: true, reason: 'error' });
    await pending;
    assert.equal(impacts, 0, String(playFailure));
    assert.equal(completions, 1, String(playFailure));
    assert.equal(h.calls.save, 0, String(playFailure));
    assert.deepEqual(plain(h.state), before, String(playFailure));
    assert.equal(h.adventure.cinematic, false);
  }
});

test('synchronous presentation failure still credits one authorized non-preview attack', async () => {
  for (const playFailure of ['before-session', 'after-error-completion']) {
    const h = setup({ playFailure }), order = [];
    await h.adventure.playAttack(h.entity(3), {
      onImpact: () => order.push('impact'), onComplete: () => order.push('complete')
    });
    assert.deepEqual(order, ['impact', 'complete']);
    assert.equal(h.state.combat.casts[2], 1);
    assert.equal(h.calls.save, 1);
    assert.equal(h.calls.errors.length, 1, 'the presentation failure remains observable');
    assert.equal(h.adventure.cinematic, false);
  }
});

test('an unavailable preview move completes without invoking an impact fallback', async () => {
  const h = setup();
  let impacts = 0, completions = 0;
  const before = plain(h.state);
  assert.equal(await h.adventure.playAttack(h.entity(4), {
    preview: true, moveId: 'missing-move', onImpact: () => impacts++, onComplete: () => completions++
  }), false);
  assert.equal(impacts, 0);
  assert.equal(completions, 1);
  assert.equal(h.fx.sessions.length, 0);
  assert.equal(h.calls.save, 0);
  assert.deepEqual(plain(h.state), before);
});

test('duplicate impact and finish callbacks cannot double credit or terminate the next cinematic', async () => {
  const h = setup();
  let impacts = 0, completions = 0;
  const options = { onImpact: () => impacts++, onComplete: () => completions++ };
  const first = h.adventure.playAttack(h.entity(3), options);
  const oldSession = h.fx.sessions[0];
  h.fx.impact(oldSession);
  h.fx.impact(oldSession);
  h.fx.complete(undefined, oldSession);
  h.fx.complete(undefined, oldSession);
  assert.equal(await first, true);
  assert.equal(impacts, 1);
  assert.equal(completions, 1);
  const second = h.adventure.playAttack(h.entity(4), options);
  oldSession.onComplete({ cancelled: true, reason: 'error' });
  oldSession.onImpact({ phase: 'impact' });
  assert.equal(h.adventure.cinematic, true, 'old completion cannot unlock a new active attack');
  assert.equal(h.adventure.lastAttack.tier, 4);
  assert.equal(h.adventure.lastAttack.impacted, false, 'old impact cannot change the new attack journal');
  h.fx.impact();
  h.fx.complete();
  assert.equal(await second, true);
  assert.equal(impacts, 2);
  assert.equal(completions, 2);
  assert.equal(h.calls.save, 2);
  assert.deepEqual(plain(h.state.combat.casts), [0, 0, 1, 1]);
});

test('a second attack request during an active cinematic does not start or reward another attack', async () => {
  const h = setup();
  let rejectedImpact = 0, rejectedComplete = 0;
  const pending = h.adventure.playAttack(h.entity(3));
  assert.equal(await h.adventure.playAttack(h.entity(4), {
    onImpact: () => rejectedImpact++, onComplete: () => rejectedComplete++
  }), false);
  assert.equal(h.fx.sessions.length, 1);
  assert.equal(rejectedImpact, 0);
  assert.equal(rejectedComplete, 0);
  h.fx.impact();
  h.fx.complete();
  await pending;
  assert.deepEqual(plain(h.state.combat.casts), [0, 0, 1, 0]);
});

test('rapid correct-answer submissions award one learning result and one battle impact', async () => {
  const h = setup({ speechAvailable: false });
  const question = h.content.byTier[3][0];
  h.adventure.openLesson(h.entity(3), question);
  await h.adventure.readQuestion();
  assert.equal(h.adventure.lesson.speechError, true, 'visible questions remain usable when speech is unavailable');
  const initialSaves = h.calls.save;
  const first = h.adventure.answer(question.correctIndex);
  await h.adventure.answer(question.correctIndex);
  await h.adventure.answer(question.correctIndex);
  assert.equal(h.adventure.lesson.done, true);
  assert.equal(h.state.combat.correct, 1);
  assert.equal(h.state.combat.questions[question.id].correct, 1);
  assert.equal(h.state.combat.assisted, 0, 'unavailable speech is not a knowledge-answer penalty');
  assert.equal(h.state.score, 60);
  assert.equal(h.state.stars, 1);
  assert.equal(h.fx.sessions.length, 1);
  assert.equal(h.calls.battle.length, 0, 'a correct answer waits for the impact callback before applying battle damage');
  h.fx.impact();
  h.fx.impact();
  h.fx.complete();
  h.fx.complete();
  await first;
  await h.adventure.answer(question.correctIndex);
  assert.equal(h.calls.battle.length, 1);
  assert.equal(h.calls.result.length, 1);
  assert.equal(h.calls.save - initialSaves, 2, 'one learning save and one cast save');
  assert.equal(h.state.combat.correct, 1);
  assert.equal(h.state.score, 60);
  assert.equal(h.state.stars, 1);
  assert.equal(h.state.combat.casts[2], 1);
  assert.equal(h.calls.render, 2, 'one initial display and one completed display');
});

test('an incorrect answer creates no attack or reward and a later success records the help once', async () => {
  const h = setup();
  const question = h.content.byTier[4][0];
  h.adventure.openLesson(h.entity(4), question);
  const wrong = (question.correctIndex + 1) % 3;
  await h.adventure.answer(wrong);
  await h.adventure.answer(wrong);
  assert.equal(h.fx.sessions.length, 0);
  assert.equal(h.state.score, 0);
  assert.equal(h.state.stars, 0);
  assert.equal(h.state.combat.correct, 0);
  assert.equal(h.adventure.lesson.wrong, 2);
  assert.equal(h.adventure.lesson.hints, 1, 'the second wrong answer opens the actual help path');
  const pending = h.adventure.answer(question.correctIndex);
  h.fx.complete({ cancelled: true, reason: 'error' });
  await pending;
  const row = h.state.combat.questions[question.id];
  assert.equal(row.correct, 1);
  assert.equal(row.assisted, 1);
  assert.equal(row.wrong, 2);
  assert.equal(row.hints, 1);
  assert.equal(h.state.score, 80);
  assert.equal(h.state.stars, 1);
  assert.equal(h.calls.battle.length, 1, 'render recovery still delivers the already-authorized answer');
  assert.equal(h.state.combat.casts[3], 1);
});
