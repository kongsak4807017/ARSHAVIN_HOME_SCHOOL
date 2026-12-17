/* Wordcraft combat cinematics — original voxel art, Three.js r128 / Canvas.
 * Presentation only: this module never changes HP, rewards, lessons or saves.
 * Call update(seconds) after the world's camera update and before render().
 */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const ease = t => 1 - Math.pow(1 - clamp(t), 3);
  const pulse = (t, center, width = .15) => Math.max(0, 1 - Math.abs(t - center) / width);
  const PALETTES = {
    mint: [0x78e8bb, 0x288b72, 0xffe7a1, 0xe5fff4],
    sky: [0x75d8ff, 0x3679ce, 0xffe5a1, 0xe7fbff],
    gold: [0xffd56b, 0xcd803e, 0x8ae8df, 0xfff2c7],
    crystal: [0xc6a1ff, 0x7752c4, 0x83f0e3, 0xf3e9ff],
    ember: [0xffac70, 0xc85448, 0xffdb81, 0xffead3],
    frost: [0xa8ecff, 0x539ac6, 0xc8c0ff, 0xf0fbff],
    rose: [0xffa5cb, 0xc65d91, 0xffde8c, 0xffecf5]
  };
  const TIER_NAMES = ['ประกายผู้ฝึกหัด', 'พลังผู้พิทักษ์', 'มหาเวทแห่งไบโอม', 'ตำนานผู้กล้า'];
  const DURATIONS = [1.3, 2, 3, 4];

  // Each row selects a different geometry/path program below. Rhythm is the
  // sequence of release accents, not a damage multiplier or reward count.
  // pattern, Thai title, description, shape, path, release rhythm, palette.
  const ROWS = [
    [
      ['crescent','จันทร์เสี้ยว','เสี้ยวแสงกวาดจากซ้ายไปขวา','crescent','horizontal-sweep',[0], 'mint'],
      ['uppercut','เสี้ยวฟ้า','แสงโค้งยกจากพื้นขึ้นสู่ฟ้า','crescent','vertical-rise',[0], 'sky'],
      ['zigzag','ดาบสายฟ้า','เส้นสายฟ้าหักมุมวิ่งถึงเป้าหมาย','bolt','angular-chain',[0,.3,.6], 'gold'],
      ['dart','ลูกศรแสง','ลูกศรพุ่งตรงพร้อมหางประกาย','arrow','straight-dash',[0], 'gold'],
      ['shuriken','ดาวกระจาย','ดาวสี่แฉกหมุนไปข้างหน้า','star','spinning-flight',[0], 'crystal'],
      ['hammer','ค้อนอิฐ','ค้อนบล็อกยกสูงแล้วลงสู่พื้น','hammer','overhead-drop',[.2], 'ember'],
      ['grass-wave','คลื่นหญ้า','สันคลื่นเล็กไล่ไปตามพื้น','wave','ground-roll',[0,.25,.5], 'mint'],
      ['seed-volley','เมล็ดดาว','เมล็ดแสงสามเม็ดโค้งเข้าหากัน','seeds','three-lobs',[0,.2,.4], 'mint'],
      ['chain','โซ่ประกาย','ห่วงสี่เหลี่ยมต่อกันทีละข้อ','links','sequential-link',[0,.14,.28,.42], 'gold'],
      ['push-ring','วงแหวนผลัก','วงแหวนตั้งเคลื่อนจากผู้กล้า','ring','upright-translation',[0], 'sky'],
      ['sky-stairs','บันไดเมฆ','บล็อกก้าวขึ้นเป็นขั้นบันได','stairs','stepped-rise',[0,.22,.44], 'frost'],
      ['wind-top','ลูกข่างลม','เกลียวลมหมุนเป็นลูกข่าง','spindle','screw-flight',[0], 'sky'],
      ['twin-claw','กรงเล็บคู่','เส้นโค้งคู่ประกบจากสองด้าน','claws','mirrored-hooks',[0,.2], 'ember'],
      ['cross-cut','กากบาทดาว','สองเส้นเฉียงตัดกันเป็นกากบาท','cross','diagonal-one-two',[0,.36], 'gold'],
      ['shield-rush','โล่พุ่ง','โล่บล็อกนำหน้ากลุ่มประกาย','shield','guarded-dash',[.1], 'mint'],
      ['spark-rain','ฝนประกาย','ประกายห้าสายตกสลับจังหวะ','rain','staggered-fall',[0,.14,.28,.42,.56], 'crystal'],
      ['diamond-drill','เพชรทะลวง','ผลึกหมุนพร้อมวงแหวนเล็ก','diamond','axial-drill',[0,.3], 'crystal'],
      ['brave-heart','หัวใจกล้า','หัวใจบล็อกลอยเป็นโค้งกว้าง','heart','gentle-arch',[0], 'rose'],
      ['leaf-return','ใบบิน','ใบไม้โค้งผ่านเป้าหมายแล้ววกกลับ','leaf','boomerang',[0,.45], 'mint'],
      ['echo-rings','คลื่นสะท้อน','วงพื้นสามวงขยายตามกัน','rings','concentric-echo',[0,.22,.44], 'sky'],
      ['water-ribbon','สายน้ำ','ริ้วน้ำไหลเป็นคลื่นถึงเป้าหมาย','ribbon','sine-channel',[0,.18], 'sky'],
      ['wind-sigil','สัญลักษณ์ลม','เกลียวแสงคลี่จากวงเล็ก','spiral','unwinding-spiral',[0], 'mint'],
      ['lucky-die','ลูกเต๋านักผจญภัย','ลูกเต๋าหมุนและกระดอนหนึ่งครั้ง','die','tumbling-bounce',[0,.5], 'gold'],
      ['block-fist','หมัดบล็อก','กำปั้นบล็อกยืดไปพร้อมเส้นความเร็ว','fist','telescoping-thrust',[.12], 'ember'],
      ['rainbow-bow','ธนูสายรุ้ง','คันธนูง้างแล้วปล่อยลูกศรโค้ง','bow','draw-and-arc',[0,.3], 'rose'],
      ['snowball','ก้อนหิมะ','ก้อนหิมะกระดอนแล้วแตกเป็นเกล็ด','snowball','low-parabola',[0,.35], 'frost'],
      ['crystal-row','คทาผลึก','ยอดผลึกงอกจากพื้นทีละต้น','spires','ground-procession',[0,.2,.4,.6], 'crystal'],
      ['little-comet','ดาวตกน้อย','ดาวหางพาดเฉียงลงจากฟ้า','comet','diagonal-descent',[.1], 'ember'],
      ['twin-return','บูมเมอแรงคู่','แขนคู่หมุนไขว้กันคนละทิศ','boomerangs','crossed-orbits',[0,.3], 'gold'],
      ['earth-ripple','ระลอกดิน','แผ่นดินบล็อกยกเป็นคลื่นเตี้ย','tiles','travelling-floor',[0,.18,.36], 'mint'],
      ['bell-pulse','เสียงระฆัง','กรอบเหลี่ยมส่งคลื่นสามจังหวะ','frames','square-pulses',[0,.3,.6], 'gold'],
      ['infinity-ribbon','ริบบิ้นแสง','ริ้วแสงวาดเลขแปดในอากาศ','ribbon','figure-eight',[0,.25], 'rose']
    ],
    [
      ['orbit-blades','ดาบคู่หมุนวน','ดาบสองเล่มหมุนเป็นเกลียวเข้าหากัน','twin-swords','double-helix',[0,.2,.45], 'crystal'],
      ['leaf-cyclone','พายุใบไม้','ใบไม้ล้อมเป็นกรวยลมแล้วคลายออก','leaves','descending-cyclone',[0,.14,.28,.42], 'mint'],
      ['thunder-hammer','ค้อนสายฟ้า','ค้อนลงพร้อมสายฟ้าแยกห้าทิศ','hammer-bolts','drop-and-radial',[0,.35,.65], 'gold'],
      ['diamond-fan','ฝนเพชร','ผลึกเจ็ดเม็ดแผ่ออกแล้วรวมเป็นพัด','diamonds','fan-convergence',[0,.1,.2,.3], 'crystal'],
      ['water-serpent','มังกรสายน้ำ','มังกรน้ำเลื้อยผ่านคลื่นโค้ง','dragon','serpentine-channel',[0,.25], 'sky'],
      ['marching-wall','กำแพงพุ่ง','แนวบล็อกสามแถวเคลื่อนสลับกัน','wall','three-row-march',[0,.26,.52], 'ember'],
      ['triple-comet','ดาวหางสามสาย','ดาวหางสามดวงโค้งลงคนละเส้นทาง','comets','high-lob-triad',[0,.18,.36], 'ember'],
      ['ice-crown','มงกุฎน้ำแข็ง','เสาน้ำแข็งหกยอดเติบโตเป็นมงกุฎ','crown','paired-spire-rise',[0,.24,.48], 'frost'],
      ['arrow-fan','ธนูหลายแฉก','ลูกศรห้าดอกเคลื่อนเป็นพัดบรรจบ','arrows','five-curved-lanes',[0,.12,.24,.36,.48], 'mint'],
      ['hex-seal','ตราผนึกหกทิศ','ตราหกเหลี่ยมหมุนแล้วหุบเข้ากลาง','seal','hexagon-collapse',[0,.25,.5], 'crystal'],
      ['rolling-gear','เฟืองนักประดิษฐ์','เฟืองบล็อกกลิ้งพร้อมฟันเฟืองเล็ก','gear','ground-wheel',[0,.3], 'gold'],
      ['crystal-coil','โซ่ผลึกพันรอบ','สายผลึกสองเส้นพันจากล่างขึ้นบน','chain','ascending-double-coil',[0,.18,.36], 'crystal'],
      ['ember-jet','เจ็ทเปลวไฟ','เปลวไฟเป็นขั้นพุ่งผ่านประตูแสง','flame','gated-zigzag-jet',[0,.22,.44], 'ember'],
      ['four-beats','กลองคลื่นสี่จังหวะ','คลื่นสี่เหลี่ยมสี่ชุดส่งต่อกัน','drum-frames','four-delayed-pulses',[0,.2,.4,.6], 'gold'],
      ['butterfly-flight','ฝูงผีเสื้อแสง','ผีเสื้อห้าตัวบินแยกแล้วเข้ารวม','butterflies','braided-flights',[0,.14,.28,.42], 'rose'],
      ['spark-tower','หอคอยพลุ','หอคอยสามชั้นปล่อยประกายขึ้นฟ้า','tower','stack-launch',[0,.3,.6], 'sky']
    ],
    [
      ['four-winds','มังกรสี่สายลม','มังกรสี่ทิศหมุนรวมที่ใจกลางลม','dragons','four-orbit-convergence',[0,.18,.36,.54], 'mint'],
      ['great-meteor','อุกกาบาตมหึมา','อุกกาบาตใหญ่ลงพร้อมวงสะท้อนดิน','meteor','high-fall-crater',[0,.4,.7], 'ember'],
      ['guardian-moons','พระจันทร์คู่พิทักษ์','เสี้ยวจันทร์สองระนาบหมุนไขว้กัน','moons','cross-plane-orbits',[0,.28,.56], 'frost'],
      ['crystal-temple','วิหารผลึก','เสาผลึกแปดต้นยกเพชรเหนือแท่น','temple','octagonal-rise-collapse',[0,.16,.32,.48], 'crystal'],
      ['ocean-vortex','มหาสมุทรหมุน','คลื่นน้ำวนยกตัวเป็นเกลียวกว้าง','vortex','rising-water-funnel',[0,.2,.4,.6], 'sky'],
      ['phoenix','ฟีนิกซ์ประกาย','นกบล็อกกางปีกกว้างบินผ่านโค้งสูง','phoenix','winged-solar-arc',[0,.3,.6], 'ember'],
      ['clockwork','วงจักรเวลา','เฟืองสามวงเคลื่อนต่างจังหวะก่อนรวม','clock','counter-rotating-clock',[0,.18,.46,.64], 'gold'],
      ['star-garden','สวนดาวเบ่งบาน','รากแสงเติบโตเป็นดอกดาวสี่ดอก','flowers','root-bloom-launch',[0,.2,.45,.65], 'rose']
    ],
    [
      ['rainbow-dragon','มังกรรุ้งพิทักษ์โลก','มังกรใหญ่ไต่เกลียวผ่านวงดาวเจ็ดสี','great-dragon','sky-coil-star-descent',[0,.12,.28,.48,.65], 'mint'],
      ['cosmic-gate','ประตูจักรวาล','ประตูดาวคู่เปิดทางให้สายแสงจักรวาล','portals','twin-gates-constellation',[0,.2,.4,.58], 'crystal'],
      ['four-biome-blades','ดาบแห่งสี่ไบโอม','ดาบสี่ธาตุรวมกับดาบกลางจากท้องฟ้า','elemental-swords','four-orbits-central-plunge',[0,.14,.28,.42,.62], 'gold'],
      ['star-castle','ปราสาทดาวแห่งความกล้า','ปราสาทสี่หอคอยยกดวงดาวและตราโล่','castle','four-towers-star-beacon',[0,.16,.32,.48,.66], 'sky']
    ]
  ];
  const MOVES = Object.freeze(ROWS.flatMap((rows, index) => rows.map((row, n) => Object.freeze({
    id: 't' + (index + 1) + '-' + String(n + 1).padStart(2, '0'), tier: index + 1,
    name: row[1], description: row[2], pattern: row[0], shape: row[3], path: row[4],
    rhythm: Object.freeze(row[5]), palette: Object.freeze(PALETTES[row[6]].slice()),
    duration: DURATIONS[index], tierName: TIER_NAMES[index],
    signature: row[3] + '/' + row[4] + '/' + row[5].join(',')
  }))));
  const BY_ID = new Map(MOVES.map(move => [move.id, move]));
  const TIERS = Object.freeze(DURATIONS.map((duration, i) => Object.freeze({
    tier: i + 1, name: TIER_NAMES[i], duration,
    moves: Object.freeze(MOVES.filter(move => move.tier === i + 1))
  })));
  const PHASES = [ ['telegraph', 0], ['release', .18], ['impact', .66], ['settle', .82] ];
  const PHASE_LABELS = { telegraph: 'รวมพลัง', release: 'ปล่อยพลัง', impact: 'พลังถึงเป้าหมาย', settle: 'พร้อมผจญภัยต่อ' };
  const GLYPH_ROWS = {
    star: ['...#...','..###..','.#####.','#######','.#####.','..###..','...#...'],
    diamond: ['..#..','.###.','##+##','.###.','..#..'],
    heart: ['.##.##.','#######','###+###','.#####.','..###..','...#...'],
    shield: ['.#####.','###+###','###+###','.##+##.','.##+##.','..###..','...#...'],
    leaf: ['...#..','..###.','.##+#.','##+##.','.###..','.#....'],
    arrow: ['.....#...','.....##..','#########','+++++##..','.....#...'],
    sword: ['..#..','.###.','.#+#.','.#+#.','.#+#.','.#+#.','#####','..+..','..+..'],
    hammer: ['#######','##+++##','#######','...+...','...+...','...+...','...+...'],
    fist: ['.####.','######','##++##','######','.####.','..##..'],
    butterfly: ['##...##','###.###','.##+##.','..#+#..','.##+##.','##...##'],
    bird: ['#.......#','##..#..##','.##.#.##.','..#####..','...###...','....#....','...#.#...'],
    flower: ['..###..','.#.+.#.','##+++##','.#.+.#.','..###..','...+...','...+...']
  };
  const GLYPHS = {}, GLYPH_RUNS = {};
  Object.keys(GLYPH_ROWS).forEach(key => {
    const rows = GLYPH_ROWS[key], points = [], runs = [];
    rows.forEach((row, y) => Array.from(row).forEach((char, x) => {
      if (char !== '.') points.push([x - (row.length - 1) / 2, (rows.length - 1) / 2 - y, char === '+' ? 2 : 0]);
    }));
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.') continue;
        const first = x;
        while (x + 1 < row.length && row[x + 1] !== '.') x++;
        runs.push([(first + x) / 2 - (row.length - 1) / 2, (rows.length - 1) / 2 - y,
          row.slice(first, x + 1).includes('#') ? 0 : 2, x - first + 1]);
      }
    });
    GLYPHS[key] = points;
    GLYPH_RUNS[key] = runs;
  });

  class WordcraftCombatFX {
    constructor(world, options = {}) {
      if (!world || !world.scene || !world.camera || !root.THREE) throw new TypeError('Combat FX requires an initialized Wordcraft world');
      this.world = world; this.options = options; this.T = root.THREE;
      this.active = false; this._session = null; this._disposed = false;
      this._serial = 0; this._requestSerial = 0; this._cycle = [0, 0, 0, 0]; this._plays = 0;
      this._completed = 0; this._cancelled = 0; this._created = 0; this._released = 0;
      this._last = null; this._dummy = new this.T.Object3D(); this._color = new this.T.Color();
      this._upAxis = new this.T.Vector3(0, 1, 0);
      this._listeners = []; this._overlay = null;
      this._makeOverlay();
    }

    static get moves() { return MOVES; }
    static get tiers() { return TIERS; }
    static forTier(tier) { return TIERS[Number(tier) - 1]?.moves || Object.freeze([]); }
    static getMove(id) { return BY_ID.get(id) || null; }

    _reduced() {
      return !!this.world.reducedMotion || !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    play(spec = {}) {
      if (this._disposed) throw new Error('Combat FX has been disposed');
      let move;
      if (spec.moveId != null) {
        move = BY_ID.get(spec.moveId);
        if (!move) throw new RangeError('Unknown Wordcraft move: ' + spec.moveId);
      } else {
        const tier = spec.tier == null ? 1 : Number(spec.tier);
        if (!TIERS[tier - 1]) throw new RangeError('Combat tier must be 1, 2, 3 or 4');
        const list = TIERS[tier - 1].moves;
        move = list[this._cycle[tier - 1]++ % list.length];
      }
      const request = ++this._requestSerial;
      if (this.active) this.cancel('replaced');
      if (this._disposed) throw new Error('Combat FX was disposed during cancellation');
      // A completion callback may synchronously start a newer move. Honour
      // that request instead of orphaning its scene and GPU resources.
      if (request !== this._requestSerial) {
        const payload = { phase: 'telegraph', move, tier: move.tier, targetId: spec.targetId ?? null,
          preview: !!spec.preview, elapsed: 0, duration: move.duration, progress: 0,
          skipped: false, impactFired: false, impactDelivered: false, cancelled: true, reason: 'superseded' };
        if (typeof spec.onComplete === 'function') spec.onComplete(payload);
        if (typeof this.options.onComplete === 'function') this.options.onComplete(payload);
        return move;
      }
      const reduced = this._reduced(), software = !!this.world.renderer?.isSoftwareRenderer;
      const low = this.world.quality === 'low';
      const budget = reduced ? 24 : software ? 72 : low ? 192 : 480;
      const session = {
        serial: ++this._serial, move, targetId: spec.targetId ?? null, preview: !!spec.preview,
        onImpact: spec.onImpact, onComplete: spec.onComplete,
        elapsed: 0, duration: reduced ? .58 : move.duration, progress: 0, phaseIndex: -1,
        impactFired: false, impactDelivered: false, done: false, reduced, software, low, budget,
        detail: software ? .32 : low ? .58 : 1, resources: [], count: 0, peakCount: 0,
        cinematic: !reduced && !software && move.tier >= 3 && this.options.cinematic !== false,
        camera: null, shadowState: null, group: null, meshes: [], counts: [0, 0], dropped: 0,
        source: new this.T.Vector3(), target: new this.T.Vector3(), length: 4,
        dx: 0, dz: -1, sideX: 1, sideZ: 0, slope: 0, basis: new this.T.Quaternion()
      };
      this._session = session; this.active = true; this._plays++;
      try {
        this._anchors(session);
        if (session.cinematic) session.camera = this._cameraSnapshot();
        this._reuseShadows(session);
        this._makeResources(session);
        this._showOverlay(session);
        this._advancePhases(session);
        if (this._session === session) this._render(session);
      } catch (error) {
        if (!session.done) this._finish(session, { cancelled: true, reason: 'error' });
        throw error;
      }
      return move;
    }

    update(dt) {
      const s = this._session;
      if (!s || s.done) return;
      if (this.world.disposed || this.world._contextLost) { this.cancel('world-unavailable'); return; }
      if (!Number.isFinite(dt) || dt < 0) return;
      try {
        if (!s.reduced && this._reduced()) {
          s.reduced = true; s.budget = Math.min(24, s.budget); s.cinematic = false;
          s.duration = Math.min(s.duration, s.elapsed + .45);
          this._restoreCamera(s);
          if (this._overlay) this._overlay.dataset.reducedMotion = 'true';
        }
        s.elapsed = Math.min(s.duration, s.elapsed + dt);
        s.progress = clamp(s.elapsed / s.duration);
        this._advancePhases(s);
        if (this._session !== s || s.done) return;
        if (s.progress >= 1) { this._finish(s, { reason: 'complete' }); return; }
        this._anchors(s);
        this._render(s);
        if (s.cinematic) this._cameraFrame(s);
        if (this._progress) this._progress.style.transform = 'scaleX(' + s.progress.toFixed(4) + ')';
      } catch (error) {
        if (!s.done) this._finish(s, { cancelled: true, reason: 'error' });
        throw error;
      }
    }

    skip() {
      const s = this._session;
      if (!s || s.done) return false;
      try {
        if (!s.impactFired) {
          s.skipped = true;
          this._phase(s, 2);
          if (this._session === s && !s.done) this._impact(s);
        }
      } finally {
        if (!s.done) this._finish(s, { skipped: true, reason: 'skip' });
      }
      return true;
    }

    cancel(reason = 'cancel') {
      const s = this._session;
      if (!s || s.done) return false;
      this._finish(s, { cancelled: true, reason });
      return true;
    }

    _payload(s, extra) {
      return Object.assign({ phase: PHASES[Math.max(0, s.phaseIndex)][0], move: s.move,
        tier: s.move.tier, targetId: s.targetId, preview: s.preview,
        elapsed: s.elapsed, duration: s.duration, progress: s.progress,
        skipped: !!s.skipped, impactFired: s.impactFired, impactDelivered: s.impactDelivered }, extra);
    }

    _phase(s, index) {
      if (s.done || index <= s.phaseIndex) return;
      s.phaseIndex = index;
      const phase = PHASES[index][0];
      if (this._overlay) this._overlay.dataset.phase = phase;
      if (this._phaseText) this._phaseText.textContent = PHASE_LABELS[phase];
      if (typeof this.options.onPhase === 'function') this.options.onPhase(this._payload(s));
    }

    _advancePhases(s) {
      for (let i = s.phaseIndex + 1; i < PHASES.length; i++) {
        if (s.progress < PHASES[i][1]) break;
        this._phase(s, i);
        if (this._session !== s || s.done) return;
        if (i === 2) this._impact(s);
        if (this._session !== s || s.done) return;
      }
    }

    _impact(s) {
      if (s.done || s.impactFired) return;
      s.impactFired = true;
      // A journal preview has the same visual beat, but cannot damage a target.
      if (!s.preview && typeof s.onImpact === 'function') {
        s.impactDelivered = true;
        s.onImpact(this._payload(s));
      }
    }

    _finish(s, result) {
      if (s.done) return;
      s.done = true;
      if (result.skipped) s.skipped = true;
      this._restoreShadows(s);
      this._restoreCamera(s);
      if (s.group?.parent) s.group.parent.remove(s.group);
      // InstancedMesh.dispose() also releases r128's instance attribute buffers.
      for (let i = s.resources.length - 1; i >= 0; i--) {
        const resource = s.resources[i];
        if (resource.dispose) { resource.dispose(); this._released++; }
      }
      s.resources.length = 0; s.meshes.length = 0;
      if (s.group) s.group.clear();
      s.group = null; s.count = 0;
      if (this._session === s) {
        this._session = null; this.active = false;
        if (this._overlay) this._overlay.hidden = true;
      }
      if (result.cancelled) this._cancelled++; else this._completed++;
      const payload = this._payload(s, { cancelled: !!result.cancelled, skipped: !!s.skipped, reason: result.reason });
      this._last = { moveId: s.move.id, tier: s.move.tier, phase: 'idle', duration: s.duration,
        elapsed: s.elapsed, impactFired: s.impactFired, impactDelivered: s.impactDelivered,
        preview: s.preview, reason: result.reason, peakVoxels: s.peakCount, budget: s.budget,
        mode: s.reduced ? 'reduced' : s.software ? 'software' : 'webgl' };
      // State/resources are already clean before callbacks may start another move.
      if (typeof s.onComplete === 'function') s.onComplete(payload);
      if (typeof this.options.onComplete === 'function') this.options.onComplete(payload);
    }

    _anchors(s) {
      const hero = this.world.hero;
      if (hero?.position) s.source.copy(hero.position);
      else s.source.set(this.world.player?.x || 0, 0, this.world.player?.z || 0);
      const view = this.world.entityViews?.get(s.targetId);
      if (view?.group?.position) s.target.copy(view.group.position);
      else if (!s.anchorInitialized) {
        const facing = hero?.rotation?.y || 0;
        s.target.set(s.source.x + Math.sin(facing) * 4.2, s.source.y, s.source.z + Math.cos(facing) * 4.2);
      }
      s.anchorInitialized = true;
      const x = s.target.x - s.source.x, z = s.target.z - s.source.z;
      s.length = Math.max(.8, Math.hypot(x, z));
      if (Math.hypot(x, z) > .01) { s.dx = x / Math.hypot(x, z); s.dz = z / Math.hypot(x, z); }
      s.sideX = -s.dz; s.sideZ = s.dx;
      s.slope = (s.target.y - s.source.y) / s.length;
      s.basis.setFromAxisAngle(this._upAxis, Math.atan2(-s.dz, s.dx));
    }

    _own(s, resource) { s.resources.push(resource); this._created++; return resource; }

    _reuseShadows(s) {
      const map = this.world.renderer?.shadowMap;
      if (s.software || !map || map.enabled !== true) return;
      // Gameplay is paused and these effects do not cast shadows. Refresh the
      // existing map once, then retain it instead of redrawing the whole world
      // for every cinematic frame. The caller may request a refresh at impact.
      s.shadowState = { map, autoUpdate: map.autoUpdate };
      map.autoUpdate = false;
      map.needsUpdate = true;
    }

    _restoreShadows(s) {
      const saved = s.shadowState;
      if (!saved) return;
      s.shadowState = null;
      saved.map.autoUpdate = saved.autoUpdate;
      saved.map.needsUpdate = true;
    }

    _makeResources(s) {
      const T = this.T;
      const geometry = this._own(s, new T.BoxGeometry(1, 1, 1));
      const materials = [
        this._own(s, new T.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 1 })),
        this._own(s, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .82, depthWrite: false, toneMapped: false }))
      ];
      s.group = new T.Group(); s.group.name = 'wordcraft-combat-fx';
      s.group.userData.wordcraftCombatFX = true;
      for (let i = 0; i < 2; i++) {
        const mesh = this._own(s, new T.InstancedMesh(geometry, materials[i], s.budget));
        mesh.name = i ? 'combat-trails' : 'combat-voxels';
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        // Never use lazy setColorAt with a zero/variable count in Three r128.
        mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(s.budget * 3).fill(1), 3);
        mesh.instanceColor.setUsage(T.DynamicDrawUsage);
        mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false;
        mesh.castShadow = false; mesh.receiveShadow = false;
        mesh.renderOrder = i ? 3 : 2;
        s.meshes.push(mesh); s.group.add(mesh);
      }
      this.world.scene.add(s.group);
    }

    _cameraSnapshot() {
      const c = this.world.camera;
      return { position: c.position.clone(), quaternion: c.quaternion.clone(), up: c.up.clone(), zoom: c.zoom };
    }

    _restoreCamera(s) {
      if (!s.camera) return;
      const c = this.world.camera, saved = s.camera;
      c.position.copy(saved.position); c.quaternion.copy(saved.quaternion); c.up.copy(saved.up); c.zoom = saved.zoom;
      // Frustum bounds are never modified here. A resize during a cutscene
      // keeps its new aspect ratio while the temporary cinematic zoom is removed.
      c.updateProjectionMatrix(); c.updateMatrixWorld(true); s.camera = null;
    }

    _cameraFrame(s) {
      if (!s.camera) return;
      const c = this.world.camera, saved = s.camera, p = s.progress;
      const envelope = smooth(p / .25) * (1 - smooth((p - .78) / .22));
      const amount = (s.move.tier === 4 ? .20 : .12) * (s.low ? .55 : 1);
      const focusX = mix(s.source.x, s.target.x, .58), focusZ = mix(s.source.z, s.target.z, .58);
      const dx = saved.position.x - focusX, dz = saved.position.z - focusZ;
      const angle = Math.sin(p * Math.PI) * amount * envelope;
      const goalX = focusX + dx * Math.cos(angle) - dz * Math.sin(angle);
      const goalZ = focusZ + dx * Math.sin(angle) + dz * Math.cos(angle);
      c.position.set(mix(saved.position.x, goalX, envelope), saved.position.y + .7 * envelope, mix(saved.position.z, goalZ, envelope));
      const look = new this.T.Vector3(focusX, mix(s.source.y, s.target.y, .58) + 1, focusZ);
      // Slerp an explicit look-at orientation, with no roll, shake or FOV snap.
      c.lookAt(look);
      c.quaternion.slerp(saved.quaternion, 1 - envelope * .48);
      c.zoom = saved.zoom * (1 + amount * .65 * envelope);
      c.updateProjectionMatrix();
    }

    _makeOverlay() {
      const doc = this.options.document || root.document;
      if (this.options.overlay === false || !doc?.createElement) return;
      const host = this.options.container || this.world.container?.parentElement || this.world.container || doc.body;
      if (!host?.appendChild) return;
      const el = doc.createElement('section'); el.className = 'wordcraft-combat-fx'; el.hidden = true;
      el.setAttribute('aria-label', 'ฉากพลังนักสะกด');
      const banner = doc.createElement('div'); banner.className = 'combat-fx-banner';
      const badge = doc.createElement('span'); badge.className = 'combat-fx-badge'; badge.setAttribute('aria-hidden', 'true');
      badge.textContent = '✦';
      const copy = doc.createElement('div'); copy.className = 'combat-fx-copy';
      const tier = doc.createElement('span'); tier.className = 'combat-fx-tier';
      const title = doc.createElement('strong'); title.className = 'combat-fx-title';
      title.setAttribute('role', 'status'); title.setAttribute('aria-live', 'polite');
      const desc = doc.createElement('span'); desc.className = 'combat-fx-description';
      copy.appendChild(tier); copy.appendChild(title); copy.appendChild(desc);
      banner.appendChild(badge); banner.appendChild(copy);
      const phase = doc.createElement('div'); phase.className = 'combat-fx-phase'; phase.setAttribute('aria-hidden', 'true');
      const progress = doc.createElement('span'); progress.className = 'combat-fx-progress'; progress.setAttribute('aria-hidden', 'true');
      const skip = doc.createElement('button'); skip.type = 'button'; skip.className = 'combat-fx-skip'; skip.textContent = 'ข้ามฉาก  ›';
      const click = event => { event.stopPropagation(); this.skip(); };
      skip.addEventListener('click', click); this._listeners.push(() => skip.removeEventListener('click', click));
      if (this.options.keyboard === true) {
        const key = event => { if (event.key === 'Escape' && this.active) { event.preventDefault(); this.skip(); } };
        doc.addEventListener('keydown', key); this._listeners.push(() => doc.removeEventListener('keydown', key));
      }
      el.appendChild(banner); el.appendChild(phase); el.appendChild(progress); el.appendChild(skip); host.appendChild(el);
      this._overlay = el; this._title = title; this._tier = tier; this._description = desc;
      this._phaseText = phase; this._progress = progress; this._skip = skip;
    }

    _showOverlay(s) {
      if (!this._overlay) return;
      this._overlay.dataset.tier = String(s.move.tier);
      this._overlay.dataset.reducedMotion = String(s.reduced);
      this._overlay.style.setProperty('--combat-accent', '#' + s.move.palette[0].toString(16).padStart(6, '0'));
      this._title.textContent = s.move.name;
      this._tier.textContent = (s.preview ? 'ทดลองท่า · ' : '') + 'ระดับ ' + s.move.tier + ' · ' + s.move.tierName;
      this._description.textContent = s.move.description;
      this._skip.setAttribute('aria-label', 'ข้ามฉาก ' + s.move.name);
      this._progress.style.transform = 'scaleX(0)'; this._overlay.hidden = false;
    }

    _steps(n, min = 6) { return Math.max(min, Math.round(n * this._drawing.detail)); }

    _box(x, y, z, sx, sy, sz, color = 0, glow = false, rx = 0, ry = 0, rz = 0) {
      const s = this._drawing;
      if (s.count >= s.budget) { s.dropped++; return; }
      if (![x,y,z,sx,sy,sz,rx,ry,rz].every(Number.isFinite) || Math.min(sx,sy,sz) <= .002) return;
      const batch = glow ? 1 : 0, mesh = s.meshes[batch], i = s.counts[batch]++;
      const d = this._dummy;
      d.position.set(s.source.x + s.dx * x + s.sideX * z, s.source.y + y + x * s.slope, s.source.z + s.dz * x + s.sideZ * z);
      d.rotation.set(rx, ry, rz); d.quaternion.premultiply(s.basis);
      d.scale.set(sx, sy, sz); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
      const hex = color >= 0 && color < 4 ? s.move.palette[color] : color;
      this._color.setHex(hex);
      if (!s.software) this._color.convertSRGBToLinear();
      mesh.setColorAt(i, this._color); s.count++;
    }

    _cube(x, y, z, size = .2, color = 0, glow = false, spin = 0) {
      this._box(x,y,z,size,size,size,color,glow,spin*.7,spin,spin*.4);
    }

    _line(a, b, width = .16, color = 0, glow = true, count) {
      const length = Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      const n = this._steps(count || Math.min(32, Math.ceil(length / Math.max(.15, width))), 3);
      for (let i=0;i<=n;i++) { const p=i/n; this._cube(mix(a[0],b[0],p),mix(a[1],b[1],p),mix(a[2],b[2],p),width,color,glow); }
    }

    _curve(fn, count = 30, width = .15, color = 0, glow = true, from = 0, to = 1) {
      if (to <= from) return;
      const n=this._steps(count,4);
      for(let i=0;i<=n;i++){const p=fn(mix(from,to,i/n));this._cube(p[0],p[1],p[2],width,color,glow);}
    }

    _ring(x,y,z,r,color=0,plane='ground',rotation=0,portion=1,count=30,width=.14) {
      this._curve(t=>{
        const a=rotation+t*TAU*portion, u=Math.cos(a)*r, v=Math.sin(a)*r;
        return plane==='front'?[x,y+v,z+u]:plane==='side'?[x+u,y+v,z]:[x+u,y,z+v];
      },count,width,color,true);
    }

    _polygon(x,y,z,r,sides,color=0,plane='ground',rotation=0,width=.16) {
      for(let i=0;i<sides;i++){
        const points=[i,i+1].map(k=>{const a=rotation+k*TAU/sides,u=Math.cos(a)*r,v=Math.sin(a)*r;
          return plane==='front'?[x,y+v,z+u]:plane==='side'?[x+u,y+v,z]:[x+u,y,z+v];});
        this._line(points[0],points[1],width,color,true,5);
      }
    }

    _glyph(kind,x,y,z,size=.18,rotation=0,color=0,plane='front') {
      const compact=this._drawing.software || (this._drawing.low && this._drawing.move.tier>=3);
      const points=compact?GLYPH_RUNS[kind]:GLYPHS[kind], co=Math.cos(rotation),si=Math.sin(rotation);
      if(!points)return;
      for(const p of points){const u=(p[0]*co-p[1]*si)*size,v=(p[0]*si+p[1]*co)*size;
        const c=p[2]===2?2:color;
        // Merge only adjacent pixels in a row on constrained renderers. This
        // keeps the entire silhouette instead of dropping its last half when
        // the voxel cap is reached, and requires no extra geometry or draw call.
        const width=size*((p[3]||1)-.06), turn=compact?rotation:0;
        if(plane==='side')this._box(x+u,y+v,z,width,size*.94,size*.8,c,false,0,0,turn);
        else if(plane==='ground')this._box(x+u,y,z+v,width,size*.8,size*.94,c,false,0,-turn,0);
        else this._box(x,y+v,z+u,size*.8,size*.94,width,c,false,-turn,0,0);
      }
    }

    _burst(x,y,z,p,count=32,color=2,radius=2) {
      if(p<=0||p>=1)return;
      const n=this._steps(count,6), spread=ease(p), size=(.19-.12*p);
      for(let i=0;i<n;i++){
        const a=i*2.3999632297, h=.3+(i%5)*.24, r=radius*(.45+(i%7)/12)*spread;
        this._cube(x+Math.cos(a)*r,y+Math.sin(p*Math.PI)*h-.45*p*p,z+Math.sin(a)*r,size,color,true,i*.7+p*2);
      }
    }

    _comet(x,y,z,size=.6,color=0,tail=[-1,1,0]) {
      this._box(x,y,z,size,size,size,color,false,.3,.5,.3);
      for(let i=1;i<7;i++)this._cube(x+tail[0]*i*.24,y+tail[1]*i*.24,z+tail[2]*i*.24,size*(1-i/8),i%2?2:color,true,i*.4);
    }

    _spike(x,y,z,height=1,color=0,spin=0) {
      this._box(x,y+height*.5,z,.3,height,.3,color,false,.05,spin,.06);
      this._cube(x,y+height,z,.34,2,false,Math.PI/4);
    }

    _gear(x,y,z,r,angle,color=0,plane='front') {
      this._ring(x,y,z,r,color,plane,angle,1,24,.2);
      for(let i=0;i<8;i++){const a=angle+i*TAU/8,u=Math.cos(a)*(r+.13),v=Math.sin(a)*(r+.13);
        if(plane==='front')this._box(x,y+v,z+u,.28,.32,.32,color,false,0,0,a);
        else this._box(x+u,y+v,z,.32,.32,.28,color,false,0,0,a);
      }
      this._cube(x,y,z,.35,2,false,angle);
    }

    _dragon(path,head,size=1,color=0,segments=13) {
      const p=path(head);
      this._box(p[0],p[1],p[2],.85*size,.55*size,.7*size,color);
      this._box(p[0]+.38*size,p[1]-.06*size,p[2],.45*size,.32*size,.5*size,2);
      for(const side of [-1,1]){
        this._cube(p[0]+.22*size,p[1]+.12*size,p[2]+side*.36*size,.13*size,3);
        this._box(p[0]-.24*size,p[1]+.48*size,p[2]+side*.25*size,.16*size,.48*size,.16*size,2,false,side*.25,0,.4);
      }
      const n=this._steps(segments,7);
      for(let i=1;i<=n;i++){
        const v=path(Math.max(0,head-i*.035));const sc=size*(.5-.3*i/n);
        this._box(v[0],v[1],v[2],sc*1.4,sc,sc,color,false,i*.12,0,i*.13);
      }
    }

    _releaseBeat(index,r) {
      const start=this._drawing.move.rhythm[index%this._drawing.move.rhythm.length];
      return clamp((r-start)/(1-start));
    }

    _render(s) {
      this._drawing=s; s.count=0; s.counts[0]=s.counts[1]=0; s.dropped=0;
      const p=s.progress, r=clamp((p-.18)/.48), hit=clamp((p-.66)/.34), D=s.length;
      const opacity=s.reduced?Math.min(1,p/.2,(1-p)/.2):Math.min(1,(p+.025)/.12,1-smooth((p-.82)/.18));
      s.meshes[0].material.opacity=Math.max(0,opacity);
      s.meshes[1].material.opacity=Math.max(0,opacity)*.82;
      if(s.reduced){
        // A stationary, softly faded equivalent: no sweep, spin or camera motion.
        this._glyph('diamond',D,1.35,0,.13,0,0);
        for(const x of [-.8,.8])for(const z of [-.8,.8])this._box(D+x,.14,z,.28,.1,.28,2);
      }else{
        this._program(s.move.pattern,D,r,hit,p);
        // The floor marker shows the destination without covering the creature.
        if(p<.66)this._ring(D,.11,0,.65+smooth(p/.18)*.25,2,'ground',0,1,20,.10);
        if(p<.18){
          const rise=smooth(p/.18);
          this._ring(.2,.2+rise*.35,0,.45+rise*.35,0,'ground',0,1,18,.12);
          for(let i=0;i<4;i++){const a=i*TAU/4;this._cube(Math.cos(a)*.65,.4+rise*.4,Math.sin(a)*.65,.12,2,true);}
        }
        if(hit>0)this._burst(D,.7,0,hit,18+s.move.tier*8,2,.9+s.move.tier*.32);
      }
      s.peakCount=Math.max(s.peakCount,s.count);
      s.meshes.forEach((mesh,i)=>{mesh.count=s.counts[i];mesh.visible=mesh.count>0;
        if(mesh.count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}});
      this._drawing=null;
    }

    // The 60 choreography programs are defined below, using the shared voxel
    // brushes. No program selects a palette as a substitute for a new motion.
    _program(kind,D,r,h,p) {
      if(r<=0)return;
      const q=ease(r), flight=1-h*.7, pi=Math.PI;
      switch(kind) {
        // Tier 1: 32 short, readable silhouettes and attack paths.
        case 'crescent':
          this._curve(t=>{const a=-1.35+t*2.7;return [D-.35+Math.cos(a)*.5,1.1,Math.sin(a)*1.35];},34,.2,0,true,Math.max(0,q-.55),q);
          break;
        case 'uppercut':
          this._curve(t=>[D-.8+Math.sin(t*pi*.65)*1.05,.25+Math.sin(t*pi*.5)*2.3,0],32,.2,0,true,Math.max(0,q-.6),q);
          this._cube(D-.8+Math.sin(q*pi*.65)*1.05,.25+Math.sin(q*pi*.5)*2.3,0,.27,2,false,q);
          break;
        case 'zigzag':
          for(let i=0;i<7;i++){
            const t=clamp(q*7-i);if(!t)continue;
            const a=[D*i/7,1.15,(i%2?1:-1)*.38],b=[D*(i+1)/7,1.15,((i+1)%2?1:-1)*.38];
            this._line(a,[mix(a[0],b[0],t),b[1],mix(a[2],b[2],t)],.19,i%2?2:0,true,6);
          }break;
        case 'dart':
          this._glyph('arrow',D*q,1.15,0,.15,0,0,'side');
          this._line([Math.max(0,D*q-1.3),1.15,0],[D*q-.4,1.15,0],.12,2,true,12);
          break;
        case 'shuriken':
          this._glyph('star',D*q,1.2,Math.sin(q*pi)*.25,.15,q*TAU*1.3);
          this._curve(t=>[D*t,1.2,Math.sin(t*pi)*.25],15,.1,2,true,Math.max(0,q-.35),q);
          break;
        case 'hammer':
          this._glyph('hammer',D-.4*(1-q),1.15+2.7*(1-q),0,.21,-(1-q)*pi*.6,0,'side');
          if(h)this._polygon(D,.13,0,.5+h*1.3,4,2,'ground',pi/4);
          break;
        case 'grass-wave':
          for(let i=0;i<3;i++){
            const b=this._releaseBeat(i,r),x=D*ease(b);if(!b)continue;
            this._curve(t=>[x,.18+Math.sin(t*pi)*(.45+i*.12),(t-.5)*(1.25+i*.35)],20,.18,i%2?2:0);
          }break;
        case 'seed-volley':
          for(let i=0;i<3;i++){
            const b=this._releaseBeat(i,r);if(!b)continue;
            const path=t=>[D*t,.9+Math.sin(t*pi)*(1.0+i*.25),(i-1)*Math.sin(t*pi)];
            const a=path(b);this._cube(a[0],a[1],a[2],.36,0,false,b*4+i);
            this._curve(path,12,.1,2,true,Math.max(0,b-.25),b);
          }break;
        case 'chain':
          for(let i=0;i<7;i++){
            const g=smooth((r-i*.09)/.3);if(!g)continue;
            this._polygon(D*(i+1)/7,1.1,0,.3*g,4,i%2?2:0,i%2?'side':'front',pi/4,.12);
          }break;
        case 'push-ring':
          this._ring(D*q,1.15,0,.4+.6*q,0,'front',q,1,32,.19);
          this._cube(D*q,1.15,0,.22,2,true);
          break;
        case 'sky-stairs':
          for(let i=0;i<7;i++){
            const g=smooth((r-i*.085)/.3);if(!g)continue;
            const height=(.23+i*.14)*g;
            this._box(D*(i+1)/7,height/2,0,.52,height,.68,i%2?2:0);
          }break;
        case 'wind-top':
          this._box(D*q,1.15,0,.35,.8,.35,0,false,.15,r*TAU*2,.15);
          this._curve(t=>{const a=t*TAU*2+r*TAU,rad=.12+t*.45;return [D*q-(1-t)*1.2,1.15+Math.cos(a)*rad,Math.sin(a)*rad];},38,.13,2);
          break;
        case 'twin-claw':
          for(let i=0;i<2;i++){
            const b=ease(this._releaseBeat(i,r)),side=i?1:-1;
            this._curve(t=>[D-.4+Math.sin(t*pi)*.4,.3+t*1.7,side*(1-t)*1.05],24,.19,i?2:0,true,Math.max(0,b-.65),b);
          }break;
        case 'cross-cut':
          for(let i=0;i<2;i++){
            const b=ease(this._releaseBeat(i,r)),side=i?1:-1;if(!b)continue;
            this._line([D,.35,-side*.9],[D,.35+b*1.75,mix(-side*.9,side*.9,b)],.22,i?2:0,true,24);
          }break;
        case 'shield-rush':
          this._glyph('shield',D*q,1.15,0,.19,0,0);
          for(const z of [-.5,.5])this._line([Math.max(0,D*q-1.2),1.15,z],[D*q-.25,1.15,z],.1,2,true,10);
          break;
        case 'spark-rain':
          for(let i=0;i<5;i++){
            const b=this._releaseBeat(i,r);if(!b)continue;
            const x=D+(i%2-.5)*.45,y=.35+(1-ease(b))*3.2,z=(i-2)*.43;
            this._cube(x,y,z,.25,0,false,b*3);this._line([x,y,z],[x,y+.65,z],.1,2,true,5);
          }break;
        case 'diamond-drill':
          this._glyph('diamond',D*q,1.2,0,.23,r*TAU*1.8,0);
          this._ring(D*q-.35,1.2,0,.42,2,'front',r*TAU,1,22,.13);
          break;
        case 'brave-heart':
          this._glyph('heart',D*q,1.1+Math.sin(q*pi)*1.0,Math.sin(q*pi)*.55,.17,Math.sin(q*pi)*.18,0);
          this._curve(t=>[D*t,1.1+Math.sin(t*pi),Math.sin(t*pi)*.55],22,.11,2,true,Math.max(0,q-.4),q);
          break;
        case 'leaf-return': {
          const x=h?D*(1-h*.6):D*q,z=h?Math.sin(h*pi)*1.0:Math.sin(q*pi)*1.3;
          this._glyph('leaf',x,1.2,z,.19,-r*TAU*.7-h*3,0,'ground');
          this._curve(t=>[D*t,1.2,Math.sin(t*pi)*1.3],26,.12,2,true,Math.max(0,q-.4),q);
          break;
        }
        case 'echo-rings':
          for(let i=0;i<3;i++){const b=this._releaseBeat(i,r);if(b)this._ring(D,.12+i*.07,0,.18+b*(1.25+i*.12),i%2?2:0,'ground',0,1,28,.13);}
          break;
        case 'water-ribbon':
          this._curve(t=>[D*t,1.1+Math.sin(t*TAU*1.4-r*3)*.25,Math.sin(t*TAU*1.5-r*2)*.45],40,.2,0,true,Math.max(0,q-.65),q);
          this._curve(t=>[D*t,1.1+Math.sin(t*TAU*1.4-r*3)*.25+.18,Math.sin(t*TAU*1.5-r*2)*.45],30,.09,2,true,Math.max(0,q-.65),q);
          break;
        case 'wind-sigil':
          this._curve(t=>{const a=t*TAU*2.2;return [D*q,1.2+Math.cos(a)*(.1+t*.9),Math.sin(a)*(.1+t*.9)];},46,.16,0,true,0,q);
          break;
        case 'lucky-die': {
          const x=D*q,y=.75+Math.sin(q*pi)*1.1,angle=r*TAU*1.3;
          this._box(x,y,0,.7,.7,.7,0,false,0,angle,0);
          for(const [dy,dz] of [[0,0],[-.17,-.17],[.17,.17],[-.17,.17],[.17,-.17]]){
            this._cube(x+Math.cos(angle)*.36+Math.sin(angle)*dz,y+dy,-Math.sin(angle)*.36+Math.cos(angle)*dz,.1,3);
          }break;
        }
        case 'block-fist':
          this._glyph('fist',D*q,1.15,0,.19,0,0);
          this._box(D*q*.5,1.05,0,Math.max(.1,D*q-.45),.26,.34,1);
          for(const z of [-.65,.65])this._line([Math.max(0,D*q-.8),1.1,z],[D*q-.15,1.1,z],.09,2,true,6);
          break;
        case 'rainbow-bow':
          this._curve(t=>[.2+Math.sin(t*pi)*.35,.35+t*1.5,0],24,.15,0);
          this._line([.2,.35,0],[.2-.35*(1-q),1.1,0],.07,2,true,7);
          this._line([.2,1.85,0],[.2-.35*(1-q),1.1,0],.07,2,true,7);
          this._glyph('arrow',D*q,1.1+Math.sin(q*pi)*.55,0,.13,-(1-q)*.25,2,'side');
          break;
        case 'snowball': {
          const x=D*q,y=.65+Math.sin(q*pi)*1.5;
          this._cube(x,y,0,.65,0,false,r*4);
          for(let i=0;i<6;i++){const a=i*TAU/6;this._cube(x+Math.cos(a)*.27,y+Math.sin(a)*.27,.1,.26,3);}
          if(h)this._burst(D,.65,0,h,28,0,1.7);
          break;
        }
        case 'crystal-row':
          for(let i=0;i<7;i++){const g=smooth((r-i*.085)/.25)*flight;if(g)this._spike(D*(i+1)/7,.12,(i%2-.5)*.3,g*(.8+i*.12),i%2?2:0,i*.3);}
          break;
        case 'little-comet':
          this._comet(D-2*(1-q),1.0+3.6*(1-q),1.2*(1-q),.6,0,[-.55,1,.3]);
          break;
        case 'twin-return':
          for(let i=0;i<2;i++){
            const side=i?1:-1,angle=side*r*TAU,x=D*q,y=1.15+.2*Math.sin(q*pi),z=side*Math.sin(q*pi)*1.1;
            const points=[[-.42,-.25],[0,0],[-.42,.25]].map(([u,v])=>[x+u*Math.cos(angle)-v*Math.sin(angle),y,z+u*Math.sin(angle)+v*Math.cos(angle)]);
            this._line(points[0],points[1],.2,i?2:0,false,6);this._line(points[1],points[2],.2,i?2:0,false,6);
          }break;
        case 'earth-ripple':
          for(let i=0;i<8;i++)for(let j=-1;j<=1;j++){
            const height=.12+.7*pulse(q,i/7,.22);if(height>.125)this._box(D*i/7,height/2,j*.58,.53,height,.5,j===0?0:1);
          }break;
        case 'bell-pulse':
          for(let i=0;i<3;i++){const b=this._releaseBeat(i,r);if(b)this._polygon(D*ease(b),1.1,0,.35+b*.55,4,i%2?2:0,'front',pi/4,.15);}
          break;
        case 'infinity-ribbon':
          this._curve(t=>[D*q,1.25+Math.sin(t*TAU*2)*.5,Math.sin(t*TAU)*1.0],48,.16,0,true,Math.max(0,q-.7),q);
          this._cube(D*q,1.25+Math.sin(q*TAU*2)*.5,Math.sin(q*TAU),.24,2,true,q*4);
          break;

        // Tier 2: 16 coordinated volleys, creatures and moving structures.
        case 'orbit-blades':
          for(let i=0;i<2;i++){
            const a=q*TAU*1.5+i*pi;
            this._glyph('sword',D*q,1.5+Math.cos(a)*.55,Math.sin(a)*.75,.17,a,0,'side');
            this._curve(t=>{const b=t*TAU*1.5+i*pi;return [D*t,1.5+Math.cos(b)*.55,Math.sin(b)*.75];},28,.1,2,true,Math.max(0,q-.35),q);
          }break;
        case 'leaf-cyclone':
          for(let i=0;i<7;i++){
            const a=i*TAU/7+r*TAU*1.3,rad=1.55-q*.85;
            this._glyph('leaf',D+Math.cos(a)*rad,.45+(1-q)*1.7+i*.09,Math.sin(a)*rad,.13,a,0,'ground');
          }break;
        case 'thunder-hammer':
          this._glyph('hammer',D,1.35+3.5*(1-q),0,.27,-(1-q)*.8,0,'side');
          for(let i=0;i<5;i++){
            const a=i*TAU/5,reach=.4+q*1.25;
            this._line([D,.2,0],[D+Math.cos(a)*reach,.18,Math.sin(a)*reach],.13,2,true,10);
            this._line([D+Math.cos(a)*reach,.18,Math.sin(a)*reach],[D+Math.cos(a+.18)*(reach+.35),.18,Math.sin(a+.18)*(reach+.35)],.12,0,true,4);
          }break;
        case 'diamond-fan':
          for(let i=0;i<7;i++){
            const b=this._releaseBeat(i,r);if(!b)continue;
            this._glyph('diamond',D*b,.9+Math.sin(b*pi)*(1.8+(i%3)*.3),(i-3)*.5*Math.sin(b*pi),.14,b*3+i*.3,0);
          }break;
        case 'water-serpent':
          this._dragon(t=>[D*t,1.1+Math.sin(t*pi*1.5)*.4,Math.sin(t*TAU)*.65],q,.9,0,16);
          this._curve(t=>[D*t,.25,Math.sin(t*TAU)*.7],40,.14,2,true,Math.max(0,q-.55),q);
          break;
        case 'marching-wall':
          for(let row=0;row<3;row++){
            const b=this._releaseBeat(row,r);if(!b)continue;
            for(let col=-2;col<=2;col++)this._box(D*ease(b)-row*.18,.45+row*.08,col*.45,.32,.85,.4,col%2?1:0);
          }break;
        case 'triple-comet':
          for(let i=0;i<3;i++){
            const b=ease(this._releaseBeat(i,r));if(!b)continue;
            this._comet(D*b+(i-1)*1.4*(1-b),.9+Math.sin(b*pi)*2.5+(1-b)*1.4,(i-1)*(1-b)*1.2,.58,0,[-.8,1,(i-1)*.4]);
          }break;
        case 'ice-crown':
          for(let i=0;i<6;i++){
            const a=i*TAU/6,b=ease(this._releaseBeat(i%3,r));
            if(b)this._spike(D+Math.cos(a)*1.05,.15,Math.sin(a)*1.05,(.8+(i%2)*.65)*b*flight,0,a);
          }
          this._ring(D,.17,0,1.05,2,'ground',0,1,32,.15);
          break;
        case 'arrow-fan':
          for(let i=0;i<5;i++){
            const b=this._releaseBeat(i,r);if(!b)continue;
            const side=i-2,z=side*.65*Math.sin(b*pi);
            this._glyph('arrow',D*b,1.1+Math.sin(b*pi)*.6,z,.12,side*(1-b)*.2,0,'side');
            this._curve(t=>[D*t,1.1+Math.sin(t*pi)*.6,side*.65*Math.sin(t*pi)],12,.08,2,true,Math.max(0,b-.23),b);
          }break;
        case 'hex-seal': {
          const radius=1.8-q*1.2+h;
          this._glyph('diamond',D,1.3,0,.22,r*pi,0);
          this._polygon(D,.18,0,radius,6,0,'ground',r*pi*.35,.17);
          for(let i=0;i<6;i++){const a=i*TAU/6+r*pi*.35;this._line([D+Math.cos(a)*radius,.2,Math.sin(a)*radius],[D+Math.cos(a)*radius,.2+q,Math.sin(a)*radius],.12,2,true,6);}
          break;
        }
        case 'rolling-gear':
          this._gear(D*q,.95,0,.82,-r*TAU*1.6,0,'side');
          this._gear(D*q-.65,.38,.35,.27,r*TAU*2.8,2,'side');
          break;
        case 'crystal-coil':
          for(let i=0;i<2;i++)this._curve(t=>{const a=t*TAU*2+i*pi,rad=.85-t*.25;return [D+Math.cos(a)*rad,.2+t*2.6,Math.sin(a)*rad];},42,.19,i?2:0,true,0,q);
          break;
        case 'ember-jet':
          this._curve(t=>[D*t,1.1+Math.sin(t*TAU*3)*.23,Math.sin(t*TAU*2)*.33],42,.25,0,true,Math.max(0,q-.65),q);
          for(let i=1;i<=3;i++)if(q>i/4)this._polygon(D*i/4,1.1,0,.6,4,2,'front',pi/4+r*.3,.1);
          this._glyph('arrow',D*q,1.1,0,.16,0,2,'side');
          break;
        case 'four-beats':
          for(let i=0;i<4;i++){
            const b=this._releaseBeat(i,r);if(!b)continue;
            this._polygon(D*ease(b),.6+Math.sin(b*pi)*.7,0,.3+i*.18,4,i%2?2:0,i%2?'front':'side',b*.6,.15);
          }break;
        case 'butterfly-flight':
          for(let i=0;i<5;i++){
            const b=this._releaseBeat(i,r);if(!b)continue;
            const x=D*b,y=1.15+Math.sin(b*pi)*(.8+i*.18),z=(i-2)*.5*Math.sin(b*pi),flap=Math.sin(b*TAU*3+i)*.45;
            this._box(x,y,z,.15,.5,.15,2);
            for(const side of [-1,1]){
              this._box(x,y+.16,z+side*.3,.16,.38,.48,0,false,side*flap,0,0);
              this._box(x,y-.18,z+side*.23,.15,.23,.32,0,false,-side*flap,0,0);
            }
          }break;
        case 'spark-tower':
          for(let i=0;i<3;i++){
            const g=ease(this._releaseBeat(i,r));if(g)this._box(D,.2+i*.45*g,0,1.1-i*.24,.36*g,1.1-i*.24,i%2?2:0);
          }
          this._glyph('star',D,1.2+q*.6+h*2.0,0,.18,r*.6,2);
          if(h)this._line([D,1.2,0],[D,1.8+h*2.0,0],.15,0,true,14);
          break;

        // Tier 3: 8 larger set pieces; the camera eases gently into the action.
        case 'four-winds':
          for(let i=0;i<4;i++){
            const start=i*TAU/4;
            this._dragon(t=>{const a=start+t*TAU*1.15,rad=2.2-t*1.65;return [D+Math.cos(a)*rad,.65+t*1.5,Math.sin(a)*rad];},q,.65,i%2?2:0,10);
          }
          this._ring(D,.15,0,1.8-h*.8,2,'ground',r*.4,1,36,.15);
          break;
        case 'great-meteor': {
          const x=D-1.8*(1-q),y=1.0+6*(1-q),z=-(1-q)*.7;
          this._comet(x,y,z,1.5,0,[-.5,1,-.2]);
          for(let i=0;i<8;i++){const a=i*TAU/8+r;this._cube(x+Math.cos(a)*.75,y+Math.sin(a)*.7,z,.33,1,false,r*2+i);}
          if(h){this._ring(D,.16,0,.5+h*3.4,2,'ground',0,1,48,.22);this._burst(D,.3,0,h,42,1,3);}
          break;
        }
        case 'guardian-moons':
          for(let i=0;i<2;i++){
            const angle=r*TAU*.9+i*pi,radius=1.7+h*.6;
            this._curve(t=>{const a=angle+t*pi*1.45;return i?[D+Math.cos(a)*radius,1.7+Math.sin(a)*radius,0]:[D,1.7+Math.sin(a)*radius,Math.cos(a)*radius];},46,.28,i?2:0);
          }
          this._glyph('star',D,1.7,0,.16,-r*2,2);
          break;
        case 'crystal-temple':
          this._glyph('diamond',D,2.6+Math.sin(q*pi)*.4,0,.31,r*pi*.6,0);
          for(let i=0;i<8;i++){
            const a=i*TAU/8,b=ease(this._releaseBeat(i,r)),radius=1.55*(1-h*.45);
            if(b)this._spike(D+Math.cos(a)*radius,.15,Math.sin(a)*radius,(1.2+(i%2)*1.1)*b*flight,0,a);
          }
          this._polygon(D,.12,0,1.8,8,2,'ground',0,.13);
          break;
        case 'ocean-vortex':
          for(let i=0;i<3;i++)this._curve(t=>{const a=t*TAU*2+r*2+i*TAU/3,rad=.4+t*1.65;return [D+Math.cos(a)*rad,.2+t*3.4*q,Math.sin(a)*rad];},54,.23,i%2?2:0,true,0,q);
          this._ring(D,.14,0,1.5+q*.7,0,'ground',r,1,40,.22);
          break;
        case 'phoenix': {
          const x=D*q,y=1.4+Math.sin(q*pi)*3,z=Math.sin(q*pi)*.45;
          this._glyph('bird',x,y,z,.34,0,0);
          for(let side of [-1,1])for(let i=0;i<3;i++)this._box(x-.12*i,y+.4+i*.17+Math.sin(r*TAU*2)*.12,z+side*(1.0+i*.24),.27,.17,.45,2,false,side*.3,0,0);
          for(let i=-1;i<=1;i++)this._curve(t=>[D*t,1.4+Math.sin(t*pi)*3,Math.sin(t*pi)*.45+i*.17],30,.13,i?2:0,true,Math.max(0,q-.4),q);
          break;
        }
        case 'clockwork': {
          const clock=r<.42?r:r<.60?.42:.42+(r-.60)*1.8;
          for(let i=0;i<3;i++)this._gear(D,1.65,0,.65+i*.45,clock*TAU*(i%2?-1:1)*(1+i*.35),i%2?2:0,i===1?'side':'front');
          const a=clock*TAU;this._line([D,1.65,0],[D,1.65+Math.sin(a)*1.25,Math.cos(a)*1.25],.18,2,true,10);
          break;
        }
        case 'star-garden':
          for(let i=0;i<4;i++){
            const b=ease(this._releaseBeat(i,r)),a=i*TAU/4,x=D+Math.cos(a)*1.15,z=Math.sin(a)*1.15;if(!b)continue;
            this._line([0,.12,0],[x*b,.12,z*b],.13,1,true,18);
            this._line([x,.2,z],[x,.3+b*1.35,z],.17,1,false,8);
            this._glyph('flower',x,.3+b*1.5+h*1.5,z,.19,r*.2,0);
          }break;

        // Tier 4: 4 complete finales, each with its own large-scale structure.
        case 'rainbow-dragon': {
          const path=t=>[D*t+Math.cos(t*TAU*1.3)*Math.sin(t*pi)*1.6,1.6+Math.sin(t*pi)*4,Math.sin(t*TAU*1.3)*1.8];
          this._dragon(path,q,1.65,0,24);
          const rainbow=[0x89e6c0,0xa8eaff,0xc0b1ff,0xffb1ce,0xffc187,0xf2e27c,0x9ce3a2];
          for(let i=0;i<7;i++){
            const a=i*TAU/7+r*.65,rad=2.4*(1-h*.35),b=ease(this._releaseBeat(i,r));
            if(b)this._glyph('star',D+Math.cos(a)*rad,1.1+Math.sin(i+r)*.35+b*.8,Math.sin(a)*rad,.12,a,rainbow[i]);
          }
          if(h)this._ring(D,.18,0,.7+h*3.8,2,'ground',0,1,54,.22);
          break;
        }
        case 'cosmic-gate': {
          this._ring(.25,1.55,0,1.1*q,0,'front',r*.5,1,44,.23);
          this._polygon(D,1.65,0,1.7*q,8,2,'front',-r*.4,.2);
          const head=ease(clamp((r-.2)/.8));
          this._glyph('star',D*head,1.6,0,.25,r*pi,2);
          for(const lane of [0,-1,1])this._curve(t=>[D*t,1.6+Math.sin(t*TAU+r*2)*.12,lane*.22],30,.13,0,true,Math.max(0,head-.65),head);
          this._ring(D,1.65,0,1.4*q,0,'front',r*.5,1,42,.16);
          for(let i=0;i<5;i++){
            const a=i*TAU/5-r*.4,b=(i+2)*TAU/5-r*.4;
            if(q>i*.15)this._line([D,1.65+Math.sin(a)*1.1,Math.cos(a)*1.1],[D,1.65+Math.sin(b)*1.1,Math.cos(b)*1.1],.1,2,true,10);
          }break;
        }
        case 'four-biome-blades': {
          const colors=[0x86ddb0,0xc2a3ff,0xb8edff,0xffbd7c];
          const plunge=ease(clamp((r-.56)/.44));
          // The finishing blade takes priority over the decorative biome
          // accents when a constrained renderer reaches its voxel budget.
          if(plunge)this._glyph('sword',D,2.1+(1-plunge)*4.5,0,.43,pi,2,'front');
          for(let i=0;i<4;i++){
            const b=ease(this._releaseBeat(i,r)),a=i*TAU/4+r*1.1,rad=2.0*(1-b)+.35;
            this._glyph('sword',D+Math.cos(a)*rad,1.7+(1-b)*1.3,Math.sin(a)*rad,.25,a+pi,colors[i],'side');
            const c=[D+Math.cos(a)*rad,.15,Math.sin(a)*rad];
            if(i===0)this._glyph('leaf',c[0],.3,c[2],.1,a,colors[i],'ground');
            if(i===1)this._spike(c[0],.12,c[2],.55*b,colors[i],a);
            if(i===2)this._polygon(c[0],.18,c[2],.35,6,colors[i],'ground',a,.1);
            if(i===3)this._comet(c[0],.3,c[2],.24,colors[i],[0,.6,0]);
          }
          if(h)this._polygon(D,.15,0,.65+h*3.0,8,2,'ground',pi/8,.2);
          break;
        }
        case 'star-castle':
          for(let i=0;i<4;i++){
            const b=ease(this._releaseBeat(i,r)),x=D+(i<2?-1.05:1.05),z=(i%2?-1:1)*1.05;if(!b)continue;
            this._box(x,.65*b,z,.65,1.3*b,.65,1);
            this._box(x,1.35*b,z,.78,.2,.78,0);
            for(let j=-1;j<=1;j++)this._cube(x+j*.25,1.58*b,z,.22,2);
          }
          for(const z of [-1.05,1.05])this._box(D,.4*q,z,1.5,.65*q,.22,0);
          this._box(D+1.05,.4*q,0,.22,.65*q,1.5,0);
          this._glyph('star',D,2.0+q*1.0,0,.3,r*.5,2);
          this._line([D,.3,0],[D,2.0+q*1.0,0],.18,2,true,24);
          if(r>.55)this._glyph('shield',D-.45,1.5,0,.27*smooth((r-.55)/.45),0,0);
          if(h)this._ring(D,.16,0,1.4+h*2.3,2,'ground',0,1,48,.2);
          break;
        default: throw new Error('Missing combat choreography: '+kind);
      }
    }

    diagnostics() {
      const s=this._session;
      return Object.assign({active:this.active,plays:this._plays,completed:this._completed,cancelled:this._cancelled,
        liveResources:this._created-this._released,voxelCount:s?s.count:0,meshCount:s?s.meshes.filter(m=>m.visible).length:0},
      s?{moveId:s.move.id,tier:s.move.tier,phase:PHASES[Math.max(0,s.phaseIndex)][0],elapsed:s.elapsed,duration:s.duration,
        progress:s.progress,impactFired:s.impactFired,impactDelivered:s.impactDelivered,preview:s.preview,
        budget:s.budget,peakVoxels:s.peakCount,signature:s.move.signature,mode:s.reduced?'reduced':s.software?'software':'webgl'}:this._last||{phase:'idle'});
    }

    dispose() {
      if(this._disposed)return;
      this._disposed=true;
      try { this.cancel('dispose'); }
      finally {
        this._listeners.forEach(remove=>remove());this._listeners.length=0;
        if(this._overlay?.parentNode)this._overlay.parentNode.removeChild(this._overlay);
        this._overlay=null;this._title=null;this._tier=null;this._description=null;
        this._phaseText=null;this._progress=null;this._skip=null;
      }
    }
  }

  root.WordcraftCombatFX=WordcraftCombatFX;
})(typeof window!=='undefined'?window:globalThis);
