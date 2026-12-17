import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = name => fs.readFileSync(new URL('../wordcraft/' + name, import.meta.url), 'utf8');
const scripts = ['vendor/three.min.js', 'software-renderer.js', 'combat-fx.js', 'world.js'].map(name => [name, source(name)]);

function eventTarget() {
  const handlers = new Map();
  return {
    addEventListener(type, fn) { if (!handlers.has(type)) handlers.set(type, new Set()); handlers.get(type).add(fn); },
    removeEventListener(type, fn) { handlers.get(type)?.delete(fn); },
    dispatch(type, event = {}) { for (const fn of handlers.get(type) || []) fn(event); }
  };
}

// Exercise the actual world, actor instances, mutations and FX with the bundled
// Three.js. Only the GPU sink and browser scheduling are replaced. The Canvas
// case below uses the shipped software renderer, including its real throttle.
function setup({ software = false } = {}) {
  let now = 0, nextFrame = 0;
  const frames = new Map(), warnings = [];
  function canvas() {
    const element = Object.assign(eventTarget(), { style: {}, setAttribute() {}, remove() {}, painted: false, paints: 0 });
    let width = 1, height = 1;
    Object.defineProperties(element, {
      width: { get: () => width, set(value) { width = value; element.painted = false; } },
      height: { get: () => height, set(value) { height = value; element.painted = false; } }
    });
    const ctx = { fillRect() { element.painted = true; element.paints++; }, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {} };
    element.getContext = kind => kind === '2d' ? ctx : null;
    element.getBoundingClientRect = () => ({ left: 0, top: 0, width, height });
    return element;
  }
  const document = Object.assign(eventTarget(), { hidden: false, createElement: canvas });
  const context = Object.assign(eventTarget(), {
    document, innerWidth: 800, innerHeight: 600, devicePixelRatio: 1,
    console: { log() {}, warn: (...args) => warnings.push(args.join(' ')), error: (...args) => warnings.push(args.join(' ')) },
    performance: { now: () => now },
    requestAnimationFrame(fn) { frames.set(++nextFrame, fn); return nextFrame; },
    cancelAnimationFrame(id) { frames.delete(id); },
    matchMedia: () => ({ matches: false })
  });
  context.window = context; context.self = context;
  vm.createContext(context);
  for (const [name, script] of scripts) vm.runInContext(script, context, { filename: name });
  class Renderer {
    constructor() {
      if (software) throw new Error('Use the actual Canvas renderer');
      this.domElement = canvas(); this.shadowMap = { enabled: false, autoUpdate: true, needsUpdate: false };
      this.info = { render: { calls: 0, triangles: 0 }, memory: {} };
      this.frames = 0;
    }
    setPixelRatio(ratio) { this.ratio = ratio; }
    setSize(width, height) { this.domElement.width = width; this.domElement.height = height; }
    render(scene, camera) { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); this.frames++; this.domElement.painted = true; }
    dispose() {}
  }
  context.THREE.WebGLRenderer = Renderer;
  const container = { clientWidth: 800, clientHeight: 600, appendChild() {} };
  const world = new context.WordcraftWorld(container, { onError() {} });
  const calls = {};
  for (const name of ['_updateMovement', '_updateActors', '_updateAmbient', '_updateEffects', '_syncActorInstances', '_updateCamera']) {
    const original = world[name]; calls[name] = [];
    world[name] = function (...args) { calls[name].push(args); return original.apply(this, args); };
  }
  const tick = time => {
    now = time;
    const pending = [...frames.values()]; frames.clear();
    pending.forEach(fn => fn(now));
  };
  const fx = new context.WordcraftCombatFX(world, { overlay: false }); world.combatFX = fx;
  return { context, world, fx, tick, container, calls, warnings };
}

const cameraState = camera => JSON.stringify({ position: camera.position.toArray(), quaternion: camera.quaternion.toArray(), zoom: camera.zoom });

test('a paused world paints one still, then performs no repeated scene or animation work', () => {
  const { world, tick, calls, warnings } = setup();
  tick(1000);
  assert.equal(world.renderer.frames, 1);
  const before = JSON.stringify(calls), age = world._age;
  for (let frame = 1; frame <= 120; frame++) tick(1000 + frame * 16);
  assert.equal(world.renderer.frames, 1, 'Menus must not keep issuing expensive GPU draws');
  assert.equal(JSON.stringify(calls), before, 'A cached still must also avoid actor/particle/matrix work');
  assert.equal(world._age, age);
  assert.equal(calls._updateAmbient.length, 0, 'Pausing must not create fresh ambient particles');
  assert.deepEqual(warnings, []);
  world.dispose();
});

test('pause paints the final view; resume moves with a fresh step rather than accumulated paused time', () => {
  const { world, tick, calls } = setup();
  world.start(); world.setMove(1, 0); tick(1000); tick(1016);
  world.targetMarker.visible = true;
  world.setPaused(true); tick(1032);
  const rendered = world.renderer.frames, age = world._age, cooldown = world._encounterCooldown;
  assert.equal(world.targetMarker.visible, false);
  tick(60000); tick(120000);
  assert.equal(world.renderer.frames, rendered);
  assert.equal(world._age, age);
  assert.equal(world._encounterCooldown, cooldown);
  world.setPaused(false); world.setMove(1, 0); tick(240000);
  assert.equal(world.renderer.frames, rendered + 1);
  assert.equal(calls._updateMovement.at(-1)[0], 1 / 60);
  assert.ok(world._age - age < .02, 'The first resumed physics step is not a long jump');
  world.dispose();
});

test('real cinematic FX bypasses the paused cache, receives wall time, and leaves a restored still', () => {
  const { world, fx, tick } = setup();
  tick(1000); tick(60000);
  const camera = cameraState(world.camera), age = world._age;
  let impacts = 0, completed = 0;
  fx.play({ moveId: 't4-01', onImpact: () => impacts++, onComplete: () => completed++ });
  tick(60016); tick(62516);
  assert.ok(fx.diagnostics().elapsed > 2.5, 'Cinematic elapsed must not be capped to the .05 physics step');
  assert.equal(fx.active, true);
  tick(65016);
  assert.equal(fx.active, false);
  assert.equal(impacts, 1); assert.equal(completed, 1);
  assert.ok(world._age - age < .12, 'Physics stays bounded while cinematic time uses full frame intervals');
  assert.equal(fx.diagnostics().liveResources, 0);
  tick(65032);
  const rendered = world.renderer.frames;
  assert.equal(cameraState(world.camera), camera, 'Paused cleanup must preserve the exact restored FX camera');
  tick(65048); tick(80000);
  assert.equal(world.renderer.frames, rendered);
  world.dispose();
});

test('tiers 1 and 2 keep an unsettled follow camera fixed throughout a paused preview', () => {
  for (const moveId of ['t1-01', 't2-01']) {
    const { world, fx, tick } = setup();
    world.start(); world.setMove(1, 0); tick(1000);
    // Pause immediately after a real movement step, before camera smoothing
    // reaches the player's new position. A fully settled fixture hides drift.
    world.setPaused(true); tick(1016);
    const target = JSON.stringify(world._cameraTarget), camera = cameraState(world.camera);
    assert.ok(Math.abs(world.player.x * .72 - world._cameraTarget.x) > .0001);
    fx.play({ moveId, preview: true });
    tick(1032); tick(1216);
    assert.equal(fx.active, true);
    assert.equal(cameraState(world.camera), camera, moveId + ' must not resume normal follow during FX');
    assert.equal(JSON.stringify(world._cameraTarget), target, moveId + ' must not advance the follow target');
    tick(4000); tick(4016);
    assert.equal(fx.active, false);
    assert.equal(cameraState(world.camera), camera, moveId + ' must keep the same camera after cleanup');
    assert.equal(JSON.stringify(world._cameraTarget), target);
    world.dispose();
  }
});

test('skipping or cancelling between RAFs repaints removed preview geometry exactly once', () => {
  for (const method of ['skip', 'cancel']) {
    const { world, fx, tick } = setup();
    tick(1000);
    const camera = cameraState(world.camera);
    fx.play({ moveId: 't3-03', preview: true }); tick(1200);
    const during = world.renderer.frames;
    fx[method]();
    tick(1216);
    assert.equal(world.renderer.frames, during + 1, method + ' must clear the last cinematic image');
    assert.equal(cameraState(world.camera), camera);
    assert.equal(world.scene.children.some(child => child.userData.wordcraftCombatFX), false);
    tick(1232); tick(1248);
    assert.equal(world.renderer.frames, during + 1);
    world.dispose();
  }
});

test('visual changes redraw a paused world once, including quality, biome, equipment and builds', () => {
  const { world, tick, container } = setup();
  let time = 1000; tick(time);
  const cases = [
    ['resize', () => { container.clientWidth = 500; world._resize(); }],
    ['quality', () => world.setQuality('low')],
    ['reduced motion', () => world.setReducedMotion(true)],
    ['equipment', () => world.setEquipment({ weaponTier: 4, petTier: 3 })],
    ['biome', () => world.setBiome(2)],
    ['restore builds', () => world.restoreBuilds([{ x: -4, y: 1, z: 5, type: 'stone' }])],
    ['new block', () => world.build('wood')],
    ['boss spawn', () => world.spawnBoss()],
    ['battle hit', () => world.hit(world.nearestMonster().id, 1)],
    ['celebration', () => world.celebrate('craft')],
    ['rotation', () => world.rotate(.3)],
    ['zoom', () => world.zoom(-1)]
  ];
  for (const [label, change] of cases) {
    const before = world.renderer.frames;
    change(); tick(time += 16);
    assert.equal(world.renderer.frames, before + 1, label + ' needs a fresh visible still');
    tick(time += 16); tick(time += 16);
    assert.equal(world.renderer.frames, before + 1, label + ' must return to the cached still');
  }
  const before = world.renderer.frames;
  world.setEquipment({ weaponTier: 4, petTier: 3 }); world.setReducedMotion(true); world.setPaused(true);
  tick(time += 16);
  assert.equal(world.renderer.frames, before, 'Unchanged settings must not restart rendering');
  world.dispose();
});

test('visibility and context restoration redraw paused scenes without advancing hidden time', () => {
  const { world, fx, tick, context } = setup();
  tick(1000);
  context.document.hidden = true; context.document.dispatch('visibilitychange'); tick(2000);
  assert.equal(world.renderer.frames, 1);
  context.document.hidden = false; context.document.dispatch('visibilitychange'); tick(50000);
  assert.equal(world.renderer.frames, 2); assert.equal(world._age, 0);
  fx.play({ moveId: 't4-04', preview: true }); tick(50016);
  world.renderer.domElement.dispatch('webglcontextlost', { preventDefault() {} });
  assert.equal(fx.active, false);
  const before = world.renderer.frames;
  tick(60000); assert.equal(world.renderer.frames, before);
  world.renderer.domElement.dispatch('webglcontextrestored'); tick(120000);
  assert.equal(world.renderer.frames, before + 1);
  tick(120016); assert.equal(world.renderer.frames, before + 1);
  world.dispose(); tick(120032); assert.equal(world.renderer.frames, before + 1);
});

test('the actual Canvas renderer repaints a resized paused canvas inside its normal 38ms throttle', () => {
  const { world, tick, container } = setup({ software: true });
  tick(1000);
  const canvas = world.renderer.domElement;
  assert.equal(canvas.painted, true);
  assert.equal(world.renderer._lastRender, 1000);
  container.clientWidth = 500; container.clientHeight = 700; world._resize();
  assert.equal(canvas.painted, false, 'Changing canvas size really clears its bitmap');
  tick(1001);
  assert.equal(canvas.painted, true, 'The only pending still must not be discarded by the fallback throttle');
  assert.equal(world.renderer._lastRender, 1001);
  assert.equal(canvas.width, 500); assert.equal(canvas.height, 700);
  const paints = canvas.paints;
  tick(1017); tick(1033); tick(1049);
  assert.equal(canvas.paints, paints);
  world.dispose();
});
