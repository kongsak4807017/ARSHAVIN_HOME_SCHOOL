/* ARSHAVIN WORDCRAFT — procedural, touch-first world. Three.js r128. */
/* Simulation records are plain objects. All meshes live in the view maps. */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const PALETTES = [
    { sky: 0x86ccec, fog: 0xb9decd, grass: 0x64b648, grass2: 0x8acb53, soil: 0x8b6542, stone: 0x939d8b, leaf: 0x347b3f, leaf2: 0x64a744, water: 0x31a7bd, accent: 0xffd869, flower: 0xef96b7, path: 0xddc89a, crystal: 0x83eee6 },
    { sky: 0x849ccb, fog: 0xb0b5d9, grass: 0x7886a6, grass2: 0x969cba, soil: 0x655471, stone: 0x8c7caf, leaf: 0x586091, leaf2: 0x9181bd, water: 0x479fae, accent: 0xa0f6e2, flower: 0xf6a9dc, path: 0xc1b4c8, crystal: 0xaefbf2 },
    { sky: 0xa4d1ee, fog: 0xd0e5ee, grass: 0xe4eef0, grass2: 0xfafaf0, soil: 0x74828e, stone: 0x9aaeb9, leaf: 0x326b6a, leaf2: 0xe5f1ed, water: 0x6bb8d4, accent: 0xffd88d, flower: 0xb1dbec, path: 0xc1d1d8, crystal: 0xa9f3ff },
    { sky: 0xefc78d, fog: 0xecc598, grass: 0xdcb674, grass2: 0xf0cd8d, soil: 0xad643e, stone: 0xa75d48, leaf: 0x607d39, leaf2: 0x90a54c, water: 0x48b6aa, accent: 0xffd16a, flower: 0xefac68, path: 0xf1d69a, crystal: 0xffb269 }
  ];
  const SHAPES = ['slime', 'bat', 'mushroom', 'beetle', 'golem', 'dragon'];
  const FALLBACK_NAMES = ['เจ้าวุ้นเด้ง', 'ค้างคาวจิ๋ว', 'เห็ดจอมซน', 'ด้วงเกราะกลม', 'โกเลมหิน', 'มังกรน้อย'];
  const BLOCK_COLORS = { wood: 0xbd8c5b, stone: 0xa0afb6, crystal: 0x70dce3, grass: 0x8bc76c, gold: 0xf1c65c, brick: 0xcc8877, leaves: 0x6faf72 };

  function rng(seed) {
    let n = seed >>> 0;
    return function () { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
  }

  class WordcraftWorld {
    constructor(container, callbacks) {
      this.container = container;
      this.callbacks = callbacks || {};
      this.biome = 0;
      this.player = { x: 0, z: 3.4 };
      this.entities = [];
      this.entityViews = new Map();
      this.resources = [];
      this.obstacles = [];
      this.started = false;
      this.paused = true;
      this.disposed = false;
      this.reducedMotion = false;
      this.quality = 'high';
      this.move = { x: 0, y: 0 };
      this.keys = new Set();
      this.target = null;
      this.path = [];
      this._pendingEncounter = false;
      this._encounterCooldown = 0;
      this._gatherCooldown = 0;
      this._buildRecords = [];
      this._buildBirths = [];
      this._particles = [];
      this._rings = [];
      this._respawns = [];
      this._serial = 1;
      this._age = 0;
      this._walkTime = 0;
      this._attackTime = 0;
      this.equipment = { weaponTier: 0, toolTier: 0, petTier: 0 };
      this._appliedEquipment = null;
      this._spellColor = 0xa0f3ef;
      this._spellAccent = 0xffe4a0;
      this._fps = 60;
      this._nearbyTime = 0;
      this._fireTime = 0;
      this._ambTime = 0;
      this._azimuth = 0.64;
      this._viewHeight = 15.0;
      this._cameraTarget = { x: 0, z: 1.4 };
      this._focus = null;
      this._lastFrame = 0;
      this._renderDirty = true;
      this._pointers = new Map();
      this._listeners = [];

      if (!window.THREE) { this._error('ไม่พบระบบแสดงภาพ 3 มิติ'); return; }
      try { this._init(); }
      catch (error) { this._error('เปิดโลกไม่สำเร็จ ลองรีโหลดหรือใช้เบราว์เซอร์อื่น'); console.error(error); throw error; }
    }

    _error(message) {
      if (typeof this.callbacks.onError === 'function') this.callbacks.onError(message);
    }

    _init() {
      const T = THREE;
      this.scene = new T.Scene();
      this.camera = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 180);
      try {
        this.renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
      } catch (error) {
        if (!window.WordcraftSoftwareRenderer) throw error;
        this.renderer = new window.WordcraftSoftwareRenderer();
        this.quality = 'low';
      }
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.outputEncoding = T.sRGBEncoding;
      this.renderer.toneMapping = T.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.82;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = T.PCFSoftShadowMap;
      this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
      this.renderer.domElement.setAttribute('aria-label', 'โลกผจญภัยสามมิติ แตะพื้นเพื่อเดิน แตะมอนสเตอร์เพื่อฝึกคำ');
      this.container.appendChild(this.renderer.domElement);
      this.boxGeo = new T.BoxGeometry(1, 1, 1);
      this._matrix = new T.Matrix4();
      this._dummy = new T.Object3D();
      this._color = new T.Color();
      this._v3 = new T.Vector3();
      this._raycaster = new T.Raycaster();
      this._pointer = new T.Vector2();
      this._groundPlane = new T.Plane(new T.Vector3(0, 1, 0), -0.12);
      this._materials = new Map();
      this._disposable = [];
      this.solidMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.97, metalness: 0, flatShading: true });
      this.glowMat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      // A tiny generated pixel tile gives the landscape a block-game surface.
      // It has no network dependency; the Canvas fallback retains all geometry.
      const tile = document.createElement('canvas');
      tile.width = tile.height = 16;
      const pixels = tile.getContext('2d'), grain = rng(8917);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const value = Math.floor(211 + grain() * 44);
        pixels.fillStyle = 'rgb(' + value + ',' + value + ',' + value + ')';
        pixels.fillRect(x, y, 1, 1);
      }
      this.voxelTexture = new T.CanvasTexture(tile);
      this.voxelTexture.magFilter = T.NearestFilter;
      this.voxelTexture.minFilter = T.NearestFilter;
      this.voxelTexture.wrapS = this.voxelTexture.wrapT = T.RepeatWrapping;
      this.voxelTexture.encoding = T.sRGBEncoding;
      this.voxelMat = new T.MeshStandardMaterial({ color: 0xffffff, map: this.voxelTexture, roughness: 0.98, flatShading: true });
      this.scene.add(new T.HemisphereLight(this._renderColor(0xd9f4ff), this._renderColor(0x728767), 0.55));
      this.sun = new T.DirectionalLight(this._renderColor(0xffedcf), 0.90);
      this.sun.position.set(-15, 29, 13);
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(1024, 1024);
      Object.assign(this.sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 65 });
      this.sun.shadow.bias = -0.00035;
      this.sun.shadow.normalBias = 0.045;
      this.scene.add(this.sun);
      const fill = new T.DirectionalLight(this._renderColor(0xa5d8ef), 0.18);
      fill.position.set(10, 12, -15);
      this.scene.add(fill);
      this.worldGroup = new T.Group();
      this.scene.add(this.worldGroup);
      this.actorGroup = new T.Group();
      this.scene.add(this.actorGroup);
      // Articulated part transforms stay in the scene graph for picking, while
      // two instanced draws render every character. This keeps tablet draw-call
      // cost almost constant as more creatures are introduced.
      this._actorMesh = new T.InstancedMesh(this.boxGeo, this.solidMat, 768);
      this._actorGlowMesh = new T.InstancedMesh(this.boxGeo, this.glowMat, 128);
      [this._actorMesh, this._actorGlowMesh].forEach(mesh => {
        mesh.count = 0;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.frustumCulled = false;
        this.scene.add(mesh);
      });
      this._actorMesh.castShadow = true;
      this._actorMesh.receiveShadow = true;
      this._actorParts = [];
      this._actorGlowParts = [];
      this._actorPartsDirty = true;
      this.effectsGroup = new T.Group();
      this.scene.add(this.effectsGroup);
      this._particleMesh = new T.InstancedMesh(this.boxGeo, this.glowMat, 220);
      this._particleMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this._particleMesh.count = 0;
      this._particleMesh.frustumCulled = false;
      this.effectsGroup.add(this._particleMesh);
      this._buildMesh = new T.InstancedMesh(this.boxGeo, this.solidMat, 128);
      // r128 reuses the shared material's instanced-color shader even for an
      // empty mesh. Give every dynamic mesh its color buffer before rendering:
      // lazy setColorAt() leaves empty meshes null, and allocates only the
      // current count rather than the capacity when particles/builds grow.
      [this._actorMesh, this._actorGlowMesh, this._particleMesh, this._buildMesh].forEach(mesh => {
        const colors = new Float32Array(mesh.instanceMatrix.count * 3);
        colors.fill(1);
        mesh.instanceColor = new T.InstancedBufferAttribute(colors, 3);
        mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      });
      this._buildMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this._buildMesh.count = 0;
      this._buildMesh.castShadow = true;
      this._buildMesh.receiveShadow = true;
      this._buildMesh.frustumCulled = false;
      this.scene.add(this._buildMesh);
      this._makeHero();
      this._makeCompanion();
      this.setEquipment(this.equipment);
      this._makeTargetMarker();
      this._generateWorld();
      this._bindInput();
      this._resize();
      this._updateCamera(1);
      this._animate = this._animate.bind(this);
      this._frame = requestAnimationFrame(this._animate);
    }

    _renderColor(hex, target) {
      const color = (target || new THREE.Color()).setHex(hex);
      // r128 does not decode authored hex/instance colors automatically. Its
      // WebGL lighting operates in linear space, then outputEncoding encodes
      // sRGB once. The Canvas painter consumes the original display colors.
      return this.renderer.isSoftwareRenderer ? color : color.convertSRGBToLinear();
    }

    _material(color, glow) {
      const key = String(color) + (glow ? 'g' : 's');
      if (!this._materials.has(key)) {
        this._materials.set(key, glow
          ? new THREE.MeshBasicMaterial({ color: this._renderColor(color), toneMapped: false })
          : new THREE.MeshStandardMaterial({ color: this._renderColor(color), roughness: 0.89, metalness: 0.02, flatShading: true }));
      }
      return this._materials.get(key);
    }

    _cube(parent, color, x, y, z, sx, sy, sz, glow) {
      const mesh = new THREE.Mesh(this.boxGeo, this._material(color, glow));
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = !glow;
      mesh.receiveShadow = !glow;
      parent.add(mesh);
      this._actorPartsDirty = true;
      return mesh;
    }

    _batch(color, x, y, z, sx, sy, sz, ry, group, softwareSkipTop) {
      (this._batches[group || 'land'] || (this._batches[group || 'land'] = [])).push({ color, x, y, z, sx, sy, sz, ry: ry || 0, softwareSkipTop: !!softwareSkipTop });
    }

    _flushBatches() {
      this._landscapeBlocks = 0;
      Object.keys(this._batches).forEach(key => {
        const list = this._batches[key];
        if (!list.length) return;
        this._landscapeBlocks += list.length;
        const material = key === 'glow' ? this.glowMat : key === 'water' ? this.waterMat : this.voxelMat;
        const mesh = new THREE.InstancedMesh(this.boxGeo, material, list.length);
        mesh.userData.softwareSkipTopIndices = new Set();
        list.forEach((b, i) => {
          this._dummy.position.set(b.x, b.y, b.z);
          this._dummy.rotation.set(0, b.ry, 0);
          this._dummy.scale.set(b.sx, b.sy, b.sz);
          this._dummy.updateMatrix();
          mesh.setMatrixAt(i, this._dummy.matrix);
          mesh.setColorAt(i, this._renderColor(b.color, this._color));
          if (b.softwareSkipTop) mesh.userData.softwareSkipTopIndices.add(i);
        });
        mesh.castShadow = key === 'props';
        mesh.receiveShadow = key !== 'glow';
        mesh.userData.biomeDetail = key === 'detail';
        mesh.visible = !mesh.userData.biomeDetail || this.quality !== 'low';
        this.worldGroup.add(mesh);
      });
      this._batches = {};
    }

    _height(x, z) {
      return Math.round((0.12 + Math.sin(x * 0.31) * Math.cos(z * 0.29) * 0.16) * 20) / 20;
    }

    _inside(x, z, margin) {
      const r = Math.hypot(x / 1.03, z);
      return r < 14.25 - (margin || 0) && Math.abs(x) < 14 && Math.abs(z) < 14;
    }

    _waterKey(x, z) { return Math.round(x) + ',' + Math.round(z); }

    _planWater() {
      this.waterTiles = new Set();
      this.bridgeTiles = new Set();
      const add = (x, z) => {
        if (this._inside(x, z, 0.15) && !this._isReserved(x, z)) this.waterTiles.add(this._waterKey(x, z));
      };
      if (this.biome === 0) {
        // A river follows the western bank, away from all saved building plots.
        for (let z = -11; z <= 10; z++) {
          const x = -11 + Math.round(Math.sin(z * 0.38));
          add(x, z); add(x - 1, z);
        }
        for (let x = -13; x <= -9; x++) this.bridgeTiles.add(this._waterKey(x, 0));
      } else {
        const pond = this.biome === 2 ? [10.4, 1.4, 2.55, 4.0] : this.biome === 1 ? [-11.0, 1.3, 2.15, 3.4] : [-11.1, 1.8, 1.85, 2.65];
        for (let x = -14; x <= 14; x++) for (let z = -14; z <= 14; z++) {
          if (Math.pow((x - pond[0]) / pond[2], 2) + Math.pow((z - pond[1]) / pond[3], 2) <= 1) add(x, z);
        }
      }
    }

    _blockedWater(x, z, radius) {
      if (this.biome === 2 || !this.waterTiles) return false; // Frozen lakes are walkable.
      const r = radius === undefined ? 0.27 : radius;
      return [[0, 0], [-r, -r], [r, -r], [-r, r], [r, r]].some(([dx, dz]) => {
        const key = this._waterKey(x + dx, z + dz);
        return this.waterTiles.has(key) && !this.bridgeTiles.has(key);
      });
    }

    _bridge() {
      if (this.biome !== 0) return;
      for (let i = 0; i < 21; i++) {
        const x = -13 + i * 0.19;
        this._batch(i % 3 ? 0xc69b61 : 0xe0b77b, x, this._height(x, 0) - 0.07, 0, 0.175, 0.14, 1.0, 0, 'props');
      }
      for (const z of [-0.67, 0.67]) {
        this._batch(0x84603d, -11.1, 0.56, z, 4.0, 0.13, 0.12, 0, 'props');
        for (const x of [-12.8, -11.1, -9.4]) this._batch(0x795638, x, 0.23, z, 0.16, 1.0, 0.16, 0, 'props');
      }
    }

    _distantTree(x, z, y, scale, variant) {
      const p = this.p, s = scale, group = 'horizon';
      this._batch(variant === 'birch' ? 0xe8e0c4 : 0x70533d, x, y + 1.5 * s, z, 0.6 * s, 3 * s, 0.6 * s, 0, group);
      if (this.biome === 2) {
        for (let j = 0; j < 4; j++) {
          const width = (3.4 - j * 0.67) * s;
          this._batch(p.leaf, x, y + (2.2 + j * 0.8) * s, z, width, 0.85 * s, width, 0, group);
          this._batch(p.leaf2, x, y + (2.65 + j * 0.8) * s, z, width * 0.9, 0.16 * s, width * 0.9, 0, group);
        }
      } else {
        this._batch(p.leaf, x, y + 3.0 * s, z, 3.7 * s, 1.65 * s, 3.3 * s, 0, group);
        this._batch(p.leaf2, x - 0.45 * s, y + 4.03 * s, z + 0.1 * s, 2.7 * s, 0.6 * s, 2.5 * s, 0, group);
        this._batch(p.leaf, x + 1.2 * s, y + 2.65 * s, z - 0.4 * s, 1.8 * s, 1.1 * s, 2.1 * s, 0, group);
        if (variant === 'birch') for (let j = 0; j < 4; j++) this._batch(0x5e6458, x + 0.31 * s, y + (0.5 + j * 0.58) * s, z, 0.025, 0.13 * s, 0.39 * s, 0, group);
      }
    }

    _mushroom(x, z, y, scale, color, distant) {
      const s = scale, group = distant ? 'horizon' : 'props';
      this._batch(0xd6b6d0, x, y + 1.2 * s, z, 0.6 * s, 2.4 * s, 0.6 * s, 0, group);
      this._batch(0xb07aa8, x - 0.17 * s, y + 1.2 * s, z + 0.3 * s, 0.12 * s, 1.8 * s, 0.04, 0, group);
      this._batch(0xe7c8dd, x, y + 2.35 * s, z, 3.2 * s, 0.2 * s, 2.9 * s, 0, group);
      this._batch(color, x, y + 2.68 * s, z, 3.55 * s, 0.48 * s, 3.25 * s, 0, group);
      this._batch(color, x - 0.12 * s, y + 3.05 * s, z, 2.5 * s, 0.34 * s, 2.3 * s, 0, group);
      for (const v of [[-0.7, -0.55], [0.5, 0.6], [0.7, -0.4]]) this._batch(0xf4ddd4, x + v[0] * s, y + 3.23 * s, z + v[1] * s, 0.42 * s, 0.025, 0.34 * s, 0, group);
      if (!distant) this.obstacles.push({ x, z, r: 0.35 * s });
    }

    _cactus(x, z, y, scale, distant) {
      const s = scale, group = distant ? 'horizon' : 'props';
      this._batch(0x62924a, x, y + 1.0 * s, z, 0.47 * s, 2.0 * s, 0.5 * s, 0, group);
      this._batch(0x8cb65c, x - 0.18 * s, y + 1.0 * s, z + 0.26 * s, 0.08 * s, 1.9 * s, 0.025, 0, group);
      for (const side of [-1, 1]) {
        this._batch(0x58883f, x + side * 0.45 * s, y + (0.75 + side * 0.18) * s, z, 0.5 * s, 0.28 * s, 0.35 * s, 0, group);
        this._batch(0x70a34c, x + side * 0.65 * s, y + (1.05 + side * 0.18) * s, z, 0.3 * s, 0.7 * s, 0.35 * s, 0, group);
      }
      this._batch(0xefbd73, x, y + 2.05 * s, z, 0.2 * s, 0.15 * s, 0.22 * s, 0, group);
      if (!distant) this.obstacles.push({ x, z, r: 0.42 * s });
    }

    _mountain(x, z, width, height, kind) {
      const p = this.p, layers = kind === 'mesa' ? 7 : 6;
      const colors = kind === 'mesa' ? [0x8e493a, 0xb66c43, 0xdb9254, 0xf0cc8d, 0xb96a41, 0xdfa363, 0xebbc76] : [p.soil, p.stone, 0x9fb3c1, 0xc7dae1, 0xe7f2f2, 0xf5faf2];
      for (let j = 0; j < layers; j++) {
        const span = width * (kind === 'mesa' ? 1 - j * 0.075 : 1 - j * 0.135);
        const depth = span * (kind === 'mesa' ? 0.77 : 0.87), layerHeight = height / layers;
        this._batch(colors[j % colors.length], x + (j % 2 ? 0.2 : 0), -0.8 + layerHeight * (j + 0.5), z, span, layerHeight + 0.015, depth, 0, 'horizon');
        if (kind !== 'mesa' && j > 1) this._batch(0xe5f1ee, x, -0.8 + layerHeight * (j + 1) + 0.06, z, span + 0.1, 0.12, depth + 0.1, 0, 'horizon');
      }
    }

    _surroundingTerrain(random) {
      const p = this.p, cells = [];
      // Beyond the playable clearing, broad voxel continents replace tiny
      // floating props. A visible channel separates them from the walkable bank.
      for (let x = -39; x <= 39; x += 3) for (let z = -39; z <= 39; z += 3) {
        const radius = Math.hypot(x, z);
        if (radius < 19.2 || radius > 42 + Math.sin(x * 0.18) * 2) continue;
        if (this.biome === 0 && Math.abs(x + 21 + Math.sin(z * 0.14) * 3) < 1.4) continue;
        const rear = clamp((-z - x * 0.35 - 6) / 24, 0, 1);
        let h = 0.2 + Math.max(0, Math.sin(x * 0.18) * Math.cos(z * 0.14)) * (1.4 + rear * 3) + rear * 0.8;
        if (this.biome === 1) h = 0.3 + Math.max(0, Math.sin(x * 0.21 + z * 0.11)) * (1.1 + rear * 1.4);
        if (this.biome === 2) h += rear * 1.8;
        if (this.biome === 3) h = 0.15 + Math.max(0, Math.sin(x * 0.12) + Math.cos(z * 0.18)) * 1.3;
        h = Math.round(h * 2) / 2;
        const base = -3.5, depth = h - base;
        this._batch(p.soil, x, base + depth / 2, z, 3.015, depth, 3.015, 0, 'horizon');
        this._batch(random() < 0.3 ? p.grass2 : p.grass, x, h + 0.18, z, 3.03, 0.36, 3.03, 0, 'horizon');
        if (radius < 24 || random() < 0.15) this._batch(this.biome === 3 ? 0xe5ad72 : p.stone, x, h - 0.8, z, 3.035, 0.26, 3.035, 0, 'horizon');
        cells.push({ x, z, y: h + 0.36, rear });
      }
      cells.forEach((cell, i) => {
        if (i % 12 !== 0 || Math.hypot(cell.x, cell.z) > 35) return;
        const s = 0.8 + random() * 0.45;
        if (this.biome === 3) this._cactus(cell.x, cell.z, cell.y, s, true);
        else if (this.biome === 1 && i % 24 === 0) this._mushroom(cell.x, cell.z, cell.y, s * 1.5, i % 36 ? 0xa966bd : 0xd878b0, true);
        else this._distantTree(cell.x, cell.z, cell.y, s, i % 24 ? 'oak' : 'birch');
      });
      if (this.biome === 2) {
        [[-18, -18, 12, 8], [-2, -25, 15, 10], [21, -16, 12, 8]].forEach(v => this._mountain(...v, 'snow'));
        for (let i = 0; i < 11; i++) this._batch(i % 2 ? 0x82cfe1 : 0xc1eced, -17.5 + i * 0.65, 0.1 + (i % 4) * 0.6, -17.5 - i * 0.25, 0.6, 4 + (i % 4), 0.7, 0, 'horizon');
      } else if (this.biome === 3) {
        [[-18, -19, 12, 8], [-3, -26, 15, 10], [21, -16, 12, 8], [-26, 5, 10, 6]].forEach(v => this._mountain(...v, 'mesa'));
        // The glowing canyon is outside all navigation bounds; it is scenery.
        for (let i = 0; i < 14; i++) {
          const x = 17 + i * 0.85, z = -12 + Math.sin(i * 0.5) * 1.3;
          this._batch(0x503c40, x, -2.9, z, 1.3, 0.6, 2.7, 0, 'horizon');
          this._batch(i % 3 ? 0xec833a : 0xffcf59, x, -2.54, z, 1.1, 0.13, 1.9, 0, 'glow');
        }
      } else if (this.biome === 1) {
        [[-17, -15, 2.0], [-6, -23, 2.6], [17, -18, 2.3]].forEach((v, i) => {
          this._mushroom(v[0], v[1], 0.8, v[2], i % 2 ? 0xc76fae : 0x9168b5, true);
          for (let j = 0; j < 4; j++) {
            this._batch(j % 2 ? 0x77cfd4 : 0xb99be3, v[0] + 4 + j * 0.75, 1.5 + j * 0.4, v[1] + j * 0.6, 0.6, 3 + j * 0.8, 0.6, Math.PI / 4, 'horizon');
          }
        });
      } else {
        // Birch silhouettes, farms and rolling oak hills anchor the first view.
        [[-19, -15], [-25, -12], [19, -17]].forEach((v, i) => this._distantTree(v[0], v[1], 1.0, 1.55 - i * 0.12, 'birch'));
        for (let row = 0; row < 5; row++) for (let col = 0; col < 6; col++) {
          this._batch(0xd5be57, 17.5 + col * 0.55, 0.85 + (col % 2) * 0.12, 6 + row * 0.7, 0.22, 0.65, 0.22, 0, 'detail');
        }
      }
    }

    _biomeLandmarks(random) {
      const p = this.p;
      if (this.biome === 1) {
        [[-10, -6.8, 1.3], [10.5, 6.8, 1.1], [-1.5, -11.5, 0.85]].forEach((v, i) => this._mushroom(v[0], v[1], this._height(v[0], v[1]), v[2], i % 2 ? 0xc881b5 : 0x9b71c6, false));
        // A crystal ring on the pond bank and a little geode arch.
        for (let i = 0; i < 9; i++) {
          const x = -9.1 + Math.sin(i * 0.7) * 0.4, z = -2.0 + i * 0.62, h = this._height(x, z);
          this._batch(i % 2 ? 0xa2f0e3 : 0xb9a0e3, x, h + 0.45, z, 0.22, 0.9 + (i % 3) * 0.3, 0.24, Math.PI / 4, 'props');
        }
      } else if (this.biome === 2) {
        // Low frozen ridges beside the lake stay outside the clear walking lane.
        for (let i = 0; i < 7; i++) {
          const x = 12.4 - i * 0.12, z = -2.5 + i * 0.85, h = this._height(x, z), height = 0.8 + (i % 3) * 0.45;
          this._batch(i % 2 ? 0xb9e4eb : 0x8dcbdc, x, h + height / 2, z, 0.55, height, 0.6, 0, 'props');
          this.obstacles.push({ x, z, r: 0.36 });
        }
        for (const v of [[-10, 5.3], [4, 10.8]]) {
          const h = this._height(v[0], v[1]);
          this._batch(0xf1f6ef, v[0], h + 0.38, v[1], 0.8, 0.75, 0.8, 0, 'props');
          this._batch(0xf7faf2, v[0], h + 1.0, v[1], 0.56, 0.52, 0.56, 0, 'props');
          this._batch(0xe4a468, v[0], h + 1.0, v[1] + 0.34, 0.12, 0.12, 0.22, 0, 'props');
          this.obstacles.push({ x: v[0], z: v[1], r: 0.44 });
        }
      } else if (this.biome === 3) {
        [[10.3, -0.2, 0.9], [11.5, 5.0, 0.8], [-9.6, -8.0, 1.0], [1.2, 11.6, 0.85]].forEach(v => this._cactus(v[0], v[1], this._height(v[0], v[1]), v[2], false));
        [[-2.6, -10.5], [10.5, 8.0]].forEach(v => {
          const x = v[0], z = v[1], h = this._height(x, z);
          for (let j = 0; j < 3; j++) this._batch([0x8e5143, 0xc7804b, 0xe2b678][j], x, h + 0.25 + j * 0.48, z, 1.7 - j * 0.3, 0.48, 1.5 - j * 0.25, 0, 'props');
          this.obstacles.push({ x, z, r: 0.95 });
        });
      } else {
        // Fence posts and a small wheat patch complement the river bridge.
        for (let i = 0; i < 5; i++) {
          const x = 3.0 + i * 0.8, z = 10.2;
          this._batch(0xa97d45, x, this._height(x, z) + 0.38, z, 0.12, 0.76, 0.12, 0, 'props');
        }
        this._batch(0xb88d50, 4.6, 0.65, 10.2, 3.6, 0.12, 0.12, 0, 'props');
        for (let i = 0; i < 24; i++) {
          const x = 3.1 + (i % 6) * 0.5, z = 10.8 + Math.floor(i / 6) * 0.38;
          if (this._inside(x, z, 0.9)) this._batch(i % 2 ? 0xdfc55c : 0x9cb444, x, this._height(x, z) + 0.3, z, 0.12, 0.6, 0.15, 0, 'detail');
        }
      }
    }

    _generateWorld() {
      this._invalidateRender();
      this.worldGroup.traverse(o => { if (o.isInstancedMesh && o.dispose) o.dispose(); });
      while (this.worldGroup.children.length) this.worldGroup.remove(this.worldGroup.children[0]);
      this._disposable.forEach(o => o.dispose && o.dispose());
      this._disposable = [];
      this.entityViews.forEach(v => this.actorGroup.remove(v.group));
      this.entityViews.clear();
      this.entities = [];
      this.resources = [];
      this.obstacles = [];
      this._respawns = [];
      this._rings.forEach(r => { this.effectsGroup.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh.material.dispose(); });
      this._rings = [];
      this._particles = [];
      this._batches = {};
      this.waterfalls = [];
      this.clouds = [];
      this.crystals = [];
      this.p = PALETTES[this.biome];
      const p = this.p;
      const random = rng(73217 + this.biome * 1013);
      this._planWater();
      this.waterMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.24, metalness: 0.14, flatShading: true });
      this._disposable.push(this.waterMat);
      this.scene.background = new THREE.Color(p.sky);
      this.scene.fog = new THREE.Fog(this._renderColor(p.fog), 43, 102);
      this.sun.color.copy(this._renderColor(this.biome === 3 ? 0xffd9bb : 0xffedcf));
      this.sun.intensity = this.biome === 1 ? 0.76 : 0.90;

      // Grass caps, visible soil strata, and a deliberately irregular block coast.
      for (let x = -14; x <= 14; x++) for (let z = -14; z <= 14; z++) {
        if (!this._inside(x, z, -0.3)) continue;
        const h = this._height(x, z);
        const noise = random();
        const key = this._waterKey(x, z), wet = this.waterTiles.has(key);
        const bank = !wet && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => this.waterTiles.has(this._waterKey(x + dx, z + dz)));
        const groundColor = bank && this.biome !== 2 ? p.path : noise < 0.24 ? p.grass2 : p.grass;
        const tileColor = new THREE.Color(groundColor).multiplyScalar(0.94 + random() * 0.12);
        // r128 getHex uses bit shifts: clamp bright snow before encoding it.
        tileColor.r = Math.min(1, tileColor.r); tileColor.g = Math.min(1, tileColor.g); tileColor.b = Math.min(1, tileColor.b);
        const grass = tileColor.getHex();
        if (wet) {
          this._batch(this.biome === 2 ? 0x81bfd3 : p.soil, x, this.biome === 2 ? h - 0.5 : -0.65, z, 1.003, 0.6, 1.003);
          const ice = this.biome === 2, top = ice ? h : -0.13;
          this._batch(ice ? (noise < 0.3 ? 0xb8e2ea : 0x92cbdd) : p.water, x, top - 0.06, z, 1.008, 0.12, 1.008, 0, 'water');
          if ((x + z) % 3 === 0) this._batch(ice ? 0xe4f8f6 : 0xa2e3d4, x - 0.12, top + 0.012, z + 0.14, 0.55, 0.018, 0.075, 0, 'glow');
        } else {
          this._batch(grass, x, h - 0.2, z, 1.003, 0.4, 1.003);
        }
        if (Math.hypot(x, z) > 11.1 || (Math.abs(x) > 10 || Math.abs(z) > 10)) {
          const depth = 2.4 + random() * 0.8;
          this._batch(p.soil, x, (wet && this.biome !== 2 ? -0.38 : h - 0.4) - depth / 2, z, 1, depth, 1);
          if (random() > 0.55) this._batch(p.stone, x, h - 2.4, z, 1.01, 0.35, 1.01);
        }
        // Trail curves between camp, plaza, and the gate.
        const pathA = Math.abs(z - (1.0 + Math.sin(x * 0.4) * 1.2)) < 0.65 && x > -8 && x < 8;
        const pathB = Math.abs(x - (4 + z * 0.34)) < 0.67 && z < 0 && z > -8;
        if (!wet && (pathA || pathB)) this._batch(p.path, x, h + 0.025, z, 0.96, 0.07, 0.96);
      }
      // These internal foundation tops are completely covered by terrain.
      // Omitting them only in the painter-based fallback avoids false occlusion.
      this._batch(p.soil, 0, -1.7, 0, 20, 2.5, 20, 0, 'land', true);
      this._batch(0x6c6256, 0, -3.0, 0, 16, 0.6, 17, 0, 'land', true);

      // Calm sea, with a handful of large, pixel-shaped highlights.
      const seaGeo = new THREE.PlaneGeometry(210, 210);
      const seaMat = new THREE.MeshStandardMaterial({ color: this._renderColor(this.biome === 3 ? 0xc99b62 : p.water), roughness: this.biome === 3 ? 1 : 0.25, metalness: this.biome === 3 ? 0 : 0.18 });
      this._disposable.push(seaGeo, seaMat);
      const sea = new THREE.Mesh(seaGeo, seaMat);
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = -3.42;
      this.worldGroup.add(sea);
      for (let i = 0; i < (this.biome === 3 ? 0 : 65); i++) {
        const x = (random() - 0.5) * 95, z = (random() - 0.5) * 95;
        if (Math.hypot(x, z) < 16) continue;
        this._batch(0xa8e3df, x, -3.39, z, 0.5 + random() * 2.5, 0.018, 0.15, 0, 'glow');
      }
      this._surroundingTerrain(random);
      this._bridge();

      // Small grove: every trunk has a collision proxy and is harvestable.
      const treePlaces = [[-9.7, -5.5], [-9.2, 3.0], [-10.2, 8.0], [-5, -9], [0, -11], [9.7, -4.5], [12.1, -0.7], [9.9, 7.8], [5.1, 11], [-3, 11], [-8.3, -10.4]];
      treePlaces.forEach((pt, i) => this._tree(pt[0], pt[1], 0.8 + (i % 3) * 0.16, random));
      for (let i = 0; i < 7; i++) {
        const x = [-8, -4, 4, 8, -10.0, 8, 2][i], z = [-1, 7, -9, 4, 7.0, -10, 10][i];
        this._rock(x, z, i % 3 === 0, random);
      }
      this._camp();
      this._portal();
      this._buildPlot();
      this._ruins();
      if (this.biome !== 3) {
        this._waterfall(12.5, 5.8, 0.42);
        this._waterfall(-11.0, 8.5, -0.7);
      }
      this._biomeLandmarks(random);

      // Flowers, clover, mushrooms and grass stay in a single instanced draw.
      for (let i = 0; i < 165; i++) {
        const x = Math.round((random() - 0.5) * 26) + (random() - 0.5) * 0.65;
        const z = Math.round((random() - 0.5) * 26) + (random() - 0.5) * 0.65;
        if (!this._inside(x, z, 0.7) || this._isReserved(x, z) || Math.abs(z - 1) < 1.8 || this.waterTiles.has(this._waterKey(x, z))) continue;
        const h = this._height(x, z);
        if (this.biome === 3) {
          // Sparse dry brush and pebble clusters, not green meadow flowers.
          if (i % 3 === 0) {
            this._batch(0x967045, x, h + 0.16, z, 0.1, 0.32, 0.1, 0, 'detail');
            this._batch(0xac8950, x, h + 0.23, z, 0.42, 0.07, 0.08, 0.3, 'detail');
            this._batch(0xc69b63, x + 0.14, h + 0.06, z + 0.2, 0.28, 0.12, 0.23, 0, 'detail');
          }
        } else if (this.biome === 1 && i % 4 === 0) {
          this._batch(p.crystal, x, h + 0.28, z, 0.17, 0.6, 0.17, Math.PI / 4, 'props');
          this._batch(0xd5c7fc, x + 0.18, h + 0.17, z, 0.12, 0.35, 0.12, 0.3, 'props');
        } else if (i % 5 === 0) {
          this._batch(0x63875b, x, h + 0.17, z, 0.07, 0.34, 0.07, 0, 'props');
          this._batch(i % 2 ? p.flower : p.accent, x, h + 0.37, z, 0.26, 0.13, 0.25, 0, 'props');
          this._batch(0xffe4aa, x, h + 0.45, z, 0.09, 0.06, 0.09, 0, 'props');
        } else {
          this._batch(p.leaf2, x, h + 0.12, z, 0.10, 0.24, 0.30, random() * TAU, 'props');
        }
      }

      // The actual terrain remains visible behind a few slow voxel clouds.
      for (let i = 0; i < 6; i++) {
        const group = new THREE.Group();
        group.position.set(-32 + i * 12, 11 + i % 3, -22 - (i % 3) * 8);
        this._cube(group, 0xf3f7ef, 0, 0, 0, 5.2, 1.2, 2.3);
        this._cube(group, 0xf8faf4, -0.7, 0.7, 0, 2.6, 1.1, 2.0);
        this._cube(group, 0xe8f1ef, 2.1, -0.25, 0.2, 2.7, 1.0, 2.0);
        group.children.forEach(c => { c.castShadow = false; c.receiveShadow = false; });
        this.worldGroup.add(group);
        this.clouds.push({ group, speed: 0.07 + i * 0.018 });
      }
      this._flushBatches();
      this._spawnInitial();
      this.player.x = 0;
      this.player.z = 3.4;
      this.hero.position.set(this.player.x, this._height(0, 3.4), this.player.z);
      this.pet.position.set(-1.2, 1.3, 4.2);
      this.target = null;
      this.path = [];
      this.targetMarker.visible = false;
      this._pendingEncounter = false;
      this._encounterCooldown = 0.5;
      this._updateBuilds();
    }

    _isReserved(x, z) {
      return (x > -9 && x < -3 && z > -6 && z < -1)
        || (x > -9 && x < -3 && z > 4 && z < 10)
        || (x > 4 && x < 9 && z > -10 && z < -5)
        || (Math.abs(x) < 2 && Math.abs(z - 3) < 3);
    }

    _tree(x, z, scale, random) {
      const p = this.p, h = this._height(x, z), s = scale;
      if (this.waterTiles.has(this._waterKey(x, z))) return;
      const birch = this.biome === 0 && Math.abs(Math.round(x * 2 + z)) % 3 === 0;
      if (this.biome === 3) {
        // Stepped palm trunks and cardinal fronds form a true oasis silhouette.
        for (let j = 0; j < 5; j++) this._batch(j % 2 ? 0xa47b45 : 0xbb9158, x + j * 0.08 * s, h + (0.3 + j * 0.55) * s, z, 0.46 * s, 0.56 * s, 0.48 * s, 0, 'props');
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          this._batch(p.leaf, x + 0.32 * s + dx * 0.72 * s, h + 2.9 * s, z + dz * 0.72 * s, (dx ? 1.8 : 0.58) * s, 0.25 * s, (dz ? 1.8 : 0.58) * s, 0, 'props');
          this._batch(p.leaf2, x + 0.32 * s + dx * 1.65 * s, h + 2.58 * s, z + dz * 1.65 * s, (dx ? 0.82 : 0.46) * s, 0.22 * s, (dz ? 0.82 : 0.46) * s, 0, 'props');
        }
        this._batch(0x87623e, x + 0.1 * s, h + 2.6 * s, z + 0.36 * s, 0.36 * s, 0.4 * s, 0.35 * s, 0, 'props');
      } else if (this.biome === 2) {
        this._batch(0x685549, x, h + 1.4 * s, z, 0.48 * s, 2.8 * s, 0.5 * s, 0, 'props');
        for (let j = 0; j < 4; j++) {
          const width = (3.1 - j * 0.58) * s;
          this._batch(p.leaf, x, h + (1.7 + j * 0.72) * s, z, width, 0.85 * s, width, 0, 'props');
          this._batch(p.leaf2, x, h + (2.15 + j * 0.72) * s, z, width * 0.92, 0.16 * s, width * 0.92, 0, 'props');
        }
      } else {
        this._batch(birch ? 0xebe2c5 : 0x806044, x, h + 1.35 * s, z, 0.6 * s, 2.7 * s, 0.6 * s, 0, 'props');
        if (birch) for (let j = 0; j < 4; j++) this._batch(0x5f5e51, x + 0.31 * s, h + (0.45 + j * 0.6) * s, z, 0.025, 0.12 * s, 0.38 * s, 0, 'props');
        this._batch(p.leaf, x, h + 2.9 * s, z, 2.7 * s, 1.7 * s, 2.6 * s, 0, 'props');
        this._batch(p.leaf2, x - 0.45 * s, h + 3.65 * s, z + 0.1 * s, 2.2 * s, 0.9 * s, 2.0 * s, 0, 'props');
        this._batch(p.leaf, x + 0.9 * s, h + 2.75 * s, z - 0.45 * s, 1.6 * s, 1.1 * s, 1.7 * s, 0, 'props');
        this._batch(p.leaf2, x - 1.0 * s, h + 2.6 * s, z + 0.55 * s, 1.25 * s, 0.85 * s, 1.35 * s, 0, 'props');
        for (let i = 0; i < 3; i++) this._batch(this.biome === 1 ? 0xb7f0e2 : 0xe28b68, x - 0.85 + i * 0.8, h + 2.4 * s, z + 1.25 * s, 0.22, 0.25, 0.21, 0, this.biome === 1 ? 'glow' : 'props');
      }
      this.obstacles.push({ x, z, r: 0.55 * s });
      this.resources.push({ id: 'tree-' + this.resources.length, kind: 'wood', x, z, y: h + 1.1 });
    }

    _rock(x, z, crystal, random) {
      const p = this.p, h = this._height(x, z);
      this._batch(p.stone, x, h + 0.35, z, 1.2, 0.7, 1.0, 0.12, 'props');
      this._batch(p.stone, x + 0.3, h + 0.7, z - 0.1, 0.7, 0.65, 0.7, -0.1, 'props');
      if (crystal) {
        this._batch(p.crystal, x - 0.3, h + 0.8, z + 0.18, 0.3, 1.25, 0.3, Math.PI / 4, 'props');
        this._batch(p.crystal, x + 0.35, h + 0.65, z + 0.2, 0.22, 0.8, 0.22, Math.PI / 4, 'props');
        this._batch(0xe4fff1, x - 0.3, h + 1.46, z + 0.18, 0.21, 0.07, 0.21, Math.PI / 4, 'glow');
      }
      this.obstacles.push({ x, z, r: 0.65 });
      this.resources.push({ id: 'rock-' + this.resources.length, kind: crystal ? 'crystal' : 'stone', x, z, y: h + 0.7 });
    }

    _camp() {
      const x = -6.5, z = -3.5, h = this._height(x, z);
      const p = this.p;
      // Open-front workshop: framed door, workbench, metal anvil, hanging lantern.
      this._batch(0xaa8c66, x, h + 0.1, z, 4.1, 0.2, 3.1, 0, 'props');
      this._batch(0xd8b98a, x, h + 1.35, z - 1.35, 3.8, 2.5, 0.28, 0, 'props');
      [-1.7, 1.7].forEach(dx => {
        this._batch(0x84684e, x + dx, h + 1.55, z + 1.2, 0.3, 3.0, 0.3, 0, 'props');
        this._batch(0x9d7853, x + dx, h + 1.3, z - 0.2, 0.28, 2.6, 2.8, 0, 'props');
      });
      for (let j = 0; j < 3; j++) this._batch(j % 2 ? 0xb26c61 : 0xcf8a70, x, h + 2.95 + j * 0.32, z, 4.6 - j * 0.9, 0.36, 3.7, 0, 'props');
      this._batch(0xe6d4ab, x, h + 3.93, z, 1.3, 0.25, 3.4, 0, 'props');
      this._batch(0x80654b, x + 0.5, h + 0.7, z + 1.4, 2.2, 0.18, 0.9, 0, 'props');
      [-0.4, 1.4].forEach(dx => this._batch(0x6b5c47, x + dx, h + 0.35, z + 1.45, 0.18, 0.7, 0.6, 0, 'props'));
      this._batch(0x526375, x + 0.7, h + 1.0, z + 1.4, 0.75, 0.42, 0.45, 0, 'props');
      this._batch(0x8095a2, x + 0.7, h + 1.26, z + 1.4, 1.0, 0.16, 0.5, 0, 'props');
      this._batch(0xf9cf7e, x - 1.0, h + 2.45, z + 1.4, 0.28, 0.4, 0.28, 0, 'glow');
      this._batch(0x86664a, x - 1.0, h + 2.75, z + 1.4, 0.11, 0.2, 0.1, 0, 'props');
      this._batch(p.accent, x + 0.75, h + 2.35, z - 1.16, 0.7, 0.7, 0.08, 0, 'props');
      this._batch(0xdac391, x - 2.5, h + 0.4, z + 1.4, 0.9, 0.8, 0.9, 0, 'props');
      this._batch(0x9b784e, x - 2.5, h + 0.75, z + 1.4, 0.96, 0.12, 0.96, 0, 'props');
      this.obstacles.push({ x, z: z - 0.1, r: 1.7 });
      // Campfire at the sunny front of the cabin.
      this.firePosition = { x: -3.8, z: -0.8, y: this._height(-3.8, -0.8) };
      for (let i = 0; i < 7; i++) {
        const a = TAU * i / 7;
        this._batch(0x9da49c, -3.8 + Math.cos(a) * 0.48, h + 0.13, -0.8 + Math.sin(a) * 0.48, 0.29, 0.23, 0.29, a, 'props');
      }
      this._batch(0x775744, -3.8, h + 0.15, -0.8, 0.8, 0.18, 0.2, 0.6, 'props');
      this._batch(0x775744, -3.8, h + 0.22, -0.8, 0.8, 0.18, 0.2, -0.6, 'props');
      this._batch(0xffb75a, -3.8, h + 0.47, -0.8, 0.28, 0.45, 0.28, 0, 'glow');
      this._batch(0xffdf8e, -3.8, h + 0.68, -0.8, 0.15, 0.25, 0.15, 0, 'glow');
      // An obvious first wood source within a few steps of the starting point.
      const logX = -2.6, logZ = 2.6, logY = this._height(logX, logZ);
      for (let i = 0; i < 3; i++) this._batch(0xb28a5f, logX + i * 0.24, logY + 0.18 + (i === 1 ? 0.24 : 0), logZ, 0.24, 0.26, 0.9, 0.2, 'props');
      this.resources.push({ id: 'starter-logs', kind: 'wood', x: logX, z: logZ, y: logY + 0.4 });
    }

    _portal() {
      const T = THREE, x = 6.3, z = -7.6, h = this._height(x, z), p = this.p;
      this._batch(p.stone, x, h + 0.15, z, 4.4, 0.3, 2.6, 0, 'props');
      this._batch(0xe3d7b9, x, h + 0.36, z, 3.7, 0.18, 2.2, 0, 'props');
      this.portal = new T.Group();
      this.portal.position.set(x, h + 2, z);
      this.portal.rotation.y = 0.25;
      const outerGeo = new T.TorusGeometry(1.43, 0.23, 4, 12);
      const innerGeo = new T.TorusGeometry(1.19, 0.075, 4, 32);
      const discGeo = new T.CircleGeometry(1.16, 32);
      const discMat = new T.MeshBasicMaterial({ color: this._renderColor(p.crystal), transparent: true, opacity: 0.30, side: T.DoubleSide, depthWrite: false });
      const outer = new T.Mesh(outerGeo, this._material(0x6e7b90));
      const inner = new T.Mesh(innerGeo, this._material(p.crystal, true));
      this.portalDisc = new T.Mesh(discGeo, discMat);
      this.portal.add(outer, inner, this.portalDisc);
      this._disposable.push(outerGeo, innerGeo, discGeo, discMat);
      this.portalGlyphs = new T.Group();
      for (let i = 0; i < 8; i++) {
        const a = TAU * i / 8;
        const rune = this._cube(this.portalGlyphs, p.accent, Math.sin(a) * 1.44, Math.cos(a) * 1.44, 0.23, 0.15, 0.15, 0.1, true);
        rune.rotation.z = a;
      }
      this.portal.add(this.portalGlyphs);
      this.worldGroup.add(this.portal);
      for (const side of [-1, 1]) {
        this._batch(0x7e8c91, x + side * 1.9, h + 0.9, z, 0.6, 1.5, 0.6, 0, 'props');
        this._batch(p.crystal, x + side * 1.9, h + 1.85, z, 0.33, 0.6, 0.33, Math.PI / 4, 'glow');
      }
      this.obstacles.push({ x, z, r: 1.1 });
    }

    _buildPlot() {
      const h = this._height(-6.5, 7), p = this.p;
      this._batch(0xc4b58d, -6.5, h + 0.02, 7, 5.0, 0.08, 5.0);
      for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) {
        this._batch((x + z) % 2 ? 0xd4c79f : 0xe3d4af, -8 + x, h + 0.08, 5.5 + z, 0.94, 0.08, 0.94);
      }
      for (const x of [-9.1, -3.9]) for (const z of [4.4, 9.6]) {
        this._batch(0x9d7b55, x, h + 0.42, z, 0.17, 0.8, 0.17, 0, 'props');
        this._batch(p.accent, x, h + 0.9, z, 0.27, 0.25, 0.27, 0, 'glow');
      }
    }

    _ruins() {
      const p = this.p, x = 2.0, z = -6.0, h = this._height(x, z);
      [[-1.5, 0, 1.4], [1, 0.5, 1.0], [-1, -2, 0.65]].forEach(v => {
        this._batch(p.stone, x + v[0], h + v[2] * 0.5, z + v[1], 0.7, v[2], 0.7, 0, 'props');
        this._batch(0xd9d8c5, x + v[0], h + v[2], z + v[1], 0.95, 0.18, 0.95, 0, 'props');
        this.obstacles.push({ x: x + v[0], z: z + v[1], r: 0.48 });
      });
      this._batch(p.stone, x + 1.1, h + 0.2, z - 0.5, 1.6, 0.38, 0.55, -0.3, 'props');
      // A small treasure chest to make exploration feel worthwhile.
      this._batch(0xa97e46, 5.0, this._height(5, 6) + 0.42, 6, 1.05, 0.7, 0.75, 0, 'props');
      this._batch(0xc79850, 5.0, this._height(5, 6) + 0.86, 6, 1.05, 0.24, 0.75, 0, 'props');
      this._batch(p.accent, 5.0, this._height(5, 6) + 0.66, 6.39, 0.2, 0.29, 0.06, 0, 'glow');
    }

    _waterfall(x, z, rotation) {
      const T = THREE, p = this.p;
      const g = new T.Group();
      g.position.set(x, -1.7, z);
      g.rotation.y = rotation;
      const mat = new T.MeshBasicMaterial({ color: this._renderColor(p.crystal), transparent: true, opacity: 0.67, side: T.DoubleSide, depthWrite: false });
      this._disposable.push(mat);
      const slab = new T.Mesh(this.boxGeo, mat);
      slab.scale.set(1.7, 3.5, 0.13);
      g.add(slab);
      const stripes = [];
      for (let i = 0; i < 7; i++) {
        const m = this._cube(g, 0xd2fff5, -0.65 + (i % 4) * 0.42, -1.6 + i * 0.44, 0.09, 0.07, 0.35 + i % 2 * 0.2, 0.03, true);
        stripes.push(m);
      }
      this.worldGroup.add(g);
      this.waterfalls.push({ group: g, stripes });
      this._batch(0xd2efe4, x, -3.35, z, 2.1, 0.12, 1.4, rotation, 'glow');
    }

    _makeHero() {
      const T = THREE;
      this.hero = new T.Group();
      this.hero.rotation.y = 0.1;
      const shirt = 0x478c89, pants = 0x45627a, skin = 0xf0bd8b, hair = 0x50413f;
      this._cube(this.hero, pants, 0, 0.58, 0, 0.56, 0.36, 0.4);
      this._cube(this.hero, shirt, 0, 1.01, 0, 0.66, 0.65, 0.43);
      this._cube(this.hero, 0xf8db94, 0, 1.09, 0.24, 0.13, 0.49, 0.04);
      this._cube(this.hero, 0x5e7473, 0, 1.02, -0.34, 0.5, 0.6, 0.23);
      this.heroHead = new T.Group();
      this.heroHead.position.set(0, 1.58, 0);
      this._cube(this.heroHead, skin, 0, 0, 0, 0.66, 0.6, 0.61);
      this._cube(this.heroHead, hair, 0, 0.29, -0.02, 0.7, 0.18, 0.65);
      this._cube(this.heroHead, hair, -0.25, 0.15, 0.27, 0.20, 0.22, 0.1);
      this._cube(this.heroHead, 0x36424a, -0.15, 0, 0.315, 0.07, 0.10, 0.028);
      this._cube(this.heroHead, 0x36424a, 0.15, 0, 0.315, 0.07, 0.10, 0.028);
      this._cube(this.heroHead, 0xce8a73, 0, -0.16, 0.318, 0.13, 0.04, 0.025);
      this.hero.add(this.heroHead);
      this.heroLegs = [];
      this.heroArms = [];
      for (const sign of [-1, 1]) {
        const leg = new T.Group();
        leg.position.set(sign * 0.18, 0.56, 0);
        this._cube(leg, pants, 0, -0.22, 0, 0.24, 0.43, 0.31);
        this._cube(leg, 0x544e48, 0, -0.46, 0.055, 0.27, 0.16, 0.42);
        this.hero.add(leg);
        this.heroLegs.push(leg);
        const arm = new T.Group();
        arm.position.set(sign * 0.46, 1.19, 0);
        this._cube(arm, shirt, 0, -0.10, 0, 0.25, 0.38, 0.28);
        this._cube(arm, skin, 0, -0.37, 0, 0.23, 0.23, 0.25);
        this.hero.add(arm);
        this.heroArms.push(arm);
      }
      this.sword = new T.Group();
      this.sword.position.set(0, -0.39, 0.17);
      this.swordGuard = this._cube(this.sword, 0xe8cf8b, 0, 0.04, 0, 0.4, 0.10, 0.12);
      this.swordBlade = this._cube(this.sword, 0xd5eeee, 0, 0.45, 0, 0.14, 0.7, 0.08);
      this.swordTip = this._cube(this.sword, 0x8bd5d8, 0, 0.83, 0, 0.08, 0.12, 0.07, true);
      this.heroArms[1].add(this.sword);
      this.actorGroup.add(this.hero);
      const shadowGeo = new T.CircleGeometry(0.52, 24);
      const shadowMat = new T.MeshBasicMaterial({ color: this._renderColor(0x28475a), transparent: true, opacity: 0.16, depthWrite: false });
      this.heroShadow = new T.Mesh(shadowGeo, shadowMat);
      this.heroShadow.rotation.x = -Math.PI / 2;
      this.actorGroup.add(this.heroShadow);
      this._heroShadowAssets = [shadowGeo, shadowMat];
    }

    _makeCompanion() {
      this.pet = new THREE.Group();
      this._cube(this.pet, 0xe8d2a1, 0, 0, 0, 0.48, 0.5, 0.43);
      this._cube(this.pet, 0xffffdd, 0, -0.02, 0.22, 0.38, 0.31, 0.035);
      this._cube(this.pet, 0x393e49, -0.11, 0.035, 0.25, 0.085, 0.10, 0.03);
      this._cube(this.pet, 0x393e49, 0.11, 0.035, 0.25, 0.085, 0.10, 0.03);
      this._cube(this.pet, 0xe8ae65, 0, -0.07, 0.27, 0.08, 0.10, 0.08);
      this.petWings = [this._cube(this.pet, 0xb5aa8a, -0.31, -0.01, 0, 0.18, 0.29, 0.3), this._cube(this.pet, 0xb5aa8a, 0.31, -0.01, 0, 0.18, 0.29, 0.3)];
      this._cube(this.pet, 0xb5aa8a, -0.16, 0.28, 0, 0.12, 0.15, 0.26);
      this._cube(this.pet, 0xb5aa8a, 0.16, 0.28, 0, 0.12, 0.15, 0.26);
      this.petOrbit = new THREE.Group();
      this.petCharms = [
        this._cube(this.petOrbit, 0xffd982, 0.48, 0.36, 0, 0.15, 0.15, 0.15, true),
        this._cube(this.petOrbit, 0xfff0b3, -0.38, 0.5, 0.18, 0.09, 0.09, 0.09, true)
      ];
      this.petCharms.forEach(m => { m.rotation.z = Math.PI / 4; });
      this.pet.add(this.petOrbit);
      this.actorGroup.add(this.pet);
    }

    _makeTargetMarker() {
      const geo = new THREE.RingGeometry(0.31, 0.40, 24);
      const mat = new THREE.MeshBasicMaterial({ color: this._renderColor(0xffe59b), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
      this.targetMarker = new THREE.Mesh(geo, mat);
      this.targetMarker.rotation.x = -Math.PI / 2;
      this.targetMarker.visible = false;
      this.scene.add(this.targetMarker);
      this._targetAssets = [geo, mat];
    }

    _species(boss) {
      const content = window.WORDCRAFT_CONTENT;
      const list = content && Array.isArray(content.monsters) ? content.monsters.filter(m => m.encounter !== 'random' && Number(m.biome) === this.biome && !!m.boss === !!boss) : [];
      if (list.length) return list;
      if (boss) return [{ id: 'boss-' + this.biome, name: 'ผู้พิทักษ์เกาะ', emoji: '🐲', biome: this.biome, shape: 'dragon', color: PALETTES[this.biome].accent, boss: true, hp: 3, reward: 100 }];
      return SHAPES.map((shape, i) => ({ id: 'fallback-' + this.biome + '-' + i, name: FALLBACK_NAMES[i], emoji: '✨', biome: this.biome, shape, color: [0x8cc987, 0xa191c8, 0xe6a27c, 0x62adba, 0x9eaeb8, 0x72bcb0][i], hp: 1, reward: 30, boss: false }));
    }

    _spawnInitial() {
      const list = this._species(false);
      const places = [[2.3, 3.7], [-2.2, 6.5], [6.5, 3.1], [3.0, -2.4], [-3.3, -5.4], [7.2, 7.0], [-7.8, 1.3], [-3.0, 9.0], [9.0, -1.8], [0.0, -7.7]];
      places.forEach((p, i) => this._spawn(i < 2 ? list[i % list.length] : this._randomSpecies(list[i % list.length]), p[0], p[1]));
    }

    _randomSpecies(fallback, random = Math.random) {
      const content = window.WordcraftCombatContent, rules = window.WordcraftCombatRules;
      if (!content || !rules) return fallback;
      const living = this.entities.filter(entity => entity.alive);
      const rarity = rules.rollRarity({
        bosses: living.filter(entity => entity.species.encounter === 'random' && entity.rarity === 'boss').length,
        elites: living.filter(entity => entity.rarity === 'elite').length
      }, random);
      if (rarity === 'common') {
        const ordinary = this._species(false);
        return ordinary[Math.min(ordinary.length - 1, Math.floor(random() * ordinary.length))] || fallback;
      }
      return content.pickMonster({ tier: { uncommon: 2, elite: 3, boss: 4 }[rarity], biome: this.biome,
        excludeIds: living.map(entity => entity.speciesId) }, random) || fallback;
    }

    _spawn(species, x, z) {
      const spot = this._findClear(x, z);
      const e = {
        id: 'creature-' + this._serial++, speciesId: species.id, species,
        name: species.name, emoji: species.emoji || '✨', shape: species.shape || 'slime',
        hp: Math.max(1, Number(species.hp) || 1), maxHp: Math.max(1, Number(species.hp) || 1),
        boss: !!species.boss, guardian: !!species.boss && species.encounter !== 'random', rarity: species.rarity || (species.boss ? 'boss' : 'common'), tier: species.tier || (species.boss ? 4 : 1), reward: Number(species.reward) || 30,
        color: species.color || 0x92c58d, biome: this.biome, alive: true,
        x: spot.x, z: spot.z, homeX: spot.x, homeZ: spot.z,
        heading: Math.random() * TAU, wander: 1 + Math.random() * 3, phase: Math.random() * TAU
      };
      this.entities.push(e);
      const view = this._monsterView(e);
      this.entityViews.set(e.id, view);
      this.actorGroup.add(view.group);
      this._actorPartsDirty = true;
      this._invalidateRender();
      return e;
    }

    _monsterView(e) {
      const T = THREE, group = new T.Group(), shape = e.shape, color = e.color;
      const pale = new T.Color(color).lerp(new T.Color(0xffffff), 0.45).getHex();
      const dark = new T.Color(color).multiplyScalar(0.66).getHex();
      const legs = [], wings = [];
      let faceY = 0.75, faceZ = 0.46;
      if (shape === 'slime') {
        this._cube(group, color, 0, 0.46, 0, 1.12, 0.9, 0.98);
        this._cube(group, pale, -0.24, 0.85, 0.13, 0.30, 0.08, 0.28);
        faceY = 0.57; faceZ = 0.5;
      } else if (shape === 'bat') {
        this._cube(group, color, 0, 0.9, 0, 0.64, 0.73, 0.55);
        this._cube(group, dark, -0.22, 1.39, 0, 0.18, 0.31, 0.24);
        this._cube(group, dark, 0.22, 1.39, 0, 0.18, 0.31, 0.24);
        for (const sign of [-1, 1]) {
          const w = new T.Group(); w.position.set(sign * 0.29, 0.95, 0);
          this._cube(w, dark, sign * 0.35, 0, 0, 0.75, 0.14, 0.58);
          this._cube(w, color, sign * 0.59, -0.1, -0.2, 0.37, 0.11, 0.65);
          group.add(w); wings.push(w);
        }
        faceY = 0.98; faceZ = 0.29;
      } else if (shape === 'mushroom') {
        this._cube(group, 0xeeddb1, 0, 0.5, 0, 0.59, 0.9, 0.55);
        this._cube(group, color, 0, 1.05, 0, 1.34, 0.35, 1.16);
        this._cube(group, pale, 0, 1.3, 0, 0.88, 0.2, 0.78);
        this._cube(group, 0xffedc6, -0.38, 1.25, 0.26, 0.21, 0.05, 0.23);
        this._cube(group, 0xffedc6, 0.28, 1.42, 0.05, 0.22, 0.05, 0.22);
        faceY = 0.61; faceZ = 0.29;
        for (const sign of [-1, 1]) legs.push(this._cube(group, 0xd2bc91, sign * 0.24, 0.13, 0.16, 0.25, 0.24, 0.4));
      } else if (shape === 'beetle') {
        this._cube(group, dark, 0, 0.37, 0, 0.83, 0.48, 1.1);
        this._cube(group, color, 0, 0.65, -0.13, 0.96, 0.43, 0.85);
        this._cube(group, pale, 0, 0.89, -0.16, 0.05, 0.05, 0.81);
        this._cube(group, dark, 0, 0.50, 0.59, 0.65, 0.42, 0.42);
        this._cube(group, pale, 0, 0.89, 0.65, 0.15, 0.43, 0.13);
        for (let i = 0; i < 3; i++) for (const sign of [-1, 1]) legs.push(this._cube(group, dark, sign * 0.55, 0.25, -0.4 + i * 0.4, 0.36, 0.13, 0.13));
        faceY = 0.55; faceZ = 0.82;
      } else if (shape === 'golem') {
        this._cube(group, color, 0, 0.82, 0, 0.93, 0.85, 0.65);
        this._cube(group, pale, 0, 1.5, 0.03, 0.77, 0.61, 0.67);
        this._cube(group, dark, 0, 1.82, -0.05, 0.86, 0.16, 0.75);
        for (const sign of [-1, 1]) {
          legs.push(this._cube(group, dark, sign * 0.3, 0.22, 0.05, 0.38, 0.43, 0.48));
          this._cube(group, color, sign * 0.7, 0.77, 0.04, 0.40, 0.72, 0.5);
        }
        this._cube(group, 0xa8f0d8, 0, 0.89, 0.34, 0.21, 0.3, 0.05, true);
        faceY = 1.53; faceZ = 0.38;
      } else {
        this._cube(group, color, 0, 0.65, -0.08, 0.78, 0.85, 1.05);
        this._cube(group, pale, 0, 0.49, 0.45, 0.48, 0.5, 0.07);
        this._cube(group, color, 0, 1.25, 0.28, 0.79, 0.68, 0.75);
        this._cube(group, pale, 0, 1.07, 0.73, 0.62, 0.32, 0.42);
        for (const sign of [-1, 1]) {
          this._cube(group, 0xf0d19a, sign * 0.28, 1.71, 0.16, 0.15, 0.3, 0.18);
          legs.push(this._cube(group, dark, sign * 0.43, 0.22, 0.25, 0.32, 0.37, 0.44));
          const w = new T.Group(); w.position.set(sign * 0.4, 0.94, -0.3);
          this._cube(w, dark, sign * 0.35, 0.12, -0.08, 0.75, 0.13, 0.67);
          this._cube(w, pale, sign * 0.55, 0.15, -0.2, 0.4, 0.09, 0.8);
          group.add(w); wings.push(w);
        }
        this._cube(group, dark, 0, 0.43, -0.9, 0.28, 0.25, 0.8);
        this._cube(group, pale, 0, 0.64, -1.2, 0.18, 0.28, 0.23);
        faceY = 1.32; faceZ = 0.68;
      }
      this._cube(group, 0xf9fff2, -0.2, faceY, faceZ, 0.17, 0.20, 0.05);
      this._cube(group, 0xf9fff2, 0.2, faceY, faceZ, 0.17, 0.20, 0.05);
      this._cube(group, 0x273d4b, -0.17, faceY - 0.01, faceZ + 0.035, 0.085, 0.12, 0.035);
      this._cube(group, 0x273d4b, 0.17, faceY - 0.01, faceZ + 0.035, 0.085, 0.12, 0.035);
      if (e.boss) {
        this._cube(group, 0xffd988, 0, faceY + 0.72, 0, 0.9, 0.15, 0.65, true);
        [-0.33, 0, 0.33].forEach(x => this._cube(group, 0xffdf8d, x, faceY + 0.9, 0, 0.16, 0.30, 0.3, true));
      }
      this._monsterDetails(group, e, faceY, faceZ, pale, dark);
      const size = Number(e.species.scale) || (e.boss ? 1.5 : e.rarity === 'elite' ? 1.18 : shape === 'golem' ? 0.85 : 0.95);
      group.scale.setScalar(size);
      group.position.set(e.x, this._height(e.x, e.z), e.z);
      group.rotation.y = Math.atan2(this.player.x - e.x, this.player.z - e.z);
      group.userData.entityId = e.id;
      // Tiny floating diamonds hint at an encounter without permanent text labels.
      const diamond = this._cube(group, e.boss ? 0xffcf72 : e.rarity === 'elite' ? 0xcfa4ff : e.rarity === 'uncommon' ? 0x8edfff : 0xffefac, 0, e.boss ? 2.7 : shape === 'golem' || shape === 'dragon' ? 2.16 : 1.88, 0, 0.16, 0.16, 0.16, true);
      diamond.rotation.z = Math.PI / 4;
      return { group, legs, wings, diamond, baseScale: size, hitTime: 0, deadAge: -1 };
    }

    _monsterDetails(group, entity, faceY, faceZ, pale, dark) {
      const spec = entity.species;
      if (spec.encounter !== 'random') return;
      const color = spec.accent || pale;
      const top = faceY + 0.57;
      const accessories = Array.isArray(spec.accessories) ? spec.accessories : Array.isArray(spec.accessory) ? spec.accessory : [spec.accessory];
      const cube = (c, x, y, z, sx, sy, sz, glow = false) => this._cube(group, c, x, y, z, sx, sy, sz, glow);
      for (const accessory of accessories) {
        if (accessory === 'leaf-crown' && accessories.includes('antlers')) {
          // A low leaf wreath leaves the taller brown antlers visible. The
          // generic horn placement would put both accessories on the same faces.
          for (let i = 0; i < 6; i++) {
            const a = i / 6 * TAU;
            const leaf = cube(0x8dcd6d, Math.cos(a) * .47, top - .14, Math.sin(a) * .34, .27, .13, .2);
            leaf.rotation.y = -a;
            leaf.rotation.z = i % 2 ? .18 : -.18;
          }
        } else if (accessory === 'leaf-crown' || accessory === 'antlers' || accessory === 'horns' || accessory === 'crystal-horns') {
          const hornColor = accessory === 'antlers' ? 0xb79865 : color;
          for (const sign of [-1, 1]) {
            const antler = cube(hornColor, sign * .34, top + .2, -.04, .16, .6, .17);
            antler.rotation.z = sign * -.3;
            cube(hornColor, sign * .5, top + .39, -.04, .34, .12, .15, accessory === 'crystal-horns');
            if (accessory === 'leaf-crown') cube(0x8dcd6d, sign * .26, top + .25, .15, .29, .13, .21);
          }
        } else if (accessory === 'flower' || accessory === 'halo' || accessory === 'crown') {
          const pieces = accessory === 'flower' ? 5 : 8;
          for (let i = 0; i < pieces; i++) {
            const a = i / pieces * TAU;
            cube(color, Math.cos(a) * .44, top + .18 + (accessory === 'crown' ? i % 2 * .16 : 0), Math.sin(a) * .3, .2, .15, .2, accessory === 'halo');
          }
          if (accessory === 'flower') cube(0xffdc6d, 0, top + .24, 0, .28, .19, .24);
        } else if (accessory === 'scarf' || accessory === 'cape') {
          cube(color, 0, faceY - .22, 0, .88, .17, .77);
          const cloth = cube(color, accessory === 'cape' ? 0 : -.32, faceY - .52, accessory === 'cape' ? -.57 : faceZ + .04, accessory === 'cape' ? .8 : .23, .61, .12);
          cloth.rotation.x = accessory === 'cape' ? -.2 : .1;
          cube(pale, -.32, faceY - .69, faceZ + .11, .23, .09, .04);
        } else if (accessory === 'snow-cap') {
          cube(color, 0, top, 0, .88, .3, .7);
          cube(0xfaf8e8, 0, top - .13, .02, .95, .14, .76);
          cube(0xfaf8e8, .14, top + .27, 0, .27, .27, .26);
        } else if (accessory === 'goggles') {
          cube(dark, 0, faceY + .02, faceZ + .06, .84, .12, .09);
          for (const sign of [-1, 1]) {
            cube(color, sign * .22, faceY, faceZ + .13, .32, .3, .1);
            cube(0x9be0ed, sign * .22, faceY + .03, faceZ + .19, .22, .2, .04, true);
          }
        } else if (accessory === 'satchel' || accessory === 'book' || accessory === 'lantern') {
          // Keep both carried objects readable when a creature has a lantern
          // and a book, including their straps and front faces.
          const side = accessory === 'book' && accessories.includes('lantern') ? -1 : 1;
          cube(dark, side * .53, .95, .05, .11, .7, .12);
          cube(color, side * .55, .48, .15, .4, .43, .38);
          if (accessory === 'book') {
            cube(0xfff5ce, side * .55, .55, .36, .32, .28, .06);
            cube(0x697e79, side * .55, .55, .4, .03, .28, .02);
          } else if (accessory === 'lantern') {
            cube(0xffe59c, .55, .52, .36, .24, .26, .12, true);
            cube(dark, .55, .77, .15, .49, .1, .43);
          } else cube(0xffda7b, .55, .51, .37, .1, .14, .04);
        } else if (accessory === 'crystal-cluster') {
          for (let i = 0; i < 3; i++) {
            const shard = cube(color, (i - 1) * .27, top + .1 + (i === 1 ? .2 : 0), -.25, .21, .65, .21, true);
            shard.rotation.z = (i - 1) * -.35;
          }
        } else if (accessory === 'antenna') {
          for (const sign of [-1, 1]) {
            cube(dark, sign * .24, top + .27, .1, .07, .6, .08);
            cube(color, sign * .24, top + .61, .1, .24, .2, .2, true);
          }
        } else if (accessory === 'shell') {
          cube(color, 0, .86, -.55, 1.17, .74, .5);
          for (let i = 0; i < 3; i++) cube(pale, (i - 1) * .33, 1.26, -.6, .08, .13, .43);
        } else if (accessory === 'wings') {
          for (const sign of [-1, 1]) {
            const wing = cube(color, sign * .73, .94, -.1, .82, .12, .85);
            wing.rotation.z = sign * .2;
          }
        } else if (accessory === 'gears') {
          const gearY = entity.shape === 'mushroom' ? 1.12 : .75;
          const gearZ = entity.shape === 'mushroom' ? .67 : faceZ + .09;
          for (let i = 0; i < 8; i++) {
            const a = i / 8 * TAU;
            const cog = cube(color, Math.cos(a) * .29, gearY + Math.sin(a) * .29, gearZ, .17, .17, .1);
            cog.rotation.z = a;
          }
          cube(0xa6eeec, 0, gearY, gearZ + .05, .2, .2, .07, true);
        } else if (accessory === 'comet-tail') {
          for (let i = 0; i < 5; i++) cube(i % 2 ? pale : color, Math.sin(i * .6) * .2, .5 + i * .08, -.55 - i * .24, .26 - i * .03, .21, .32, i > 2);
        }
      }
      const pattern = spec.pattern || 'spots';
      if (pattern === 'stripe') {
        for (const y of [.43, .66]) cube(color, 0, y, faceZ + .025, .63, .07, .04);
      } else if (pattern === 'checker') {
        for (let i = 0; i < 4; i++) cube(i % 2 ? pale : color, (i % 2 - .5) * .34, .45 + Math.floor(i / 2) * .2, faceZ + .025, .17, .17, .04);
      } else {
        for (let i = 0; i < 3; i++) {
          const mark = cube(color, (i - 1) * .22, .47 + (i % 2) * .17, faceZ + .03, .12, pattern === 'runes' ? .2 : .12, .035, pattern === 'star');
          if (pattern === 'leaf' || pattern === 'runes' || pattern === 'star') mark.rotation.z = Math.PI / 4;
        }
      }
    }

    _listen(target, type, handler, options) {
      target.addEventListener(type, handler, options);
      this._listeners.push([target, type, handler, options]);
    }

    _bindInput() {
      const canvas = this.renderer.domElement;
      this._listen(window, 'resize', () => this._resize());
      this._listen(window, 'blur', () => { this.keys.clear(); this.move.x = 0; this.move.y = 0; });
      this._listen(document, 'visibilitychange', () => {
        this._lastFrame = 0;
        if (document.hidden) { this.keys.clear(); this.move.x = 0; this.move.y = 0; }
        else this._invalidateRender();
      });
      this._listen(window, 'keydown', e => {
        if (!this.started || this.paused || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft'].includes(e.code)) {
          this.keys.add(e.code); e.preventDefault(); this.target = null; this.path = [];
        }
      });
      this._listen(window, 'keyup', e => this.keys.delete(e.code));
      this._listen(canvas, 'contextmenu', e => e.preventDefault());
      this._listen(canvas, 'pointerdown', e => {
        if (!this.started || this.paused) return;
        this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false });
        try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* Older touch browsers. */ }
      });
      this._listen(canvas, 'pointermove', e => {
        const p = this._pointers.get(e.pointerId);
        if (!p || this.paused) return;
        const dx = e.clientX - p.x;
        if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 12) p.moved = true;
        if (p.moved && this._pointers.size === 1) this.rotate(-dx * 0.006);
        p.x = e.clientX; p.y = e.clientY;
      });
      const release = e => {
        const p = this._pointers.get(e.pointerId);
        this._pointers.delete(e.pointerId);
        if (p && !p.moved && this.started && !this.paused && e.type === 'pointerup') this._tap(e.clientX, e.clientY);
      };
      this._listen(canvas, 'pointerup', release);
      this._listen(canvas, 'pointercancel', release);
      this._listen(canvas, 'wheel', e => { if (this.started && !this.paused) { e.preventDefault(); this.zoom(e.deltaY * 0.008); } }, { passive: false });
      this._listen(canvas, 'webglcontextlost', e => { e.preventDefault(); this._contextLost = true; if(this.combatFX?.active)this.combatFX.cancel('context-lost'); this._error('ภาพหยุดชั่วคราว กำลังกู้คืนภาพ 3 มิติ'); });
      this._listen(canvas, 'webglcontextrestored', () => { this._contextLost = false; this._lastFrame = 0; this._invalidateRender(); });
    }

    _tap(clientX, clientY) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this._pointer.set((clientX - rect.left) / rect.width * 2 - 1, -(clientY - rect.top) / rect.height * 2 + 1);
      this._raycaster.setFromCamera(this._pointer, this.camera);
      const groups = this.entities.filter(e => e.alive).map(e => this.entityViews.get(e.id).group);
      const hits = this._raycaster.intersectObjects(groups, true);
      if (hits.length) {
        let object = hits[0].object;
        while (object && !object.userData.entityId) object = object.parent;
        const entity = object && this.entities.find(e => e.id === object.userData.entityId);
        if (entity) { this._approachEntity(entity); return; }
      }
      if (this._raycaster.ray.intersectPlane(this._groundPlane, this._v3)) {
        const target = this._findClear(this._v3.x, this._v3.z);
        if (this._inside(this._v3.x, this._v3.z, 0.4)) this._setTarget(target.x, target.z, 'walk');
      }
    }

    _valid(x, z, radius) {
      if (!this._inside(x, z, 0.5)) return false;
      const r = radius === undefined ? 0.27 : radius;
      if (this._blockedWater(x, z, r)) return false;
      return !this.obstacles.some(o => Math.hypot(x - o.x, z - o.z) < o.r + r);
    }

    _findClear(x, z) {
      x = clamp(Number(x) || 0, -12.8, 12.8); z = clamp(Number(z) || 0, -12.8, 12.8);
      if (this._valid(x, z)) return { x, z };
      for (let r = 0.7; r <= 4; r += 0.6) for (let i = 0; i < 12; i++) {
        const a = TAU * i / 12, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
        if (this._valid(px, pz)) return { x: px, z: pz };
      }
      return { x: 0, z: 3.4 };
    }

    _route(x, z) {
      const sx = Math.round(this.player.x), sz = Math.round(this.player.z), ex = Math.round(x), ez = Math.round(z);
      const key = (a, b) => a + ',' + b;
      const startKey = key(sx, sz), endKey = key(ex, ez);
      const open = [{ x: sx, z: sz, g: 0, h: Math.hypot(ex - sx, ez - sz) }];
      const byKey = new Map([[startKey, open[0]]]), done = new Set();
      let last = open[0], count = 0;
      while (open.length && count++ < 1050) {
        open.sort((a, b) => a.g + a.h - b.g - b.h);
        const cur = open.shift(), ck = key(cur.x, cur.z);
        if (done.has(ck)) continue;
        done.add(ck); last = cur;
        if (ck === endKey || Math.hypot(cur.x - x, cur.z - z) < 0.9) break;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const nx = cur.x + dx, nz = cur.z + dz, nk = key(nx, nz);
          if (done.has(nk) || !this._valid(nx, nz, 0.38)) continue;
          if (dx && dz && (!this._valid(cur.x + dx, cur.z) || !this._valid(cur.x, cur.z + dz))) continue;
          const ng = cur.g + (dx && dz ? 1.414 : 1);
          const prev = byKey.get(nk);
          if (!prev || ng < prev.g) {
            const node = { x: nx, z: nz, g: ng, h: Math.hypot(ex - nx, ez - nz), from: cur };
            byKey.set(nk, node); open.push(node);
          }
        }
      }
      const path = [];
      while (last && last.from) { path.unshift({ x: last.x, z: last.z }); last = last.from; }
      if (this._valid(x, z)) path.push({ x, z });
      return path;
    }

    _setTarget(x, z, type, subject) {
      this.target = { x, z, type, subject };
      this.path = this._route(x, z);
      this.targetMarker.position.set(x, this._height(x, z) + 0.08, z);
      this.targetMarker.visible = true;
      this._focus = null;
    }

    _approachEntity(entity) {
      if (this.paused || this._pendingEncounter || !entity || !entity.alive) return false;
      if (dist2(this.player, entity) < 3.4 && this._encounterCooldown <= 0) { this._encounter(entity); return true; }
      const point = this._findClear(entity.x, entity.z);
      this._setTarget(point.x, point.z, 'monster', entity.id);
      return true;
    }

    _encounter(entity) {
      if (this._pendingEncounter || this._encounterCooldown > 0 || !entity.alive || this.paused) return;
      this._pendingEncounter = true;
      this.target = null;
      this.path = [];
      this.targetMarker.visible = false;
      this.hero.rotation.y = Math.atan2(entity.x - this.player.x, entity.z - this.player.z);
      const view = this.entityViews.get(entity.id);
      if (view) view.group.rotation.y = Math.atan2(this.player.x - entity.x, this.player.z - entity.z);
      if (typeof this.callbacks.onEncounter === 'function') this.callbacks.onEncounter(entity);
      else this._pendingEncounter = false;
    }

    _updateMovement(dt) {
      let x = this.move.x, y = this.move.y;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
      let dx = 0, dz = 0, moving = false;
      if (Math.hypot(x, y) > 0.08) {
        const size = Math.max(1, Math.hypot(x, y)); x /= size; y /= size;
        const c = Math.cos(this._azimuth), s = Math.sin(this._azimuth);
        dx = x * c + y * s; dz = -x * s + y * c;
        this.target = null; this.path = []; this.targetMarker.visible = false; this._focus = null;
      } else if (this.target) {
        if (this.target.type === 'monster') {
          const e = this.entities.find(v => v.id === this.target.subject && v.alive);
          if (!e) { this.target = null; this.path = []; }
          else if (dist2(this.player, e) < 3.3) { this._encounter(e); }
          else if (!this.path.length || Math.hypot(this.target.x - e.x, this.target.z - e.z) > 1.4) {
            const spot = this._findClear(e.x, e.z); this._setTarget(spot.x, spot.z, 'monster', e.id);
          }
        } else if (this.target.type === 'gather' && dist2(this.player, this.target) < 2.4) {
          const resource = this.resources.find(v => v.id === this.target.subject);
          this.target = null; this.path = []; this.targetMarker.visible = false;
          if (resource) this._completeGather(resource);
        }
        if (this.path.length) {
          const p = this.path[0], d = Math.hypot(p.x - this.player.x, p.z - this.player.z);
          if (d < 0.19) this.path.shift();
          else { dx = (p.x - this.player.x) / d; dz = (p.z - this.player.z) / d; }
        } else if (this.target && this.target.type === 'walk') {
          this.target = null; this.targetMarker.visible = false;
        }
      }
      if (dx || dz) {
        const speed = this.keys.has('ShiftLeft') ? 5.3 : 4.0;
        const step = dt * speed;
        let nx = this.player.x + dx * step, nz = this.player.z + dz * step;
        if (this._valid(nx, nz)) { this.player.x = nx; this.player.z = nz; moving = true; }
        else {
          if (this._valid(nx, this.player.z)) { this.player.x = nx; moving = true; }
          if (this._valid(this.player.x, nz)) { this.player.z = nz; moving = true; }
        }
        const desired = Math.atan2(dx, dz);
        const difference = Math.atan2(Math.sin(desired - this.hero.rotation.y), Math.cos(desired - this.hero.rotation.y));
        this.hero.rotation.y += difference * Math.min(1, dt * 14);
      }
      if (moving) this._walkTime += dt * 10;
      const stride = moving ? Math.sin(this._walkTime) * 0.52 : 0;
      this.heroLegs[0].rotation.x = lerp(this.heroLegs[0].rotation.x, stride, Math.min(1, dt * 15));
      this.heroLegs[1].rotation.x = lerp(this.heroLegs[1].rotation.x, -stride, Math.min(1, dt * 15));
      this.heroArms[0].rotation.x = lerp(this.heroArms[0].rotation.x, -stride * 0.6, Math.min(1, dt * 15));
      if (this._attackTime <= 0) this.heroArms[1].rotation.x = lerp(this.heroArms[1].rotation.x, stride * 0.45 - 0.2, Math.min(1, dt * 15));
      this.hero.position.set(this.player.x, this._height(this.player.x, this.player.z) + (moving && !this.reducedMotion ? Math.abs(Math.sin(this._walkTime)) * 0.05 : 0), this.player.z);
      this.heroShadow.position.set(this.player.x, this._height(this.player.x, this.player.z) + 0.022, this.player.z);
    }

    _updateActors(dt, animate) {
      const t = this._age;
      let retired = false;
      for (const e of this.entities) {
        const v = this.entityViews.get(e.id);
        if (!v) continue;
        if (!e.alive) {
          if (v.deadAge >= 0) {
            v.deadAge += dt;
            const s = Math.max(0, 1 - v.deadAge / 0.5);
            v.group.scale.setScalar(v.baseScale * s);
            if (!this.reducedMotion) v.group.rotation.y += dt * 5;
            v.group.position.y += dt * 0.35;
            if (s === 0) {
              this.actorGroup.remove(v.group);
              this.entityViews.delete(e.id);
              this._actorPartsDirty = true;
              retired = true;
            }
          }
          continue;
        }
        if (animate) {
          e.wander -= dt;
          if (e.wander < 0) {
            e.heading = Math.random() * TAU;
            e.wander = 2 + Math.random() * 4;
            if (Math.hypot(e.x - e.homeX, e.z - e.homeZ) > 2.3) e.heading = Math.atan2(e.homeX - e.x, e.homeZ - e.z);
          }
          const d = dist2(this.player, e);
          if (d > 2.4 && e.wander > 1.2 && !e.boss) {
            const speed = e.shape === 'bat' ? 0.35 : e.shape === 'golem' ? 0.15 : 0.24;
            const nx = e.x + Math.sin(e.heading) * dt * speed, nz = e.z + Math.cos(e.heading) * dt * speed;
            if (this._valid(nx, nz, 0.45)) { e.x = nx; e.z = nz; }
            else e.heading += Math.PI * 0.8;
          }
          const facing = d < 5 ? Math.atan2(this.player.x - e.x, this.player.z - e.z) : e.heading;
          const delta = Math.atan2(Math.sin(facing - v.group.rotation.y), Math.cos(facing - v.group.rotation.y));
          v.group.rotation.y += delta * Math.min(1, dt * 3);
        }
        let bob = 0;
        if (!this.reducedMotion) {
          if (e.shape === 'bat') bob = 0.28 + Math.sin(t * 3.6 + e.phase) * 0.13;
          else if (e.shape === 'slime') bob = Math.abs(Math.sin(t * 2.8 + e.phase)) * 0.18;
          else bob = Math.sin(t * 2 + e.phase) * 0.025;
        }
        v.group.position.set(e.x, this._height(e.x, e.z) + bob, e.z);
        const squash = e.shape === 'slime' && !this.reducedMotion ? 1 + Math.sin(t * 5.6 + e.phase * 2) * 0.05 : 1;
        const hitScale = v.hitTime > 0 ? 1 + Math.sin(v.hitTime * 30) * 0.07 : 1;
        v.hitTime = Math.max(0, v.hitTime - dt);
        v.group.scale.set(v.baseScale / squash * hitScale, v.baseScale * squash * hitScale, v.baseScale / squash * hitScale);
        if (!this.reducedMotion) {
          v.wings.forEach((w, i) => w.rotation.z = Math.sin(t * (e.shape === 'bat' ? 10 : 4) + e.phase) * 0.32 * (i ? -1 : 1));
          v.legs.forEach((leg, i) => leg.rotation.x = animate ? Math.sin(t * 5 + e.phase + i * Math.PI) * 0.14 : 0);
          v.diamond.rotation.y = t * 1.1;
        }
      }
      if (retired) this.entities = this.entities.filter(e => e.alive || this.entityViews.has(e.id));
      const petX = this.player.x - 1.0, petZ = this.player.z + 0.65;
      this.pet.position.x = lerp(this.pet.position.x, petX, Math.min(1, dt * 3.3));
      this.pet.position.z = lerp(this.pet.position.z, petZ, Math.min(1, dt * 3.3));
      this.pet.position.y = this._height(this.pet.position.x, this.pet.position.z) + 1.4 + (this.reducedMotion ? 0 : Math.sin(t * 3.3) * 0.09);
      this.pet.rotation.y = this.hero.rotation.y;
      this.petWings.forEach((w, i) => w.rotation.z = (this.reducedMotion ? 0 : Math.sin(t * 8) * 0.35) * (i ? -1 : 1));
      if (this.petOrbit) {
        this.petOrbit.rotation.y = this.reducedMotion ? 0 : t * 1.1;
        this.petOrbit.position.y = this.reducedMotion ? 0 : Math.sin(t * 2.1) * 0.045;
      }
      if (this._attackTime > 0) {
        this._attackTime -= dt;
        this.heroArms[1].rotation.x = -Math.sin((0.6 - this._attackTime) * 8) * 1.5 - 0.2;
        this.heroArms[1].rotation.z = Math.sin((0.6 - this._attackTime) * 8) * -0.4;
      } else this.heroArms[1].rotation.z *= 0.8;
    }

    _particle(x, y, z, color, vx, vy, vz, life, scale, gravity) {
      const cap = this.quality === 'low' ? 100 : 220;
      if (this._particles.length >= cap) this._particles.splice(0, this._particles.length - cap + 1);
      this._particles.push({ x, y, z, color, vx, vy, vz, life, total: life, scale, gravity: gravity === undefined ? 4.4 : gravity, spin: Math.random() * TAU });
      this._invalidateRender();
    }

    _burst(x, y, z, color, count) {
      if (this.reducedMotion) count = Math.min(count, 10);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU, v = 0.7 + Math.random() * 2.6;
        this._particle(x, y, z, i % 4 ? color : 0xffe7a3, Math.cos(a) * v, 1 + Math.random() * 3, Math.sin(a) * v, 0.55 + Math.random() * 0.7, 0.08 + Math.random() * 0.1);
      }
    }

    _ring(x, z, color, size) {
      if (this.reducedMotion) return;
      if (this._rings.length >= 12) {
        const old = this._rings.shift(); this.effectsGroup.remove(old.mesh); old.mesh.geometry.dispose(); old.mesh.material.dispose();
      }
      const geo = new THREE.RingGeometry(0.83, 1.0, 28);
      const mat = new THREE.MeshBasicMaterial({ color: this._renderColor(color), transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, this._height(x, z) + 0.07, z);
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale.setScalar(0.2);
      this.effectsGroup.add(mesh);
      this._rings.push({ mesh, life: 0.6, size: size || 2 });
      this._invalidateRender();
    }

    _updateEffects(dt) {
      for (let i = this._particles.length - 1; i >= 0; i--) {
        const p = this._particles[i];
        p.life -= dt;
        if (p.life <= 0) { this._particles.splice(i, 1); continue; }
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      }
      this._particleMesh.count = this._particles.length;
      this._particles.forEach((p, i) => {
        const shrink = Math.min(1, p.life / 0.28);
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.rotation.set(this._age * 2 + p.spin, p.spin, this._age + p.spin);
        this._dummy.scale.setScalar(Math.max(0.001, p.scale * shrink));
        this._dummy.updateMatrix();
        this._particleMesh.setMatrixAt(i, this._dummy.matrix);
        this._particleMesh.setColorAt(i, this._renderColor(p.color, this._color));
      });
      this._particleMesh.instanceMatrix.needsUpdate = true;
      if (this._particleMesh.instanceColor) this._particleMesh.instanceColor.needsUpdate = true;
      for (let i = this._rings.length - 1; i >= 0; i--) {
        const r = this._rings[i]; r.life -= dt;
        if (r.life <= 0) {
          this.effectsGroup.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh.material.dispose(); this._rings.splice(i, 1);
        } else {
          r.mesh.scale.setScalar(0.2 + (1 - r.life / 0.6) * r.size);
          r.mesh.material.opacity = r.life / 0.6 * 0.7;
        }
      }
    }

    _updateAmbient(dt) {
      const t = this._age;
      if (!this.reducedMotion) {
        this.clouds.forEach(c => { c.group.position.x += dt * c.speed; if (c.group.position.x > 45) c.group.position.x = -45; });
        this.waterfalls.forEach(w => w.stripes.forEach((s, i) => s.position.y = 1.6 - ((t * 1.3 + i * 0.54) % 3.35)));
        if (this.portalGlyphs) this.portalGlyphs.rotation.z = Math.sin(t * 0.16) * 0.08;
        if (this.portalDisc) this.portalDisc.material.opacity = 0.26 + Math.sin(t * 1.8) * 0.06;
      }
      this._fireTime -= dt;
      if (this._fireTime <= 0 && !this.reducedMotion) {
        this._fireTime = this.quality === 'low' ? 0.32 : 0.16;
        const f = this.firePosition;
        this._particle(f.x + (Math.random() - 0.5) * 0.26, f.y + 0.5, f.z + (Math.random() - 0.5) * 0.26, Math.random() > 0.5 ? 0xffcc75 : 0xf9985d, (Math.random() - 0.5) * 0.2, 0.7 + Math.random() * 0.5, 0.05, 0.8, 0.12, -0.1);
      }
      this._ambTime -= dt;
      if (this._ambTime <= 0 && !this.reducedMotion) {
        this._ambTime = this.quality === 'low' ? 0.8 : this.biome === 2 ? 0.16 : 0.32;
        const x = this.player.x + (Math.random() - 0.5) * 17, z = this.player.z + (Math.random() - 0.5) * 17;
        if (this._inside(x, z)) {
          const snow = this.biome === 2, dust = this.biome === 3;
          this._particle(x, 0.8 + Math.random() * 2.5, z, snow ? 0xfaffff : dust ? 0xf5c281 : this.p.accent, dust ? 0.27 : 0.1, snow ? -0.38 : 0.14, 0.08, snow ? 3.6 : 2.6, snow ? 0.055 : 0.04, 0);
        }
        if (this.portal) this._particle(6.3 + (Math.random() - 0.5) * 1.8, 1 + Math.random() * 1.8, -7.6, this.p.crystal, 0, 0.4, 0, 1.4, 0.06, 0);
      }
      if (this.targetMarker.visible && !this.reducedMotion) this.targetMarker.scale.setScalar(1 + Math.sin(t * 6) * 0.1);
    }

    _updateCamera(dt) {
      let x = this.player.x, z = this.player.z;
      if (this._focus && this._focus.until > this._age) { x = this._focus.x; z = this._focus.z; }
      else this._focus = null;
      // Follow only partway: the island stays legible and the view feels calm.
      const targetX = clamp(x * 0.72, -8, 8), targetZ = clamp(z * 0.72 - 0.5, -8, 8);
      const k = Math.min(1, dt * (this.reducedMotion ? 8 : 4));
      this._cameraTarget.x = lerp(this._cameraTarget.x, targetX, k);
      this._cameraTarget.z = lerp(this._cameraTarget.z, targetZ, k);
      this.camera.position.set(this._cameraTarget.x + Math.sin(this._azimuth) * 22, 18.5, this._cameraTarget.z + Math.cos(this._azimuth) * 22);
      this.camera.lookAt(this._cameraTarget.x, 0.2, this._cameraTarget.z);
    }

    _syncActorInstances() {
      if (this._actorPartsDirty) {
        this._actorParts = [];
        this._actorGlowParts = [];
        this.actorGroup.traverse(part => {
          if (!part.isMesh || part.geometry !== this.boxGeo) return;
          (part.material.isMeshBasicMaterial ? this._actorGlowParts : this._actorParts).push(part);
          // Raycaster still visits these meshes; rendering uses the instances.
          part.visible = false;
        });
        [[this._actorMesh, this._actorParts], [this._actorGlowMesh, this._actorGlowParts]].forEach(([mesh, parts]) => {
          mesh.count = Math.min(parts.length, mesh.instanceMatrix.count);
          for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, parts[i].material.color);
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        });
        this._actorPartsDirty = false;
      }
      this.actorGroup.updateMatrixWorld(true);
      [[this._actorMesh, this._actorParts], [this._actorGlowMesh, this._actorGlowParts]].forEach(([mesh, parts]) => {
        for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, parts[i].matrixWorld);
        mesh.instanceMatrix.needsUpdate = true;
      });
    }

    _invalidateRender() { this._renderDirty = true; }

    _resize() {
      if (!this.renderer) return;
      const width = Math.max(1, this.container.clientWidth || window.innerWidth);
      const height = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.renderer.setSize(width, height, false);
      const aspect = width / height;
      const half = this._viewHeight * (aspect < 0.85 ? 1.16 : 1);
      this.camera.left = -half * aspect;
      this.camera.right = half * aspect;
      this.camera.top = half;
      this.camera.bottom = -half;
      this.camera.updateProjectionMatrix();
      this._invalidateRender();
    }

    _animate(now) {
      if (this.disposed) return;
      this._frame = requestAnimationFrame(this._animate);
      if (document.hidden || this._contextLost) { this._lastFrame = 0; return; }
      const elapsed = this._lastFrame ? Math.max(0, (now - this._lastFrame) / 1000) : 1 / 60;
      this._lastFrame = now;
      const cinematic = !!this.combatFX?.active;
      const still = this.paused && !cinematic;
      // Questions and menus keep their last world frame. A lightweight RAF
      // still notices a new cinematic, without spending GPU time behind UI.
      if (still && this._renderDirty === false) return;
      // Keep one refresh pending after a cinematic, including a skip/cancel
      // between frames, so restored camera and removed effects are painted.
      this._renderDirty = cinematic;
      const dt = still ? 0 : Math.min(0.05, elapsed);
      this._age += dt;
      if (!still) this._fps = lerp(this._fps, 1 / Math.max(0.001, elapsed), 0.04);
      const active = this.started && !this.paused && !this._pendingEncounter && !this.combatFX?.active;
      this._encounterCooldown = Math.max(0, this._encounterCooldown - dt);
      this._gatherCooldown = Math.max(0, this._gatherCooldown - dt);
      if (active) {
        this._updateMovement(dt);
        for (let i = this._respawns.length - 1; i >= 0; i--) {
          const r = this._respawns[i]; r.time -= dt;
          if (r.time <= 0) {
            this._spawn(this._randomSpecies(r.species), r.x, r.z);
            this._respawns.splice(i, 1);
          }
        }
      }
      this._updateActors(dt, active);
      if (!still) this._updateAmbient(dt);
      this._updateEffects(dt);
      this._syncActorInstances();
      if (this._buildBirths.some(v => this._age - v < 0.4)) this._updateBuilds();
      // Freeze normal follow for every FX tier. Lower tiers intentionally keep
      // the existing view; upper tiers own and restore their cinematic camera.
      if (!still && !cinematic) this._updateCamera(dt);
      // Cinematics use wall time; capped physics steps must not stretch a
      // 1–4 second celebration into a long wait on a slower tablet/GPU.
      if (this.combatFX?.active) this.combatFX.update(elapsed);
      this._nearbyTime -= dt;
      if (this._nearbyTime <= 0) {
        this._nearbyTime = 0.4;
        const nearest = this.nearestMonster();
        if (typeof this.callbacks.onNearby === 'function') this.callbacks.onNearby(nearest ? { type: 'monster', kind: 'monster', name: nearest.name, id: nearest.id, distance: dist2(this.player, nearest), hp: nearest.hp, maxHp: nearest.maxHp, boss: nearest.boss, entity: nearest } : null);
      }
      // Canvas throttles continuous animation internally. This single redraw
      // must bypass that throttle after resize (which clears the bitmap) or
      // after FX cleanup; there may be no subsequent frame to repair it.
      if (this.renderer.isSoftwareRenderer && this.paused && !this.combatFX?.active) this.renderer._lastRender = 0;
      this.renderer.render(this.scene, this.camera);
    }

    start() {
      this.started = true;
      this.setPaused(false);
      return this;
    }

    setPaused(value) {
      const changed = this.paused !== !!value;
      const markerWasVisible = !!this.targetMarker?.visible;
      this.paused = !!value;
      if (changed) this._lastFrame = 0;
      if (changed || markerWasVisible) this._invalidateRender();
      this.move.x = 0; this.move.y = 0;
      this.keys.clear(); this._pointers.clear();
      this.target = null; this.path = [];
      if (this.targetMarker) this.targetMarker.visible = false;
      if (!value) { this._pendingEncounter = false; this._encounterCooldown = 0.35; }
    }

    setMove(x, y) {
      if (this.paused || !this.started) { this.move.x = 0; this.move.y = 0; return; }
      this.move.x = clamp(Number(x) || 0, -1, 1);
      this.move.y = clamp(Number(y) || 0, -1, 1);
    }

    setQuality(quality) {
      this.quality = quality === 'low' ? 'low' : 'high';
      if (!this.renderer) return;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality === 'low' ? 1 : 1.5));
      this.renderer.shadowMap.enabled = this.quality !== 'low';
      if (this.worldGroup) this.worldGroup.children.forEach(mesh => { if (mesh.userData.biomeDetail) mesh.visible = this.quality !== 'low'; });
      if (this.quality === 'low' && this._particles.length > 100) this._particles.splice(0, this._particles.length - 100);
      this._resize();
    }

    setReducedMotion(value) {
      if (this.reducedMotion !== !!value) this._invalidateRender();
      this.reducedMotion = !!value;
    }
    setEquipment(value) {
      const input = value || {};
      const next = {};
      ['weaponTier', 'toolTier', 'petTier'].forEach(key => {
        const number = input[key] === undefined ? this.equipment[key] : Number(input[key]);
        next[key] = clamp(Math.floor(Number.isFinite(number) ? number : 0), 0, 4);
      });
      if (this._appliedEquipment && Object.keys(next).every(key => next[key] === this._appliedEquipment[key])) return { ...this.equipment };
      this.equipment = next;
      if (!this.swordBlade || !this.petOrbit) return { ...next };
      const tiers = [
        { blade: 0xc8d7d7, guard: 0xb9a382, tip: 0xe0e9da, spell: 0xbbe3dd, accent: 0xffe4a0 },
        { blade: 0xba8957, guard: 0x81664d, tip: 0xf1d7a1, spell: 0xe8c48b, accent: 0xffe7b0 },
        { blade: 0xa9bdcd, guard: 0x627b91, tip: 0xe4f2f6, spell: 0xb5d4ef, accent: 0xf0f9ff },
        { blade: 0x76dfe1, guard: 0xa38ac4, tip: 0xc8fff2, spell: 0x84f3ef, accent: 0xded0ff },
        { blade: 0xffc45e, guard: 0xd9934f, tip: 0xfff3b5, spell: 0xffd064, accent: 0xfff5d0 }
      ];
      const tier = next.weaponTier, style = tiers[tier], length = 0.7 + tier * 0.075;
      this.swordBlade.material = this._material(style.blade, tier === 3 || tier === 4);
      this.swordBlade.scale.set(0.14 + tier * 0.018, length, 0.08 + tier * 0.008);
      this.swordBlade.position.y = 0.10 + length / 2;
      this.swordGuard.material = this._material(style.guard);
      this.swordGuard.scale.x = 0.4 + tier * 0.035;
      this.swordTip.material = this._material(style.tip, true);
      this.swordTip.position.y = 0.10 + length + 0.06;
      this.swordTip.scale.set(0.08 + tier * 0.012, 0.12, 0.07 + tier * 0.007);
      this._spellColor = style.spell;
      this._spellAccent = style.accent;
      const charm = [0xffd982, 0xffd982, 0xcab1ff, 0x91f0df, 0xffda7e][next.petTier];
      this.petCharms.forEach((mesh, index) => {
        mesh.material = this._material(index ? new THREE.Color(charm).lerp(new THREE.Color(0xffffff), 0.4).getHex() : charm, true);
      });
      this.petOrbit.scale.setScalar(next.petTier ? 1 + (next.petTier - 1) * 0.1 : 0);
      // Material category can change between lit metal and emissive crystal;
      // rebuild both instance lists so GPU and software paths stay identical.
      this._actorPartsDirty = true;
      this._appliedEquipment = { ...next };
      this._invalidateRender();
      return { ...next };
    }
    rotate(delta) {
      this._azimuth += clamp(Number(delta) || 0, -0.6, 0.6);
      if (this.paused && !this.combatFX?.active) this._updateCamera(0);
      this._invalidateRender();
    }
    zoom(delta) { this._viewHeight = clamp(this._viewHeight + (Number(delta) || 0), 6.8, 18); this._resize(); }

    nearestMonster() {
      let nearest = null, distance = Infinity;
      for (const e of this.entities) if (e.alive) {
        const d = dist2(this.player, e);
        if (d < distance) { nearest = e; distance = d; }
      }
      return nearest;
    }

    engageNearest() {
      return this._approachEntity(this.nearestMonster());
    }

    gather(preferredKind) {
      if (this.paused || !this.started || this._gatherCooldown > 0) return null;
      let resource = null, distance = Infinity;
      for (const r of this.resources) {
        if (preferredKind && r.kind !== preferredKind) continue;
        const d = dist2(this.player, r);
        if (d < distance) { resource = r; distance = d; }
      }
      if (!resource) return null;
      if (distance > 3) {
        const spot = this._findClear(resource.x, resource.z);
        this._setTarget(spot.x, spot.z, 'gather', resource.id);
        return null;
      }
      this._completeGather(resource);
      return resource.kind;
    }

    _completeGather(resource) {
      if (this._gatherCooldown > 0) return;
      this._gatherCooldown = 1.0;
      this.hero.rotation.y = Math.atan2(resource.x - this.player.x, resource.z - this.player.z);
      this._attackTime = 0.6;
      this._burst(resource.x, resource.y, resource.z, resource.kind === 'wood' ? 0xd4ad73 : resource.kind === 'crystal' ? this.p.crystal : 0xc1c8c6, 16);
      this._ring(resource.x, resource.z, this.p.accent, 1.1);
      if (typeof this.callbacks.onGather === 'function') this.callbacks.onGather(resource.kind);
    }

    hit(id, damage) {
      const entity = this.entities.find(e => e.id === id);
      if (!entity || !entity.alive) return { defeated: false, entity: entity || null };
      const amount = Math.max(1, Math.floor(Number(damage) || 1));
      entity.hp = Math.max(0, entity.hp - amount);
      const view = this.entityViews.get(id);
      if (view) view.hitTime = 0.4;
      this.hero.rotation.y = Math.atan2(entity.x - this.player.x, entity.z - this.player.z);
      this._attackTime = 0.6;
      const start = { x: this.player.x, z: this.player.z };
      const count = this.reducedMotion ? 4 : 24;
      for (let i = 0; i < count; i++) {
        const t = i / count;
        this._particle(lerp(start.x, entity.x, t), 1.0 + Math.sin(t * Math.PI) * 1.1, lerp(start.z, entity.z, t), i % 3 ? this._spellColor : this._spellAccent, (Math.random() - 0.5) * 0.6, 0.2, (Math.random() - 0.5) * 0.6, 0.3 + t * 0.35, 0.12, 0.5);
      }
      this._ring(entity.x, entity.z, this._spellAccent, entity.boss ? 3 : 1.8);
      this._burst(entity.x, 1.0, entity.z, entity.color, 12);
      if (entity.hp <= 0) this.defeat(id);
      return { defeated: !entity.alive, entity };
    }

    defeat(id) {
      const entity = this.entities.find(e => e.id === id);
      if (!entity || !entity.alive) return entity || null;
      entity.hp = 0;
      entity.alive = false;
      const view = this.entityViews.get(id);
      if (view) view.deadAge = 0;
      this._burst(entity.x, 1.0, entity.z, this.p.accent, entity.boss ? 62 : 32);
      this._ring(entity.x, entity.z, this.p.crystal, entity.boss ? 4 : 2.2);
      if (!entity.boss || entity.species.encounter === 'random') this._respawns.push({ species: entity.species, x: entity.homeX, z: entity.homeZ, time: 18 + Math.random() * 8 });
      this._pendingEncounter = false;
      return entity;
    }

    setBiome(index) {
      const next = clamp(Math.floor(Number(index) || 0), 0, 3);
      if (this.combatFX?.active) this.combatFX.cancel('world-change');
      this.biome = next;
      this._generateWorld();
      this._cameraTarget = { x: 0, z: 1.4 };
      this._focus = null;
      this._updateCamera(1);
      return next;
    }

    spawnBoss() {
      const existing = this.entities.find(e => e.guardian && e.alive);
      if (existing) return existing;
      const species = this._species(true)[0];
      const e = this._spawn(species, 1.8, -2.7);
      this._burst(e.x, 0.7, e.z, this.p.accent, 50);
      this._ring(e.x, e.z, this.p.crystal, 3.5);
      return e;
    }

    build(type) {
      if (this._buildRecords.length >= 128) return null;
      const i = this._buildRecords.length;
      const record = { x: -8 + i % 4, y: this._height(-6.5, 7) + 0.6 + Math.floor(i / 16), z: 5.5 + Math.floor(i / 4) % 4, type: Object.prototype.hasOwnProperty.call(BLOCK_COLORS, type) ? type : 'wood' };
      this._buildRecords.push(record);
      this._buildBirths.push(this._age);
      this._updateBuilds();
      this._burst(record.x, record.y + 0.5, record.z, BLOCK_COLORS[record.type], 18);
      this._ring(record.x, record.z, this.p.accent, 1.4);
      this._focus = { x: -5.2, z: 6.0, until: this._age + 1.7 };
      return { ...record };
    }

    restoreBuilds(list) {
      this._buildRecords = (Array.isArray(list) ? list : []).slice(0, 128).filter(b => b && [b.x, b.y, b.z].every(Number.isFinite) && Object.prototype.hasOwnProperty.call(BLOCK_COLORS, b.type)).map(b => ({ x: clamp(b.x, -12, 12), y: clamp(b.y, 0, 10), z: clamp(b.z, -12, 12), type: b.type }));
      this._buildBirths = this._buildRecords.map(() => -10);
      this._updateBuilds();
      this._invalidateRender();
    }

    _updateBuilds() {
      if (!this._buildMesh) return;
      this._buildMesh.count = this._buildRecords.length;
      this._buildRecords.forEach((b, i) => {
        const progress = this.reducedMotion ? 1 : clamp((this._age - (this._buildBirths[i] || 0)) / 0.32, 0.01, 1);
        const s = 0.94 * (1 - Math.pow(1 - progress, 3));
        this._dummy.position.set(b.x, b.y, b.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(s, s, s);
        this._dummy.updateMatrix();
        this._buildMesh.setMatrixAt(i, this._dummy.matrix);
        this._buildMesh.setColorAt(i, this._renderColor(BLOCK_COLORS[b.type], this._color));
      });
      this._buildMesh.instanceMatrix.needsUpdate = true;
      if (this._buildMesh.instanceColor) this._buildMesh.instanceColor.needsUpdate = true;
    }

    celebrate(kind) {
      const colors = kind === 'craft' ? [0xffd180, 0xa2eee5, 0xffedb7] : [0xf7b3cc, 0xa4eacb, 0xffdb88, 0xc6b9ef];
      const count = this.reducedMotion ? 10 : 56;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU, speed = 0.5 + Math.random() * 2.2;
        this._particle(this.player.x, 1.1, this.player.z, colors[i % colors.length], Math.sin(a) * speed, 2.4 + Math.random() * 2.8, Math.cos(a) * speed, 1 + Math.random() * 0.7, 0.08 + Math.random() * 0.08, 3.5);
      }
      this._ring(this.player.x, this.player.z, this.p.accent, 2.5);
      this._attackTime = 0.6;
    }

    getStats() {
      const info = this.renderer && this.renderer.info.render;
      return { fps: Math.round(this.renderer && this.renderer.isSoftwareRenderer ? this.renderer.fps : this._fps), drawCalls: info ? info.calls : 0, triangles: info ? info.triangles : 0, activeMonsters: this.entities.filter(e => e.alive).length, rarityCounts: Object.fromEntries(['common','uncommon','elite','boss'].map(rarity=>[rarity,this.entities.filter(e=>e.alive&&e.rarity===rarity).length])), camera: {position:this.camera.position.toArray(),quaternion:this.camera.quaternion.toArray(),zoom:this.camera.zoom,left:this.camera.left,right:this.camera.right,top:this.camera.top,bottom:this.camera.bottom}, encounters: this.entities.filter(e=>e.alive).map(e=>{const v=new THREE.Vector3(e.x,this._height(e.x,e.z)+.85,e.z).project(this.camera);const rect=this.renderer.domElement.getBoundingClientRect();return {id:e.id,speciesId:e.speciesId,name:e.name,rarity:e.rarity,tier:e.tier,guardian:e.guardian,hp:e.hp,maxHp:e.maxHp,x:e.x,z:e.z,screen:{x:rect.left+(v.x+1)*rect.width/2,y:rect.top+(1-v.y)*rect.height/2,inViewport:Math.abs(v.x)<=1&&Math.abs(v.y)<=1&&v.z>=-1&&v.z<=1}};}), particleCount: this._particles.length, biome: this.biome, landscape: ['plains-river', 'mushroom-crystal', 'snow-taiga', 'ember-badlands'][this.biome], landscapeBlocks: this._landscapeBlocks || 0, waterTiles: this.waterTiles ? this.waterTiles.size : 0, builtBlocks: this._buildRecords.length, software: !!(this.renderer && this.renderer.isSoftwareRenderer) };
    }

    dispose() {
      if (this.disposed) return;
      this.disposed = true;
      this.combatFX?.dispose();
      cancelAnimationFrame(this._frame);
      this._listeners.forEach(([target, type, handler, options]) => target.removeEventListener(type, handler, options));
      this._listeners = [];
      this._disposable.forEach(o => o.dispose && o.dispose());
      this._materials.forEach(m => m.dispose());
      this._rings.forEach(r => { r.mesh.geometry.dispose(); r.mesh.material.dispose(); });
      (this._heroShadowAssets || []).concat(this._targetAssets || []).forEach(o => o.dispose());
      if (this.boxGeo) this.boxGeo.dispose();
      if (this.solidMat) this.solidMat.dispose();
      if (this.glowMat) this.glowMat.dispose();
      if (this.voxelMat) this.voxelMat.dispose();
      if (this.voxelTexture) this.voxelTexture.dispose();
      [this._actorMesh, this._actorGlowMesh, this._particleMesh, this._buildMesh].forEach(m => { if (m && m.dispose) m.dispose(); });
      if (this.renderer) { this.renderer.dispose(); this.renderer.domElement.remove(); }
    }
  }

  window.WordcraftWorld = WordcraftWorld;
})();
