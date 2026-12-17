import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const threeSource = fs.readFileSync(new URL('../wordcraft/vendor/three.min.js', import.meta.url), 'utf8');
const fxSource = fs.readFileSync(new URL('../wordcraft/combat-fx.js', import.meta.url), 'utf8');

// These tests use the shipped Three.js implementation, including its actual
// InstancedMesh / BufferAttribute / camera classes, without needing a GPU.
function setup({ quality = 'high', software = false, reduced = false, options = {} } = {}) {
  const warnings = [];
  const context = { console: { log() {}, warn: (...args) => warnings.push(args.join(' ')), error: (...args) => warnings.push(args.join(' ')) } };
  context.window = context; context.self = context;
  context.matchMedia = () => ({ matches: false });
  vm.createContext(context);
  vm.runInContext(threeSource, context, { filename: 'three.min.js' });
  vm.runInContext(fxSource, context, { filename: 'combat-fx.js' });
  const T = context.THREE;
  const world = {
    scene: new T.Scene(), camera: new T.OrthographicCamera(-9, 9, 6, -6, .1, 180),
    hero: new T.Group(), entityViews: new Map(), player: { x: 0, z: 0 },
    quality, reducedMotion: reduced, renderer: { isSoftwareRenderer: software },
    _cameraTarget: { x: 1, z: -1 }
  };
  world.camera.position.set(9, 9, 12); world.camera.lookAt(2, 1, -1);
  world.camera.updateProjectionMatrix(); world.camera.updateMatrixWorld(true);
  const target = new T.Group(); target.position.set(4.2, 0, -1);
  world.scene.add(world.hero, target); world.entityViews.set('target', { group: target });
  const FX = context.WordcraftCombatFX;
  const fx = new FX(world, { overlay: false, ...options });
  return { context, T, FX, world, target, fx, warnings };
}

function fxGroups(world) { return world.scene.children.filter(child => child.userData.wordcraftCombatFX); }
function frameMatrices(fx) {
  return fx._session.meshes.map(mesh => [mesh.count, ...Array.from(mesh.instanceMatrix.array.slice(0, mesh.count * 16), n => Math.round(n * 100000) / 100000)]);
}
function cameraSnapshot(camera) {
  camera.updateMatrixWorld(true);
  return {
    position: camera.position.toArray(), quaternion: camera.quaternion.toArray(), up: camera.up.toArray(),
    zoom: camera.zoom, projection: Array.from(camera.projectionMatrix.elements), matrix: Array.from(camera.matrixWorld.elements)
  };
}
function checkFiniteFrame(fx, label) {
  const s = fx._session, d = fx.diagnostics();
  assert.ok(d.voxelCount > 0, label + ': no visible geometry');
  assert.ok(d.voxelCount <= d.budget, label + ': exceeds total voxel budget');
  assert.ok(d.meshCount <= 2, label + ': exceeds two scene batches');
  for (const mesh of s.meshes) {
    assert.ok(mesh.instanceColor, label + ': null instanceColor');
    assert.equal(mesh.instanceColor.count, mesh.instanceMatrix.count, label + ': attributes have different capacities');
    assert.ok(mesh.count <= mesh.instanceColor.count, label + ': instanceColor buffer underrun');
    assert.equal(mesh.geometry.type, 'BoxGeometry', label + ': Canvas fallback requires the shared box geometry');
    assert.ok(Array.from(mesh.instanceMatrix.array.slice(0, mesh.count * 16)).every(Number.isFinite), label + ': non-finite transform');
    assert.ok(Array.from(mesh.instanceColor.array.slice(0, mesh.count * 3)).every(Number.isFinite), label + ': non-finite colour');
  }
}

test('catalog has exactly 32 / 16 / 8 / 4 immutable, addressable original moves', () => {
  const { FX, fx } = setup();
  assert.equal(FX.moves.length, 60);
  assert.deepEqual(Array.from(FX.tiers, tier => tier.moves.length), [32, 16, 8, 4]);
  assert.equal(new Set(FX.moves.map(move => move.id)).size, 60);
  assert.equal(new Set(FX.moves.map(move => move.signature)).size, 60);
  assert.equal(new Set(FX.moves.map(move => move.pattern)).size, 60);
  for (const [index, expected] of [32, 16, 8, 4].entries()) {
    const moves = FX.forTier(index + 1);
    assert.equal(moves.length, expected);
    assert.ok(Object.isFrozen(moves));
    moves.forEach((move, n) => {
      assert.equal(move.id, `t${index + 1}-${String(n + 1).padStart(2, '0')}`);
      assert.equal(FX.getMove(move.id), move);
      assert.ok(Object.isFrozen(move) && Object.isFrozen(move.rhythm) && Object.isFrozen(move.palette));
      assert.ok(move.name.length > 2 && move.description.length > 10);
      assert.equal(move.duration, [1.3, 2, 3, 4][index]);
    });
  }
  assert.equal(FX.getMove('missing'), null);
  assert.throws(() => fx.play({ moveId: 'missing' }), /Unknown Wordcraft move/);
  assert.throws(() => fx.play({ tier: 0 }), /tier must be/);
  assert.equal(fx.active, false);
});

test('all 60 moves have different sampled geometry and motion, independently of names and colours', () => {
  const { FX, fx, world, warnings } = setup();
  const fingerprints = new Map();
  for (const move of FX.moves) {
    fx.play({ moveId: move.id, targetId: 'target', preview: true });
    let previous = 0;
    const frames = [];
    for (const progress of [.29, .44, .59, .74]) {
      fx.update((progress - previous) * move.duration); previous = progress;
      checkFiniteFrame(fx, move.id);
      // Only geometry matrices/counts enter this signature, never palette,
      // catalogue strings, move IDs or hand-authored signature metadata.
      frames.push(frameMatrices(fx));
    }
    const fingerprint = createHash('sha256').update(JSON.stringify(frames)).digest('hex');
    assert.equal(fingerprints.has(fingerprint), false, move.id + ' duplicates ' + fingerprints.get(fingerprint));
    fingerprints.set(fingerprint, move.id);
    fx.update(move.duration);
    assert.equal(fx.active, false);
    assert.equal(fxGroups(world).length, 0);
    assert.equal(fx.diagnostics().liveResources, 0);
  }
  assert.equal(fingerprints.size, 60);
  assert.deepEqual(warnings, [], 'actual bundled Three.js should not warn about unsupported material properties');
});

test('all moves stay renderable within the low-quality and Canvas budgets', () => {
  for (const config of [{ quality: 'low', budget: 192 }, { software: true, budget: 72 }]) {
    const { FX, fx, world } = setup(config);
    for (const move of FX.moves) {
      fx.play({ moveId: move.id, targetId: 'target' });
      assert.equal(fx.diagnostics().budget, config.budget);
      fx.update(move.duration * .43);
      checkFiniteFrame(fx, move.id);
      fx.update(move.duration * .34);
      checkFiniteFrame(fx, move.id + ' impact');
      fx.skip();
      assert.equal(fxGroups(world).length, 0);
      assert.equal(fx.diagnostics().liveResources, 0);
    }
  }
});

test('a normal play emits ordered phase events and exactly one impact, including a long suspended frame', () => {
  for (const step of [.05, 10]) {
    const phases = [], impacts = [], completions = [];
    const { fx, world } = setup({ options: { onPhase: event => phases.push(event.phase) } });
    fx.play({ moveId: 't3-02', targetId: 'target', onImpact: event => impacts.push(event), onComplete: event => completions.push(event) });
    for (let i = 0; i < 100 && fx.active; i++) fx.update(step);
    assert.deepEqual(phases, ['telegraph', 'release', 'impact', 'settle']);
    assert.equal(impacts.length, 1); assert.equal(completions.length, 1);
    assert.equal(impacts[0].targetId, 'target'); assert.equal(impacts[0].tier, 3);
    assert.equal(impacts[0].impactFired, true); assert.equal(impacts[0].impactDelivered, true);
    assert.equal(completions[0].cancelled, false); assert.equal(completions[0].reason, 'complete');
    assert.equal(fx.diagnostics().liveResources, 0); assert.equal(fxGroups(world).length, 0);
  }
});

test('skip is idempotent before and after impact, and a cancelled move does not manufacture an impact', () => {
  const { fx } = setup();
  let impacts = 0, completes = 0;
  const spec = { moveId: 't4-04', targetId: 'target', onImpact: () => impacts++, onComplete: () => completes++ };
  fx.play(spec); assert.equal(fx.skip(), true); assert.equal(fx.skip(), false);
  fx.update(10); assert.equal(impacts, 1); assert.equal(completes, 1);
  fx.play(spec); fx.update(3); assert.equal(impacts, 2);
  fx.skip(); fx.skip(); assert.equal(impacts, 2); assert.equal(completes, 2);
  fx.play(spec); assert.equal(fx.cancel('world-change'), true); assert.equal(fx.cancel(), false);
  fx.update(10); assert.equal(impacts, 2); assert.equal(completes, 3);
  assert.equal(fx.diagnostics().reason, 'world-change');
  fx.play(spec); fx.update(3); fx.cancel(); assert.equal(impacts, 3); assert.equal(completes, 4);
  assert.equal(fx.diagnostics().liveResources, 0);
});

test('every tier is available in preview, but preview never invokes the damage/reward callback', () => {
  const { FX, fx } = setup();
  let damage = 0, complete = 0;
  for (const tier of FX.tiers) {
    fx.play({ tier: tier.tier, targetId: 'target', preview: true, onImpact: () => damage++, onComplete: event => { assert.equal(event.preview, true); complete++; } });
    fx.update(.5);
    fx.skip();
    assert.equal(fx.diagnostics().impactFired, true);
    assert.equal(fx.diagnostics().impactDelivered, false);
  }
  assert.equal(damage, 0); assert.equal(complete, 4);
});

test('cleanup disposes all five owned GPU resources once and never touches world geometry or materials', () => {
  const { fx, T, world } = setup();
  const originalGeometry = new T.BoxGeometry(), originalMaterial = new T.MeshBasicMaterial();
  const original = new T.Mesh(originalGeometry, originalMaterial); world.scene.add(original);
  let worldDisposals = 0;
  originalGeometry.addEventListener('dispose', () => worldDisposals++);
  originalMaterial.addEventListener('dispose', () => worldDisposals++);
  const baseline = world.scene.children.slice();
  for (const finish of ['complete', 'skip', 'cancel', 'replace', 'dispose']) {
    fx.play({ moveId: 't3-08', targetId: 'target' });
    const resources = Array.from(fx._session.resources), disposals = resources.map(() => 0);
    assert.equal(resources.length, 5);
    resources.forEach((resource, i) => resource.addEventListener('dispose', () => disposals[i]++));
    assert.equal(fx._session.meshes[0].geometry, fx._session.meshes[1].geometry);
    if (finish === 'complete') fx.update(10);
    else if (finish === 'replace') { fx.play({ moveId: 't1-04' }); fx.cancel(); }
    else fx[finish]();
    assert.deepEqual(disposals, [1, 1, 1, 1, 1], finish);
    assert.equal(fx.diagnostics().liveResources, 0, finish);
    assert.deepEqual(world.scene.children, baseline, finish);
  }
  assert.equal(worldDisposals, 0);
  fx.dispose(); assert.throws(() => fx.play({ tier: 1 }), /disposed/);
});

test('camera movement is limited to tiers 3–4 and its pose/projection are restored on every exit', () => {
  for (const tier of [1, 2, 3, 4]) for (const finish of ['complete', 'skip', 'cancel']) {
    const { fx, world } = setup();
    const before = cameraSnapshot(world.camera), target = { ...world._cameraTarget };
    fx.play({ tier, targetId: 'target' }); fx.update(fx.diagnostics().duration * .45);
    if (tier >= 3) assert.notDeepEqual(cameraSnapshot(world.camera), before, 'cinematic should be observable');
    else assert.deepEqual(cameraSnapshot(world.camera), before, 'short moves must not move the camera');
    if (finish === 'complete') fx.update(10); else fx[finish]();
    assert.deepEqual(cameraSnapshot(world.camera), before, `tier ${tier} ${finish}`);
    assert.deepEqual(world._cameraTarget, target);
  }
});

test('a viewport resize keeps its new frustum while cinematic zoom is removed', () => {
  const { fx, world } = setup();
  const before = cameraSnapshot(world.camera);
  fx.play({ tier: 4, targetId: 'target' }); fx.update(1.5);
  world.camera.left = -12; world.camera.right = 12;
  world.camera.updateProjectionMatrix();
  fx.skip();
  assert.equal(world.camera.left, -12); assert.equal(world.camera.right, 12);
  assert.equal(world.camera.zoom, before.zoom);
  assert.deepEqual(world.camera.position.toArray(), before.position);
  assert.deepEqual(world.camera.quaternion.toArray(), before.quaternion);
  assert.notDeepEqual(Array.from(world.camera.projectionMatrix.elements), before.projection);
});

test('reduced motion is a short stationary equivalent with no camera travel and a 24-voxel ceiling', () => {
  const { fx, world } = setup({ reduced: true });
  const before = cameraSnapshot(world.camera); let impacts = 0;
  for (const tier of [1, 2, 3, 4]) {
    fx.play({ tier, targetId: 'target', onImpact: () => impacts++ });
    assert.equal(fx.diagnostics().duration, .58);
    fx.update(.17); const first = frameMatrices(fx);
    fx.update(.15); assert.deepEqual(frameMatrices(fx), first, 'only opacity should change');
    checkFiniteFrame(fx, 'reduced');
    assert.ok(fx.diagnostics().voxelCount <= 24);
    assert.deepEqual(cameraSnapshot(world.camera), before);
    fx.update(1); assert.equal(fx.diagnostics().mode, 'reduced');
  }
  assert.equal(impacts, 4); assert.equal(fx.diagnostics().liveResources, 0);
});

test('changing the system reduced-motion preference mid-scene restores camera and shortens remaining playback', () => {
  const { fx, context, world } = setup();
  const before = cameraSnapshot(world.camera); let impact = 0;
  fx.play({ tier: 4, targetId: 'target', onImpact: () => impact++ }); fx.update(1);
  context.matchMedia = () => ({ matches: true });
  fx.update(.01);
  assert.equal(fx.diagnostics().mode, 'reduced');
  assert.ok(fx.diagnostics().duration <= 1.45);
  assert.deepEqual(cameraSnapshot(world.camera), before);
  fx.update(.5); assert.equal(fx.active, false); assert.equal(impact, 1);
});

test('software mode never moves the camera, preserves RGB colours, and owns no textures', () => {
  const { fx, world } = setup({ software: true });
  const before = cameraSnapshot(world.camera);
  const move = fx.play({ tier: 4, targetId: 'target' }); fx.update(2);
  const s = fx._session;
  assert.equal(s.budget, 72);
  assert.deepEqual(cameraSnapshot(world.camera), before);
  for (const mesh of s.meshes) {
    assert.equal(mesh.material.map, null);
    if (mesh.count) {
      const colour = new fx.T.Color(); mesh.getColorAt(0, colour);
      assert.ok(move.palette.some(hex => Math.abs(new fx.T.Color(hex).r - colour.r) < 1e-6), 'Canvas colours must stay in sRGB');
    }
  }
  fx.cancel(); assert.equal(fx.diagnostics().liveResources, 0);
});

test('target removal, invalid time steps, and an unavailable world cannot leave an active scene behind', () => {
  const { fx, world } = setup(); let impacts = 0, result;
  fx.play({ tier: 3, targetId: 'target', onImpact: () => impacts++, onComplete: event => { result = event; } });
  fx.update(NaN); fx.update(-2); fx.update(Infinity); assert.equal(fx.diagnostics().elapsed, 0);
  world.entityViews.clear(); fx.update(.7); checkFiniteFrame(fx, 'removed target');
  world._contextLost = true; fx.update(.01);
  assert.equal(fx.active, false); assert.equal(result.cancelled, true);
  assert.equal(result.reason, 'world-unavailable'); assert.equal(impacts, 0);
  assert.equal(fxGroups(world).length, 0); assert.equal(fx.diagnostics().liveResources, 0);
});

test('completion and phase callbacks may synchronously replace a move without leaks or duplicate impacts', () => {
  const { fx, world } = setup(); let impacts = 0, outerResult;
  fx.play({ moveId: 't1-01', onComplete: () => fx.play({ moveId: 't2-01', onImpact: () => impacts++ }) });
  fx.play({ moveId: 't4-01', onComplete: event => { outerResult = event; } });
  assert.equal(fx.diagnostics().moveId, 't2-01', 'the newer callback request must survive');
  assert.equal(outerResult.reason, 'superseded'); assert.equal(outerResult.cancelled, true);
  assert.equal(fxGroups(world).length, 1);
  fx.update(10); assert.equal(impacts, 1); assert.equal(fx.diagnostics().liveResources, 0);
  fx.options.onPhase = event => { if (event.phase === 'impact') fx.skip(); };
  fx.play({ tier: 4, onImpact: () => impacts++ }); fx.update(3);
  assert.equal(impacts, 2); assert.equal(fxGroups(world).length, 0); assert.equal(fx.diagnostics().liveResources, 0);
});

test('errors in presentation callbacks clean up and surface cancellation without manufacturing damage', () => {
  let result, impacts = 0;
  const { fx, world } = setup({ options: { onPhase: event => { if (event.phase === 'release') throw new Error('presentation failed'); } } });
  fx.play({ tier: 4, onImpact: () => impacts++, onComplete: event => { result = event; } });
  const before = cameraSnapshot(world.camera);
  assert.throws(() => fx.update(1), /presentation failed/);
  assert.equal(impacts, 0); assert.equal(result.cancelled, true); assert.equal(result.reason, 'error');
  assert.equal(fx.active, false); assert.equal(fxGroups(world).length, 0);
  assert.equal(fx.diagnostics().liveResources, 0); assert.deepEqual(cameraSnapshot(world.camera), before);
});

test('cutscenes request one initial shadow refresh and preserve a caller-requested impact refresh', () => {
  const { fx, world } = setup();
  const map = world.renderer.shadowMap = { enabled: true, autoUpdate: true, needsUpdate: false };
  fx.play({ tier: 4, onImpact: () => { map.needsUpdate = true; } });
  assert.equal(map.enabled, true); assert.equal(map.autoUpdate, false); assert.equal(map.needsUpdate, true);
  // The renderer consumes the initial request. Subsequent frames must reuse
  // it; this test observes the flags rather than substituting a fake GPU.
  map.needsUpdate = false;
  for (let i = 0; i < 8; i++) {
    fx.update(.25);
    assert.equal(map.autoUpdate, false); assert.equal(map.needsUpdate, false);
  }
  fx.update(.7);
  assert.equal(map.autoUpdate, false); assert.equal(map.needsUpdate, true, 'caller can refresh after the actual hit');
  map.needsUpdate = false; fx.update(.3);
  assert.equal(map.needsUpdate, false, 'the effect does not repeatedly re-request the hit refresh');
  fx.update(2);
  assert.equal(map.autoUpdate, true); assert.equal(map.needsUpdate, true, 'normal gameplay resumes with a refreshed map');
});

test('every exit restores the original shadow update policy before completion callbacks', () => {
  for (const original of [true, false]) {
    for (const exit of ['complete', 'skip', 'cancel', 'dispose', 'error-play', 'error-update', 'context-loss']) {
      const { fx, world } = setup();
      const map = world.renderer.shadowMap = { enabled: true, autoUpdate: original, needsUpdate: false };
      const observed = [];
      const spec = { tier: 3, onComplete: result => observed.push({ autoUpdate: map.autoUpdate, needsUpdate: map.needsUpdate, reason: result.reason }) };
      if (exit.startsWith('error')) fx.options.onPhase = event => {
        if (event.phase === (exit === 'error-play' ? 'telegraph' : 'release')) throw new Error('shadow lifecycle error');
      };
      if (exit === 'error-play') assert.throws(() => fx.play(spec), /shadow lifecycle error/);
      else {
        fx.play(spec); map.needsUpdate = false;
        if (exit === 'complete') fx.update(10);
        else if (exit === 'error-update') assert.throws(() => fx.update(1), /shadow lifecycle error/);
        else if (exit === 'context-loss') { world._contextLost = true; fx.update(.1); }
        else fx[exit]();
      }
      assert.equal(map.enabled, true, exit);
      assert.equal(map.autoUpdate, original, exit + ' must preserve manual-update policy too');
      assert.equal(map.needsUpdate, true, exit);
      assert.equal(observed.length, 1, exit);
      assert.equal(observed[0].autoUpdate, original, exit + ' restores before callback');
      assert.equal(observed[0].needsUpdate, true, exit + ' refreshes before callback');
      assert.equal(fx.active, false, exit); assert.equal(fx.diagnostics().liveResources, 0, exit);
      // Repeated terminal calls must not alter a restored caller-owned map.
      map.needsUpdate = false; fx.skip(); fx.cancel(); fx.dispose();
      assert.equal(map.autoUpdate, original, exit); assert.equal(map.needsUpdate, false, exit);
    }
  }
});

test('absent, disabled and Canvas shadow maps are left untouched', () => {
  for (const config of [
    {}, { shadowMap: null },
    { shadowMap: { enabled: false, autoUpdate: true, needsUpdate: false } },
    { shadowMap: { enabled: false, autoUpdate: false, needsUpdate: true } },
    { software: true, shadowMap: { enabled: true, autoUpdate: true, needsUpdate: false } }
  ]) {
    const { fx, world } = setup({ software: config.software });
    if ('shadowMap' in config) world.renderer.shadowMap = { ...config.shadowMap };
    if (config.shadowMap === null) world.renderer.shadowMap = null;
    const before = JSON.stringify(world.renderer);
    fx.play({ tier: 4 }); fx.update(1); fx.skip(); fx.dispose();
    assert.equal(JSON.stringify(world.renderer), before);
  }
});

test('shadow reuse restores after allocation failure without retaining owned resources', () => {
  const { fx, world } = setup();
  const map = world.renderer.shadowMap = { enabled: true, autoUpdate: true, needsUpdate: false };
  const allocate = fx._makeResources;
  fx._makeResources = function (session) { allocate.call(this, session); throw new Error('allocation interrupted'); };
  assert.throws(() => fx.play({ tier: 4 }), /allocation interrupted/);
  assert.equal(map.autoUpdate, true); assert.equal(map.needsUpdate, true);
  assert.equal(fx.diagnostics().liveResources, 0); assert.equal(fxGroups(world).length, 0);
});

test('replacement and reentrant completion keep each shadow snapshot owned by its own cutscene', () => {
  const { fx, world } = setup();
  const map = world.renderer.shadowMap = { enabled: true, autoUpdate: true, needsUpdate: false };
  const observed = [];
  fx.play({ tier: 1, onComplete: () => {
    observed.push(map.autoUpdate);
    fx.play({ tier: 2, onComplete: () => observed.push(map.autoUpdate) });
  } });
  fx.play({ tier: 4 });
  assert.deepEqual(observed, [true]);
  assert.equal(fx.diagnostics().tier, 2); assert.equal(map.autoUpdate, false);
  fx.update(10);
  assert.deepEqual(observed, [true, true]);
  assert.equal(map.autoUpdate, true); assert.equal(map.needsUpdate, true);
  assert.equal(fx.diagnostics().liveResources, 0);
});

test('disabling shadows mid-cutscene is respected on exit', () => {
  const { fx, world } = setup();
  const map = world.renderer.shadowMap = { enabled: true, autoUpdate: false, needsUpdate: false };
  fx.play({ tier: 3 }); map.enabled = false;
  fx.skip();
  assert.equal(map.enabled, false); assert.equal(map.autoUpdate, false); assert.equal(map.needsUpdate, true);
});

class Element {
  constructor(tag) { this.tagName = tag; this.children = []; this.dataset = {}; this.attributes = {}; this.listeners = new Map(); this.style = { setProperty(key, value) { this[key] = value; } }; }
  setAttribute(key, value) { this.attributes[key] = value; }
  appendChild(child) { this.children.push(child); child.parentNode = this; return child; }
  removeChild(child) { this.children.splice(this.children.indexOf(child), 1); child.parentNode = null; }
  addEventListener(type, callback) { this.listeners.set(type, callback); }
  removeEventListener(type) { this.listeners.delete(type); }
}

test('the accessible overlay does not steal focus, supports Skip, and removes its own listeners on dispose', () => {
  const body = new Element('body'), focused = new Element('button'), document = new Element('document');
  document.body = body; document.activeElement = focused;
  document.createElement = tag => new Element(tag);
  const { fx } = setup({ options: { overlay: true, document } }); let impacts = 0;
  assert.equal(body.children.length, 1); assert.equal(fx._overlay.hidden, true);
  assert.equal(document.listeners.size, 0, 'Escape is owned by the parent unless explicitly requested');
  fx.play({ tier: 4, onImpact: () => impacts++ });
  assert.equal(document.activeElement, focused);
  assert.equal(fx._title.attributes.role, 'status'); assert.equal(fx._title.attributes['aria-live'], 'polite');
  assert.equal(fx._overlay.hidden, false); assert.ok(fx._skip.attributes['aria-label'].includes(fx._title.textContent));
  const button = fx._skip; button.listeners.get('click')({ stopPropagation() {} });
  fx.skip(); assert.equal(impacts, 1); assert.equal(fx._overlay.hidden, true);
  fx.dispose(); assert.equal(body.children.length, 0); assert.equal(button.listeners.size, 0);
  assert.equal(document.activeElement, focused);
});
