/* Canvas fallback: the same Three.js scene, camera and instances, projected in 3D. */
(function () {
  'use strict';
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const BOX_FACES = [
    { corners: [0, 3, 7, 4], axis: 0, sign: -1 },
    { corners: [1, 5, 6, 2], axis: 0, sign: 1 },
    { corners: [0, 4, 5, 1], axis: 1, sign: -1 },
    { corners: [3, 2, 6, 7], axis: 1, sign: 1 },
    { corners: [0, 1, 2, 3], axis: 2, sign: -1 },
    { corners: [4, 7, 6, 5], axis: 2, sign: 1 }
  ];
  const CORNERS = [[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];

  class WordcraftSoftwareRenderer {
    constructor() {
      this.isSoftwareRenderer = true;
      this.domElement = document.createElement('canvas');
      this.ctx = this.domElement.getContext('2d', { alpha: false });
      if (!this.ctx) throw new Error('Canvas2D is unavailable');
      this.shadowMap = { enabled: false, type: null };
      this.info = { render: { calls: 0, triangles: 0 }, memory: { geometries: 0, textures: 0 } };
      this._width = 1; this._height = 1; this._ratio = 1;
      this._vp = new THREE.Matrix4();
      this._world = new THREE.Matrix4();
      this._instance = new THREE.Matrix4();
      this._mvp = new THREE.Matrix4();
      this._inverse = new THREE.Matrix4();
      this._color = new THREE.Color();
      this._cameraDir = new THREE.Vector3();
      this._faces = [];
      this._styleCache = new Map();
      this._lastRender = 0;
      this.fps = 24;
      this._disposed = false;
    }

    setPixelRatio(ratio) { this._ratio = Math.min(1, Number(ratio) || 1); this.setSize(this._width, this._height, false); }
    setSize(width, height, updateStyle) {
      this._width = Math.max(1, Math.floor(width)); this._height = Math.max(1, Math.floor(height));
      this.domElement.width = Math.max(1, Math.floor(this._width * this._ratio));
      this.domElement.height = Math.max(1, Math.floor(this._height * this._ratio));
      if (updateStyle !== false) { this.domElement.style.width = this._width + 'px'; this.domElement.style.height = this._height + 'px'; }
    }
    setClearColor(color) { this._clearColor = new THREE.Color(color); }
    getPixelRatio() { return this._ratio; }

    _style(r, g, b, shade) {
      const rr = clamp(Math.round(r * shade * 255), 0, 255), gg = clamp(Math.round(g * shade * 255), 0, 255), bb = clamp(Math.round(b * shade * 255), 0, 255);
      const key = (rr << 16) | (gg << 8) | bb;
      if (!this._styleCache.has(key)) this._styleCache.set(key, 'rgb(' + rr + ',' + gg + ',' + bb + ')');
      return this._styleCache.get(key);
    }

    _project(x, y, z, e) {
      const w = e[3] * x + e[7] * y + e[11] * z + e[15];
      if (Math.abs(w) < 1e-8) return null;
      const nx = (e[0] * x + e[4] * y + e[8] * z + e[12]) / w;
      const ny = (e[1] * x + e[5] * y + e[9] * z + e[13]) / w;
      const nz = (e[2] * x + e[6] * y + e[10] * z + e[14]) / w;
      return { x: (nx + 1) * this.domElement.width * .5, y: (1 - ny) * this.domElement.height * .5, z: nz };
    }

    _face(points, rgb, normal, opacity, basic, background) {
      if (points.some(p => !p)) return;
      const cw = this.domElement.width, ch = this.domElement.height;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, depth = 0;
      let allNear = true, allFar = true;
      for (const p of points) {
        minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
        depth += p.z; if (p.z >= -1) allNear = false; if (p.z <= 1) allFar = false;
      }
      if (allNear || allFar || maxX < 0 || maxY < 0 || minX > cw || minY > ch || (maxX - minX) * (maxY - minY) < .1) return;
      const shade = basic ? 1 : .56 + .49 * Math.max(0, normal[0] * -.45 + normal[1] * .82 + normal[2] * .35);
      this._faces.push({ points, color: this._style(rgb[0], rgb[1], rgb[2], shade), opacity, depth: background ? 1e6 : depth / points.length });
    }

    _box(geometry, world, material, rgb, opacity, skipTop) {
      this._mvp.multiplyMatrices(this._vp, world);
      const m = this._mvp.elements, we = world.elements;
      const p = geometry.parameters || {}, sx = p.width || 1, sy = p.height || 1, sz = p.depth || 1;
      const center = this._project(0, 0, 0, m);
      if (!center) return;
      const points = CORNERS.map(c => this._project(c[0] * sx, c[1] * sy, c[2] * sz, m));
      for (const face of BOX_FACES) {
        if (skipTop && face.axis === 1 && face.sign === 1) continue;
        const offset = face.axis * 4, length = Math.hypot(we[offset], we[offset + 1], we[offset + 2]);
        if (length < .0001) continue;
        const nx = we[offset] / length * face.sign, ny = we[offset + 1] / length * face.sign, nz = we[offset + 2] / length * face.sign;
        if (nx * this._cameraDir.x + ny * this._cameraDir.y + nz * this._cameraDir.z <= 0) continue;
        const a = CORNERS[face.corners[0]], b = CORNERS[face.corners[1]], d = CORNERS[face.corners[3]];
        const ux = (b[0] - a[0]) * sx, uy = (b[1] - a[1]) * sy, uz = (b[2] - a[2]) * sz;
        const vx = (d[0] - a[0]) * sx, vy = (d[1] - a[1]) * sy, vz = (d[2] - a[2]) * sz;
        const uLength = Math.hypot(we[0] * ux + we[4] * uy + we[8] * uz, we[1] * ux + we[5] * uy + we[9] * uz, we[2] * ux + we[6] * uy + we[10] * uz);
        const vLength = Math.hypot(we[0] * vx + we[4] * vy + we[8] * vz, we[1] * vx + we[5] * vy + we[9] * vz, we[2] * vx + we[6] * vy + we[10] * vz);
        const nu = uLength > 2.2 ? Math.min(32, Math.ceil(uLength)) : 1;
        const nv = vLength > 2.2 ? Math.min(32, Math.ceil(vLength)) : 1;
        if (nu === 1 && nv === 1) {
          this._face(face.corners.map(i => points[i]), rgb, [nx, ny, nz], opacity, material.isMeshBasicMaterial, false);
        } else {
          // Large planes must not share one averaged depth with a whole island.
          // Project tile-sized pieces, so nearby decorations sort correctly.
          const point = (u, v) => this._project(a[0] * sx + ux * u + vx * v, a[1] * sy + uy * u + vy * v, a[2] * sz + uz * u + vz * v, m);
          for (let iu = 0; iu < nu; iu++) for (let iv = 0; iv < nv; iv++) {
            const u0 = iu / nu, u1 = (iu + 1) / nu, v0 = iv / nv, v1 = (iv + 1) / nv;
            this._face([point(u0, v0), point(u1, v0), point(u1, v1), point(u0, v1)], rgb, [nx, ny, nz], opacity, material.isMeshBasicMaterial, false);
          }
        }
      }
    }

    _triangles(mesh, world, material, rgb, opacity) {
      const geometry = mesh.geometry, positions = geometry.attributes && geometry.attributes.position;
      if (!positions) return;
      this._mvp.multiplyMatrices(this._vp, world);
      const m = this._mvp.elements, we = world.elements, array = positions.array, index = geometry.index && geometry.index.array;
      const count = index ? index.length : positions.count;
      const background = (geometry.type === 'PlaneGeometry' || geometry.type === 'PlaneBufferGeometry') && geometry.parameters && geometry.parameters.width > 100;
      const transformed = new Map();
      const vertex = i => {
        if (!transformed.has(i)) transformed.set(i, this._project(array[i * 3], array[i * 3 + 1], array[i * 3 + 2], m));
        return transformed.get(i);
      };
      for (let i = 0; i < count; i += 3) {
        const ai = index ? index[i] : i, bi = index ? index[i + 1] : i + 1, ci = index ? index[i + 2] : i + 2;
        const ax = array[ai * 3], ay = array[ai * 3 + 1], az = array[ai * 3 + 2];
        const ux = array[bi * 3] - ax, uy = array[bi * 3 + 1] - ay, uz = array[bi * 3 + 2] - az;
        const vx = array[ci * 3] - ax, vy = array[ci * 3 + 1] - ay, vz = array[ci * 3 + 2] - az;
        const lx = uy * vz - uz * vy, ly = uz * vx - ux * vz, lz = ux * vy - uy * vx;
        let nx = we[0] * lx + we[4] * ly + we[8] * lz, ny = we[1] * lx + we[5] * ly + we[9] * lz, nz = we[2] * lx + we[6] * ly + we[10] * lz;
        const n = Math.hypot(nx, ny, nz); if (n < 1e-8) continue; nx /= n; ny /= n; nz /= n;
        const facing = nx * this._cameraDir.x + ny * this._cameraDir.y + nz * this._cameraDir.z;
        if (material.side !== THREE.DoubleSide && facing <= 0) continue;
        this._face([vertex(ai), vertex(bi), vertex(ci)], rgb, [nx, ny, nz], opacity, material.isMeshBasicMaterial, background);
      }
    }

    render(scene, camera) {
      if (this._disposed) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (this._lastRender && now - this._lastRender < 38) return;
      if (this._lastRender) this.fps = this.fps * .85 + 1000 / Math.max(1, now - this._lastRender) * .15;
      this._lastRender = now;
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      this._inverse.copy(camera.matrixWorld).invert();
      this._vp.multiplyMatrices(camera.projectionMatrix, this._inverse);
      this._cameraDir.setFromMatrixColumn(camera.matrixWorld, 2).normalize();
      this._faces.length = 0;
      let calls = 0, objects = 0;
      const visit = object => {
        if (!object.visible) return;
        if (object.isMesh && object.geometry && object.material) {
          const mat = Array.isArray(object.material) ? object.material[0] : object.material;
          if (mat.visible !== false && (mat.opacity === undefined || mat.opacity > 0)) {
            const base = mat.color || { r: 1, g: 1, b: 1 }, opacity = mat.transparent ? (mat.opacity === undefined ? 1 : mat.opacity) : 1;
            const isBox = object.geometry.type === 'BoxGeometry' || object.geometry.type === 'BoxBufferGeometry';
            const count = object.isInstancedMesh ? object.count : 1;
            for (let i = 0; i < count; i++) {
              let world = object.matrixWorld;
              let rgb = [base.r, base.g, base.b];
              if (object.isInstancedMesh) {
                this._instance.fromArray(object.instanceMatrix.array, i * 16);
                this._world.multiplyMatrices(object.matrixWorld, this._instance); world = this._world;
                if (object.instanceColor) { const colors = object.instanceColor.array; rgb = [rgb[0] * colors[i * 3], rgb[1] * colors[i * 3 + 1], rgb[2] * colors[i * 3 + 2]]; }
              }
              if (isBox) this._box(object.geometry, world, mat, rgb, opacity, !!(object.userData.softwareSkipTopIndices && object.userData.softwareSkipTopIndices.has(i)));
              else this._triangles(object, world, mat, rgb, opacity);
              objects++;
            }
            calls++;
          }
        }
        for (const child of object.children) visit(child);
      };
      visit(scene);
      this._faces.sort((a, b) => b.depth - a.depth);
      const ctx = this.ctx, bg = scene.background && scene.background.isColor ? scene.background : this._clearColor;
      ctx.globalAlpha = 1;
      ctx.fillStyle = bg ? this._style(bg.r, bg.g, bg.b, 1) : '#bde5ed';
      ctx.fillRect(0, 0, this.domElement.width, this.domElement.height);
      let triangles = 0;
      for (const face of this._faces) {
        ctx.beginPath(); ctx.moveTo(face.points[0].x, face.points[0].y);
        for (let i = 1; i < face.points.length; i++) ctx.lineTo(face.points[i].x, face.points[i].y);
        ctx.closePath(); ctx.globalAlpha = face.opacity; ctx.fillStyle = face.color; ctx.fill();
        triangles += face.points.length - 2;
      }
      ctx.globalAlpha = 1;
      this.info.render.calls = calls;
      this.info.render.triangles = triangles;
      this.info.render.projectedObjects = objects;
      if (this._styleCache.size > 20000) this._styleCache.clear();
    }

    dispose() { this._disposed = true; this._faces.length = 0; this._styleCache.clear(); }
  }
  window.WordcraftSoftwareRenderer = WordcraftSoftwareRenderer;
})();
