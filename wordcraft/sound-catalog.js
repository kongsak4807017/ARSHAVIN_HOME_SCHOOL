/* Original Wordcraft chip-synth scores. No samples, external audio or melodies. */
(function (root) {
  'use strict';
  const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);
  const tone = (at, frequency, duration, type = 'triangle', volume = .05, extra = {}) =>
    ({ kind: 'tone', at, frequency, duration, type, volume, ...extra });
  const noise = (at, duration, filter, frequency, to, volume = .035, extra = {}) =>
    ({ kind: 'noise', at, duration, filter, frequency, to, volume, ...extra });
  const notes = (list, spacing, duration, type = 'triangle', volume = .045, start = 0, extra = {}) =>
    list.map((midi, i) => tone(start + i * spacing, hz(midi), duration, type, volume,
      { pan: i % 2 ? .18 : -.18, ...extra }));
  const effect = (id, name, category, description, events, cooldown = .09) => ({
    id, name, category, description, cooldown,
    duration: Math.round(Math.max(...events.map(e => e.at + e.duration)) * 1000) / 1000,
    events
  });

  const effects = [
    effect('slash-leaf', 'ดาบใบไม้', 'combat', 'ลมสั้นกับปลายดาบเสียงใส', [
      noise(0, .16, 'bandpass', 700, 3600, .044), tone(.025, 310, .15, 'triangle', .052, { to: 930 }), tone(.12, 1180, .065, 'square', .012)]),
    effect('slash-heavy', 'ดาบไม้หนัก', 'combat', 'ปัดลมต่ำแล้วกระทบเป็นประกาย', [
      noise(0, .23, 'lowpass', 1800, 260, .065), tone(0, 180, .22, 'triangle', .09, { to: 58 }), tone(.09, 610, .1, 'square', .022), tone(.12, 920, .08, 'sine', .026)], .16),
    effect('arrow-loose', 'ปล่อยลูกศร', 'combat', 'สายธนูเด้งแล้วพุ่งผ่านลม', [
      tone(0, 240, .13, 'triangle', .067, { to: 540 }), tone(.016, 720, .07, 'square', .016), noise(.045, .24, 'bandpass', 3200, 900, .037)]),
    effect('arrow-impact', 'ลูกศรปักไม้', 'combat', 'ไม้กระทบกับสายที่สั่นสั้น', [
      noise(0, .055, 'lowpass', 950, 420, .055), tone(0, 170, .085, 'sine', .075, { to: 100 }), tone(.055, 470, .085, 'triangle', .026, { to: 390 })]),
    effect('shield-block', 'โล่รับพลัง', 'combat', 'โล่ดังกลมกับขอบโลหะเบา', [
      tone(0, 245, .23, 'triangle', .07), tone(0, 735, .19, 'sine', .035), tone(.008, 1120, .12, 'square', .012), noise(0, .055, 'highpass', 2300, 1300, .025)], .15),
    effect('parry-star', 'ปัดประกายดาว', 'combat', 'ติ๊งคู่แล้วไต่ขึ้นอย่างรวดเร็ว', [
      tone(0, 1400, .13, 'sine', .046), tone(.035, 2100, .16, 'sine', .025), tone(.085, 930, .11, 'triangle', .04, { to: 1860 }), noise(.01, .035, 'highpass', 4800, 3400, .012)]),
    effect('punch-soft', 'หมัดนุ่ม', 'combat', 'ป๊อกต่ำกระชับไม่แหลม', [
      tone(0, 145, .095, 'sine', .1, { to: 62 }), noise(.008, .07, 'bandpass', 900, 480, .045), tone(.035, 310, .045, 'triangle', .025)], .065),
    effect('staff-swing', 'คทาปัดลม', 'combat', 'ลมกลวงสองช่วงกับเสียงไม้', [
      noise(0, .1, 'bandpass', 430, 1400, .04, { q: 1.5, pan: -.24 }), noise(.1, .16, 'bandpass', 1700, 550, .032, { q: 1.3, pan: .24 }), tone(.08, 220, .1, 'triangle', .04)]),
    effect('wand-burst', 'คทาปล่อยแสง', 'combat', 'ชิปห้าเม็ดพร้อมพลังกลม', [
      ...notes([67, 74, 79, 76, 86], .045, .11, 'square', .019), tone(0, 190, .3, 'sine', .052, { to: 760 }), noise(.12, .14, 'highpass', 2800, 5200, .018)], .17),
    effect('sword-combo', 'ดาบสามจังหวะ', 'combat', 'ฟันสั้น ฟันกลับ แล้วแตะปลาย', [
      noise(0, .09, 'bandpass', 900, 2500, .042), tone(.01, 360, .08, 'triangle', .045, { to: 620 }),
      noise(.16, .1, 'highpass', 1700, 3100, .026), tone(.17, 520, .09, 'square', .019, { to: 290 }),
      tone(.34, 210, .12, 'sine', .07, { to: 90 }), tone(.37, 1046, .13, 'sine', .032)], .34),

    effect('ember-pop', 'สะเก็ดอุ่น', 'magic', 'ประกายไฟสามเม็ดกับเสียงปุ', [
      noise(0, .045, 'lowpass', 1600, 500, .042), noise(.075, .03, 'bandpass', 2700, 900, .026), noise(.16, .04, 'highpass', 3800, 2200, .019), tone(.015, 190, .17, 'triangle', .052, { to: 510 })]),
    effect('frost-chime', 'เกล็ดหิมะ', 'magic', 'ระฆังน้ำแข็งโปร่งสามชั้น', [
      tone(0, hz(86), .48, 'sine', .037, { attack: .012, pan: -.2 }), tone(.085, hz(93), .42, 'sine', .025, { pan: .22 }), tone(.21, hz(98), .31, 'triangle', .017, { detune: -4 })], .22),
    effect('water-bubble', 'ฟองน้ำคู่', 'magic', 'ฟองเด้งต่ำสูงคนละทิศ', [
      tone(0, 280, .15, 'sine', .074, { to: 690, attack: .014 }), tone(.19, 820, .18, 'sine', .06, { to: 310, attack: .009 }), noise(.24, .08, 'bandpass', 1000, 450, .012)]),
    effect('leaf-spiral', 'เกลียวใบไม้', 'magic', 'ใบไม้หมุนเป็นทำนองเว้นจังหวะ', [
      ...notes([72, 79, 76], .065, .16, 'triangle', .038), ...notes([81, 76, 84], .09, .18, 'sine', .03, .29), noise(0, .47, 'bandpass', 700, 2200, .016, { attack: .06 })], .24),
    effect('crystal-ring', 'วงคริสตัล', 'magic', 'แก้วสั่นใสโดยไม่ตีถี่', [
      tone(0, 660, .65, 'sine', .043, { attack: .008 }), tone(.015, 1001, .48, 'sine', .025, { pan: -.24 }), tone(.025, 1584, .3, 'triangle', .016, { pan: .24 }), tone(.26, 1320, .36, 'sine', .025)], .28),
    effect('moon-warp', 'ทางแสงจันทร์', 'magic', 'เสียงสองสายค่อย ๆ สวนกัน', [
      tone(0, 220, .85, 'triangle', .038, { to: 660, attack: .11, pan: -.3, cutoff: 1700 }), tone(.06, 880, .78, 'sine', .035, { to: 330, attack: .09, pan: .3 }),
      noise(.23, .48, 'bandpass', 470, 1900, .014, { attack: .1 }), ...notes([79, 86], .13, .27, 'sine', .027, .7)], .4),
    effect('sunshine-pulse', 'แสงแดดอุ่น', 'magic', 'สามลำแสงเป็นคอร์ดสว่าง', [
      tone(0, hz(60), .25, 'triangle', .045, { attack: .03 }), tone(0, hz(67), .23, 'sine', .025),
      tone(.21, hz(64), .27, 'triangle', .044, { attack: .035 }), tone(.21, hz(72), .25, 'sine', .026),
      tone(.45, hz(79), .36, 'sine', .043, { attack: .045 })], .28),
    effect('mushroom-bloom', 'เห็ดผลิบาน', 'magic', 'เสียงกลมงอกขึ้นแล้วบานสองกลีบ', [
      tone(0, 120, .24, 'sine', .064, { to: 330, attack: .02 }), tone(.19, 390, .22, 'triangle', .039, { to: 520 }), tone(.36, 780, .2, 'sine', .035), tone(.44, 1040, .22, 'sine', .026)], .2),
    effect('rune-draw', 'เขียนอักขระ', 'magic', 'เส้นแสงเป็นจังหวะยาวสั้น', [
      tone(0, hz(69), .19, 'square', .017, { hold: .075, cutoff: 2200 }), tone(.24, hz(76), .075, 'triangle', .043), tone(.36, hz(74), .1, 'square', .017), tone(.49, hz(81), .28, 'sine', .04), noise(.48, .12, 'highpass', 3300, 1800, .012)], .25),
    effect('heal-spark', 'ประกายฟื้นพลัง', 'magic', 'ทำนองยกขึ้นแล้วพักอย่างอ่อนโยน', [
      ...notes([64, 67, 71, 76], .1, .22, 'sine', .041), tone(.45, hz(72), .48, 'triangle', .03, { attack: .06 }), tone(.45, hz(79), .46, 'sine', .025)], .35),

    effect('wood-chip', 'เศษไม้เด้ง', 'gather', 'ไม้แห้งเคาะเป็นสองจุด', [
      noise(0, .04, 'bandpass', 750, 350, .052), tone(.008, 210, .07, 'triangle', .055, { to: 130 }), noise(.085, .035, 'lowpass', 1150, 650, .032), tone(.1, 370, .055, 'sine', .025)]),
    effect('stone-chip', 'สะเก็ดหิน', 'gather', 'หินดังกรุ๊งกับปลายสั้นแห้ง', [
      noise(0, .06, 'highpass', 1500, 900, .047), tone(0, 870, .105, 'triangle', .028), tone(.012, 1430, .08, 'sine', .02), tone(.09, 320, .065, 'square', .014)]),
    effect('crystal-chip', 'เก็บผลึก', 'gather', 'ชิ้นแก้วกระเด้งสามระดับ', [
      tone(0, hz(88), .17, 'sine', .045), tone(.075, hz(83), .14, 'triangle', .027), tone(.19, hz(95), .26, 'sine', .032), noise(.015, .025, 'highpass', 4600, 3500, .012)]),
    effect('shovel-scoop', 'ตักดิน', 'gather', 'ดินไหลผ่านพลั่วแล้วแตะขอบ', [
      noise(0, .26, 'lowpass', 1300, 230, .052, { attack: .045 }), tone(.025, 110, .18, 'triangle', .048, { to: 180 }), noise(.23, .045, 'bandpass', 1800, 900, .021)]),
    effect('seed-plant', 'ปลูกเมล็ด', 'gather', 'เมล็ดตกหลุมพร้อมเสียงนุ่ม', [
      tone(0, 620, .1, 'triangle', .043, { to: 240 }), noise(.09, .04, 'lowpass', 550, 180, .037), tone(.13, 196, .13, 'sine', .039, { to: 294 })]),
    effect('crop-pick', 'เก็บผักสด', 'gather', 'ใบขยับแล้วเด้งเป็นคู่โน้ต', [
      noise(0, .09, 'highpass', 2200, 4200, .025), tone(.065, hz(74), .14, 'triangle', .041), tone(.2, hz(81), .18, 'sine', .036)]),
    effect('forge-tap', 'ค้อนช่างฝีมือ', 'gather', 'ค้อนเบากับเสียงโลหะกังวาน', [
      tone(0, 290, .095, 'triangle', .063), tone(0, 1160, .27, 'sine', .029), tone(.006, 1890, .18, 'sine', .016), noise(0, .035, 'highpass', 3100, 1700, .025), tone(.15, 580, .11, 'triangle', .025)], .13),
    effect('stitch-pull', 'ดึงด้าย', 'gather', 'ด้ายเสียดสีและดีดสองปลาย', [
      noise(0, .13, 'bandpass', 2600, 1200, .021, { q: 2.2 }), tone(.03, 960, .045, 'square', .013, { to: 720 }), tone(.18, 530, .07, 'triangle', .037), tone(.25, 790, .06, 'triangle', .026)]),
    effect('page-flip', 'พลิกหน้าสมุด', 'gather', 'กระดาษบางพลิกกลับมุม', [
      noise(0, .08, 'highpass', 1800, 3400, .025), noise(.075, .13, 'bandpass', 3500, 1100, .024, { q: .4 }), tone(.18, 420, .04, 'sine', .016)]),
    effect('door-latch', 'กลอนประตูไม้', 'gather', 'กริ๊กไม้แล้วปิดอย่างนุ่มนวล', [
      tone(0, 760, .035, 'square', .018), noise(.03, .04, 'bandpass', 900, 500, .035), tone(.18, 160, .16, 'triangle', .056, { to: 100 }), noise(.18, .09, 'lowpass', 700, 250, .026)], .2),

    effect('hop-small', 'กระโดดเบา', 'movement', 'เสียงโค้งขึ้นเล็กน้อย', [
      tone(0, 185, .18, 'square', .019, { to: 520, cutoff: 1800 }), tone(.015, 370, .14, 'sine', .038), noise(0, .04, 'lowpass', 550, 300, .019)], .12),
    effect('land-grass', 'ลงบนหญ้า', 'movement', 'พื้นนุ่มกับใบหญ้าขยับ', [
      tone(0, 105, .13, 'sine', .067, { to: 58 }), noise(.005, .15, 'bandpass', 1250, 470, .038, { attack: .014 })], .13),
    effect('land-snow', 'ย่ำหิมะ', 'movement', 'กรอบเบาและพื้นหิมะนุ่ม', [
      noise(0, .12, 'highpass', 1700, 3100, .029), noise(.07, .16, 'lowpass', 900, 320, .026), tone(.015, 135, .09, 'triangle', .027)], .15),
    effect('splash-step', 'แตะน้ำตื้น', 'movement', 'น้ำกระจายกับหยดสองหยด', [
      noise(0, .18, 'bandpass', 1700, 600, .043), tone(.05, 480, .085, 'sine', .037, { to: 280 }), tone(.16, 760, .09, 'sine', .029, { to: 420 })], .16),
    effect('dash-ribbon', 'พุ่งริบบิ้น', 'movement', 'ริ้วลมจากซ้ายไปขวา', [
      noise(0, .19, 'highpass', 850, 4300, .032, { pan: -.35 }), tone(.015, 330, .2, 'triangle', .036, { to: 1320, pan: .3 }), tone(.2, 990, .09, 'square', .012)], .2),
    effect('glide-feather', 'ลอยแบบขนนก', 'movement', 'ลมนุ่มยาวกับโน้ตลอย', [
      noise(0, .48, 'bandpass', 800, 1600, .019, { attack: .1, q: .5 }), tone(.1, hz(76), .42, 'sine', .028, { attack: .08, to: hz(79) }), tone(.32, hz(83), .3, 'triangle', .018, { attack: .06 })], .32),
    effect('climb-step', 'ก้าวขึ้นบันได', 'movement', 'ไม้สองขั้นเสียงสูงขึ้น', [
      noise(0, .04, 'lowpass', 700, 350, .028), tone(.01, 210, .08, 'triangle', .041), noise(.13, .035, 'bandpass', 960, 480, .027), tone(.14, 280, .085, 'triangle', .037)], .15),
    effect('bridge-creak', 'สะพานไม้เอี๊ยด', 'movement', 'ไม้เสียดสีกลมโดยไม่แหลม', [
      tone(0, 140, .22, 'triangle', .037, { to: 205, attack: .035, cutoff: 900 }), tone(.21, 205, .21, 'square', .012, { to: 165, attack: .025, cutoff: 1000 }), noise(.09, .25, 'bandpass', 650, 430, .017, { q: 2 })], .3),

    effect('menu-peek', 'เปิดหน้าต่างเล็ก', 'interface', 'ชิปสองจุดไต่ขึ้น', [
      tone(0, hz(72), .065, 'square', .015, { cutoff: 2200 }), tone(.07, hz(79), .12, 'triangle', .031)]),
    effect('menu-back', 'กลับหน้าก่อน', 'interface', 'หยดสั้นตกลงอย่างนุ่ม', [
      tone(0, hz(74), .095, 'sine', .037, { to: hz(69) }), tone(.105, hz(62), .06, 'triangle', .023)]),
    effect('map-pin', 'ปักหมุดแผนที่', 'interface', 'แตะหมุดแล้วก้องเป็นวงเล็ก', [
      tone(0, 480, .055, 'triangle', .041, { to: 720 }), tone(.045, 1440, .24, 'sine', .024), noise(0, .025, 'highpass', 3200, 1800, .01)]),
    effect('quest-stamp', 'ตราภารกิจ', 'interface', 'ตรานุ่มตามด้วยคอร์ดรับรอง', [
      noise(0, .065, 'lowpass', 780, 250, .041), tone(0, 150, .09, 'sine', .055), tone(.12, hz(65), .24, 'triangle', .03), tone(.12, hz(72), .23, 'sine', .029), tone(.25, hz(77), .22, 'sine', .025)], .22),
    effect('friendship', 'เพื่อนมาแล้ว', 'interface', 'ทำนองทักทายสามวรรค', [
      ...notes([67, 71], .11, .19, 'triangle', .035), tone(.31, hz(74), .14, 'sine', .038), tone(.5, hz(72), .31, 'sine', .033), tone(.5, hz(79), .29, 'triangle', .018)], .35),
    effect('word-bloom', 'คำใหม่ผลิบาน', 'interface', 'ทำนองความสำเร็จมีช่องว่างให้พัก', [
      ...notes([60, 67, 76], .09, .23, 'triangle', .035), tone(.38, hz(74), .16, 'square', .013), tone(.61, hz(79), .38, 'sine', .037), tone(.61, hz(84), .34, 'sine', .022), noise(.6, .12, 'highpass', 4200, 2500, .01)], .4),

    effect('bird-pair', 'นกคุยกัน', 'nature', 'เสียงนกสองทิศคนละจังหวะ', [
      tone(0, 1250, .1, 'sine', .03, { to: 2050, pan: -.3 }), tone(.14, 1850, .085, 'sine', .025, { to: 1400, pan: -.3 }), tone(.36, 1120, .14, 'triangle', .02, { to: 1640, pan: .3 })], .3),
    effect('owl-answer', 'ออริตอบรับ', 'nature', 'ฮูกกลมสองเสียงกับปลายอุ่น', [
      tone(0, 330, .23, 'sine', .05, { to: 294, attack: .05, hold: .06 }), tone(.32, 392, .29, 'sine', .043, { to: 349, attack: .06, hold: .08 }), tone(.38, 698, .19, 'sine', .012)], .32),
    effect('frog-plop', 'กบข้างบ่อ', 'nature', 'กบเสียงต่ำแล้วน้ำกระเพื่อม', [
      tone(0, 115, .17, 'square', .019, { to: 235, cutoff: 700 }), tone(.12, 210, .19, 'sine', .048, { to: 105 }), tone(.29, 480, .095, 'sine', .028, { to: 270 })], .25),
    effect('campfire-tick', 'ไฟแคมป์เป๊าะ', 'nature', 'ไม้เป๊าะสามเม็ดเว้นระยะ', [
      noise(0, .028, 'highpass', 1900, 900, .027), tone(.005, 155, .06, 'triangle', .027), noise(.12, .045, 'bandpass', 1200, 500, .029), noise(.31, .025, 'highpass', 3300, 2100, .017)], .3),
    effect('rain-drop', 'หยดฝนบนใบไม้', 'nature', 'หยดน้ำใสกระทบแล้วสะท้อน', [
      tone(0, 970, .07, 'sine', .039, { to: 680 }), noise(.01, .035, 'highpass', 2700, 1600, .014), tone(.13, 1360, .09, 'triangle', .02, { to: 1020, pan: .2 })], .12),
    effect('breeze-bell', 'กระดิ่งสายลม', 'nature', 'กระดิ่งเบาในลมที่ผ่านไป', [
      noise(0, .65, 'bandpass', 900, 1800, .013, { attack: .12 }), tone(.07, hz(81), .52, 'sine', .028, { attack: .025, pan: -.25 }), tone(.3, hz(88), .45, 'sine', .023, { pan: .25 }), tone(.58, hz(84), .4, 'triangle', .017)], .4)
  ];

  // Authored to match each visible action: tension/charge, flight, then contact.
  // Pattern names come from the move catalogue, so rearranging its order never
  // changes a move's sound. Menus retain their own cues in game.js.
  const attackCues = Object.fromEntries([
    ['crescent', 'breeze-bell', 'staff-swing', 'slash-leaf'],
    ['uppercut', 'hop-small', 'slash-leaf', 'parry-star'],
    ['zigzag', 'rune-draw', 'sword-combo', 'parry-star'],
    ['dart', 'stitch-pull', 'arrow-loose', 'arrow-impact'],
    ['shuriken', 'crystal-ring', 'dash-ribbon', 'crystal-chip'],
    ['hammer', 'bridge-creak', 'slash-heavy', 'stone-chip'],
    ['grass-wave', 'land-grass', 'leaf-spiral', 'crop-pick'],
    ['seed-volley', 'seed-plant', 'arrow-loose', 'mushroom-bloom'],
    ['chain', 'forge-tap', 'stitch-pull', 'shield-block'],
    ['push-ring', 'water-bubble', 'staff-swing', 'shield-block'],
    ['sky-stairs', 'climb-step', 'glide-feather', 'frost-chime'],
    ['wind-top', 'breeze-bell', 'dash-ribbon', 'leaf-spiral'],
    ['twin-claw', 'staff-swing', 'sword-combo', 'punch-soft'],
    ['cross-cut', 'rune-draw', 'sword-combo', 'slash-heavy'],
    ['shield-rush', 'shield-block', 'dash-ribbon', 'punch-soft'],
    ['spark-rain', 'rain-drop', 'wand-burst', 'crystal-chip'],
    ['diamond-drill', 'crystal-ring', 'staff-swing', 'crystal-chip'],
    ['brave-heart', 'friendship', 'heal-spark', 'word-bloom'],
    ['leaf-return', 'bird-pair', 'slash-leaf', 'leaf-spiral'],
    ['echo-rings', 'frog-plop', 'water-bubble', 'splash-step'],
    ['water-ribbon', 'water-bubble', 'dash-ribbon', 'splash-step'],
    ['wind-sigil', 'rune-draw', 'glide-feather', 'breeze-bell'],
    ['lucky-die', 'wood-chip', 'hop-small', 'stone-chip'],
    ['block-fist', 'forge-tap', 'dash-ribbon', 'punch-soft'],
    ['rainbow-bow', 'breeze-bell', 'arrow-loose', 'sunshine-pulse'],
    ['snowball', 'frost-chime', 'hop-small', 'land-snow'],
    ['crystal-row', 'shovel-scoop', 'mushroom-bloom', 'crystal-chip'],
    ['little-comet', 'ember-pop', 'arrow-loose', 'slash-heavy'],
    ['twin-return', 'stitch-pull', 'sword-combo', 'parry-star'],
    ['earth-ripple', 'shovel-scoop', 'bridge-creak', 'land-grass'],
    ['bell-pulse', 'breeze-bell', 'crystal-ring', 'parry-star'],
    ['infinity-ribbon', 'stitch-pull', 'dash-ribbon', 'heal-spark'],
    ['orbit-blades', 'crystal-ring', 'sword-combo', 'shield-block'],
    ['leaf-cyclone', 'bird-pair', 'leaf-spiral', 'land-grass'],
    ['thunder-hammer', 'forge-tap', 'slash-heavy', 'parry-star'],
    ['diamond-fan', 'frost-chime', 'wand-burst', 'crystal-chip'],
    ['water-serpent', 'frog-plop', 'moon-warp', 'splash-step'],
    ['marching-wall', 'bridge-creak', 'climb-step', 'stone-chip'],
    ['triple-comet', 'campfire-tick', 'ember-pop', 'slash-heavy'],
    ['ice-crown', 'frost-chime', 'mushroom-bloom', 'land-snow'],
    ['arrow-fan', 'leaf-spiral', 'arrow-loose', 'arrow-impact'],
    ['hex-seal', 'rune-draw', 'moon-warp', 'shield-block'],
    ['rolling-gear', 'forge-tap', 'bridge-creak', 'wood-chip'],
    ['crystal-coil', 'stitch-pull', 'crystal-ring', 'crystal-chip'],
    ['ember-jet', 'campfire-tick', 'dash-ribbon', 'ember-pop'],
    ['four-beats', 'wood-chip', 'punch-soft', 'shield-block'],
    ['butterfly-flight', 'bird-pair', 'glide-feather', 'friendship'],
    ['spark-tower', 'climb-step', 'wand-burst', 'sunshine-pulse'],
    ['four-winds', 'breeze-bell', 'leaf-spiral', 'shield-block'],
    ['great-meteor', 'campfire-tick', 'slash-heavy', 'stone-chip'],
    ['guardian-moons', 'owl-answer', 'moon-warp', 'frost-chime'],
    ['crystal-temple', 'rune-draw', 'crystal-ring', 'crystal-chip'],
    ['ocean-vortex', 'rain-drop', 'moon-warp', 'splash-step'],
    ['phoenix', 'bird-pair', 'ember-pop', 'sunshine-pulse'],
    ['clockwork', 'forge-tap', 'stitch-pull', 'parry-star'],
    ['star-garden', 'seed-plant', 'mushroom-bloom', 'crop-pick'],
    ['rainbow-dragon', 'owl-answer', 'moon-warp', 'word-bloom'],
    ['cosmic-gate', 'door-latch', 'moon-warp', 'crystal-ring'],
    ['four-biome-blades', 'rune-draw', 'sword-combo', 'sunshine-pulse'],
    ['star-castle', 'bridge-creak', 'mushroom-bloom', 'quest-stamp']
  ].map(([pattern, telegraph, release, impact]) => [pattern, { telegraph, release, impact }]));

  // Scores below are written in beats, with a distinct melody, harmony and
  // accompaniment pattern for each piece. Soft chip waves keep the mix light.
  function composition(id, name, description, bpm, beatsPerBar, melody, chords, sound) {
    // The familiar melodies keep their identity, with a more playful walking
    // tempo and a small mid-range accompaniment audible on tablet speakers.
    bpm = Math.round(bpm * 1.12);
    const events = [];
    for (const [at, midi, duration] of melody) events.push({
      ...tone(at, hz(midi), duration, sound.lead, sound.leadVolume || .056,
        { attack: sound.attack || .025, cutoff: sound.cutoff || 2400, pan: at % 2 ? .14 : -.14 }), lane: 'melody'
    });
    chords.forEach((chord, bar) => {
      const start = bar * beatsPerBar;
      chord.forEach((midi, i) => events.push({
        ...tone(start + i * .035, hz(midi), beatsPerBar * .86, sound.pad || 'triangle', .018,
          { attack: .23, cutoff: sound.padCutoff || 1000, pan: (i - 1) * .24 }), lane: 'chord'
      }));
      for (const [beat, octave, length] of sound.bass) events.push({
        ...tone(start + beat, hz(chord[0] - 12 + octave), length, 'sine', .048, { attack: .045, cutoff: 700 }), lane: 'bass'
      });
      for (const [beat, index, length] of sound.arp) events.push({
        ...tone(start + beat, hz(chord[index % chord.length] + 12), length,
          sound.arpWave || 'triangle', .019, { attack: .006, cutoff: 2200, pan: index % 2 ? -.22 : .22 }), lane: 'arpeggio'
      });
      // Short triangle notes supply audible rhythm above the sub-bass range.
      // These original accompaniment notes share the chord, not a borrowed tune.
      for (let beat = 0; beat < beatsPerBar; beat += 1) events.push({
        ...tone(start + beat, hz(chord[beat % 2 ? 2 : 0]), .32, 'triangle', .028,
          { attack: .008, cutoff: 1800, pan: beat % 2 ? .12 : -.12 }), lane: 'adventure-pulse', energy: true
      });
      for (let beat = .5; beat < beatsPerBar; beat += 1) events.push({
        ...noise(start + beat, .07, 'highpass', 2200, 1400, .012, { attack: .005 }), lane: 'adventure-tick', energy: true
      });
      for (const beat of sound.ticks || []) events.push({
        ...noise(start + beat, .09, 'highpass', 2800, 1700, .009, { attack: .006 }), lane: 'rhythm'
      });
    });
    events.sort((a, b) => a.at - b.at);
    const bars = chords.length, beats = bars * beatsPerBar, loops = 2;
    return { id, name, description, bpm, beatsPerBar, bars, beats, loops,
      duration: Math.round(beats * loops * 60 / bpm), composer: 'Original Wordcraft score', events };
  }
  const music = [
    composition('meadow-window', 'หน้าต่างทุ่งหญ้า', 'เช้าสบายกับโน้ตสามเหลี่ยมและคอร์ดโปร่ง', 72, 4,
      [[0,72,1],[1.5,76,.5],[2.5,79,1],[4,77,1.5],[6,76,.5],[7,72,.7],[8,69,1],[9,72,.7],[10.5,76,1],[12,74,1.4],[14,71,.7],[15,67,.6],[16,76,1.2],[17.5,79,.7],[19,84,.7],[20,81,1.5],[22,77,.8],[23,76,.6],[24,74,1],[25.5,79,.8],[27,71,.6],[28,72,2.6]],
      [[60,64,67],[53,60,65],[57,60,64],[55,59,62],[60,64,69],[53,57,64],[55,62,65],[60,64,67]],
      {lead:'triangle',bass:[[0,0,2.3],[2.5,7,.9]],arp:[[1,1,.45],[3.25,2,.45]],ticks:[1.5,3.5]}),
    composition('moss-teacup', 'ถ้วยชาบนมอส', 'วอลซ์นุ่มสามจังหวะกับเสียงระฆังกลม', 66, 3,
      [[0,77,1.4],[1.5,81,.6],[3,79,.8],[4,77,.8],[5,72,.7],[6,74,1.3],[7.5,77,.7],[9,76,1.8],[11,72,.6],[12,81,1],[13.5,84,.7],[15,82,.9],[16,81,.7],[17,77,.7],[18,79,1.2],[19.5,76,.7],[21,77,2.3]],
      [[53,57,60],[60,64,67],[50,57,62],[58,62,65],[53,60,65],[58,62,69],[60,64,70],[53,57,65]],
      {lead:'sine',attack:.04,bass:[[0,0,1.6]],arp:[[1,1,.7],[2,2,.7]],arpWave:'triangle',ticks:[2.5]}),
    composition('river-postcard', 'โปสการ์ดริมธาร', 'ทำนองกระโดดเล็กน้อยเหนือสายน้ำสี่จังหวะ', 78, 4,
      [[.5,74,.6],[1.5,79,.6],[2.5,81,.8],[4,83,.7],[5,79,.5],[6.5,76,.8],[8.5,72,.7],[9.5,76,.6],[11,79,.7],[12,78,1],[13.5,74,.5],[15,69,.7],[16.5,74,.6],[17.5,81,.6],[18.5,83,.9],[20,84,1],[21.5,83,.5],[23,79,.7],[24,81,.7],[25,78,.7],[26.5,74,.9],[28,79,1.5],[30,74,1.4]],
      [[55,59,62],[52,59,64],[48,55,60],[50,57,62],[55,62,67],[48,55,64],[50,57,66],[55,59,62]],
      {lead:'triangle',bass:[[0,0,1.6],[2,12,1.4]],arp:[[.75,2,.35],[2.75,1,.35],[3.5,2,.28]],ticks:[1,3]}),
    composition('lantern-bench', 'ม้านั่งโคมไฟ', 'โน้ตอุ่นยาวสลับคำตอบสั้นในยามเย็น', 68, 4,
      [[0,74,1.8],[2.5,78,.7],[4,81,1],[5.5,78,.7],[7,76,.6],[8,73,1.7],[10,76,1],[12,74,2],[14.5,69,.8],[16,78,1.8],[18.5,81,.7],[20,83,1.1],[21.5,81,.6],[23,78,.6],[24,76,1.5],[26,73,1],[28,74,2.9]],
      [[50,57,66],[55,62,66],[57,61,64],[50,57,62],[54,61,66],[55,59,62],[57,64,67],[50,57,66]],
      {lead:'sine',attack:.07,pad:'sine',bass:[[0,0,2.8]],arp:[[2,0,.65],[3,2,.55]],ticks:[3.5]}),
    composition('snowy-mittens', 'ถุงมือบนหิมะ', 'ระฆังใสเว้นพื้นที่เงียบและคอร์ดอุ่น', 62, 4,
      [[0,82,1.4],[2,77,1.2],[4.5,79,1.4],[7,74,.7],[8,75,1.4],[10.5,79,1],[12,77,2.4],[16,82,1],[17.5,86,1.5],[20,84,1.7],[22.5,82,.8],[24,81,1.4],[26,77,.9],[28,82,2.8]],
      [[58,62,65],[55,62,67],[51,58,63],[53,60,65],[58,65,69],[51,58,67],[53,60,69],[58,62,65]],
      {lead:'sine',leadVolume:.04,attack:.012,pad:'sine',padCutoff:800,bass:[[0,0,3.2]],arp:[[1.5,1,.9],[3,2,.7]],ticks:[]}),
    composition('mushroom-picnic', 'ปิกนิกใต้เห็ด', 'สามจังหวะขี้เล่นเบา ๆ กับชิปเสียงสั้น', 82, 3,
      [[0,75,.6],[.75,79,.5],[1.5,82,.7],[3,84,.7],[4,82,.5],[5,79,.5],[6,77,.7],[7,80,.5],[8,84,.6],[9,82,1.2],[10.5,77,.7],[12,79,.6],[12.75,82,.5],[13.5,87,.7],[15,84,.8],[16,82,.6],[17,80,.5],[18,77,.7],[19,74,.7],[21,75,1.8]],
      [[51,58,63],[48,55,60],[53,60,65],[58,62,65],[51,55,62],[56,60,63],[58,62,68],[51,58,63]],
      {lead:'square',leadVolume:.021,cutoff:1700,bass:[[0,0,1.1],[2,7,.6]],arp:[[.5,1,.35],[1.5,2,.35]],ticks:[1,2.5]}),
    composition('sandcastle-nap', 'ปราสาททรายยามพัก', 'ดีดโน้ตเว้นจังหวะและเสียงต่ำกลม', 70, 4,
      [[.5,76,.7],[2,73,.7],[3,69,.6],[4.5,78,.7],[6,76,.8],[8,74,1],[9.5,71,.6],[11,69,.7],[12.5,73,1.4],[15,71,.7],[16,76,.8],[17.5,80,.7],[19,81,.7],[20.5,78,1],[22,76,.8],[24,74,.7],[25.5,71,.8],[27,68,.6],[28.5,69,2.3]],
      [[57,61,64],[54,61,66],[50,57,62],[52,59,64],[57,64,68],[50,57,66],[52,59,68],[57,61,64]],
      {lead:'triangle',attack:.008,cutoff:1900,bass:[[0,0,1.9],[2.75,7,.8]],arp:[[1.25,2,.4],[3.25,1,.4]],ticks:[.75,2.25]}),
    composition('willow-hammock', 'เปลใต้ต้นหลิว', 'ทำนองโดเรียนสงบกับคอร์ดหายใจช้า', 64, 4,
      [[0,74,2],[2.5,77,1],[4,76,1.3],[6,72,1.3],[8,71,1.8],[10.5,74,.8],[12,69,2.4],[16,77,1.4],[18,81,1.2],[20,79,1.4],[22,76,1],[24,74,1.2],[25.5,72,.8],[27,71,.7],[28,74,3]],
      [[50,57,65],[48,55,64],[55,59,62],[50,57,62],[53,60,65],[55,62,67],[48,55,64],[50,57,65]],
      {lead:'sine',attack:.09,pad:'sine',bass:[[0,0,3]],arp:[[2.25,1,.8]],ticks:[]}),
    composition('cloud-quilt', 'ผ้าห่มก้อนเมฆ', 'โน้ตยาวโปร่งและคำตอบปลายประโยค', 58, 4,
      [[0,80,2.2],[3,78,.7],[4,76,2],[7,71,.6],[8,73,1.5],[10,76,1.5],[12,78,2.7],[16,83,2],[18.5,80,1],[20,81,1.5],[22,78,1.4],[24,76,1.5],[26,75,1],[28,76,3.1]],
      [[52,59,64],[49,56,61],[45,52,57],[47,54,63],[52,59,68],[45,52,61],[47,54,66],[52,59,64]],
      {lead:'sine',attack:.12,leadVolume:.039,pad:'triangle',padCutoff:650,bass:[[0,0,3.3]],arp:[[1.5,2,1.1],[3.25,1,.55]],ticks:[]}),
    composition('firefly-notebook', 'สมุดแสงหิ่งห้อย', 'หกจังหวะพลิ้วกับไฟดวงเล็กสลับกัน', 108, 6,
      [[0,76,1],[1.5,79,.7],[3,81,1.3],[4.5,76,.9],[6,74,1],[7.5,77,.7],[9,79,1.4],[10.5,74,.8],[12,72,1.3],[14,76,.8],[15,79,1],[18,71,1.4],[20,74,.9],[22,76,1.2],[24,81,1.2],[26,84,.8],[27,83,1.2],[30,79,1.4],[32,76,1],[34,72,1.1],[36,74,1],[37.5,77,.8],[39,71,1.2],[42,69,3.8],[46.5,76,.7]],
      [[57,60,64],[53,60,65],[48,55,64],[55,59,62],[57,64,67],[48,55,60],[55,62,65],[57,60,64]],
      {lead:'triangle',attack:.016,bass:[[0,0,2.2],[3,7,2.2]],arp:[[1,2,.45],[2,1,.45],[4,0,.45],[5,2,.45]],ticks:[2.5,5.5]})
  ];

  function freeze(value) {
    if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
    return value;
  }
  root.WORDCRAFT_SOUND_CATALOG = freeze({ version: 3,
    categories: { combat: 'ต่อสู้แบบเบา ๆ', magic: 'พลังเวท', gather: 'เก็บของและงานฝีมือ', movement: 'เดินทาง', interface: 'เมนูและรางวัล', nature: 'เพื่อนในธรรมชาติ' },
    effects, music, attackCues });
})(typeof window !== 'undefined' ? window : globalThis);
