import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

// Use the browser's real script order. Do not concatenate the add-on arrays in
// this test: a missing integration in content.js must be a failing release.
const root = new URL('../', import.meta.url);
const sandbox = { window: {} };
vm.createContext(sandbox);
for (const path of [
  'wordcraft/content-th-daily.js',
  'wordcraft/content-en-daily.js',
  'wordcraft/content.js',
  'wordcraft/rules.js'
]) {
  vm.runInContext(readFileSync(new URL(path, root), 'utf8'), sandbox, {
    filename: fileURLToPath(new URL(path, root))
  });
}
const plain = value => JSON.parse(JSON.stringify(value));
const C = plain(sandbox.window.WORDCRAFT_CONTENT);
const TH = plain(sandbox.window.WORDCRAFT_DAILY_TH);
const EN = plain(sandbox.window.WORDCRAFT_DAILY_EN);
const R = sandbox.window.WordcraftRules;
const byWord = word => C.words.find(item => item.lang === 'th' && item.word === word);
const clusterSkills = new Set(['th-cluster-r', 'th-cluster-l', 'th-cluster-w']);
const isCluster = word => word.lang === 'th' && clusterSkills.has(word.skill);
const isHoNam = word => word.lang === 'th' && word.skill === 'th-ho-nam';
const isDaily = word => Array.isArray(word.tags) && word.tags.includes('daily');

function uniqueText(items, field) {
  const seen = new Map();
  for (const item of items) {
    const key = item.lang + ':' + item[field].normalize('NFKC').trim().toLowerCase();
    assert.ok(!seen.has(key), `${item.id} duplicates ${seen.get(key)}: ${item[field]}`);
    seen.set(key, item.id);
  }
}

function checkPieces(parts, lang, label, attachSaraAm = false) {
  assert.ok(Array.isArray(parts) && parts.length > 0, `${label}: missing pieces`);
  for (const part of parts) {
    assert.ok(typeof part === 'string' && part.length > 0, `${label}: empty piece`);
    assert.doesNotMatch(part, attachSaraAm ? /^[\p{Mark}\u0e33]/u : /^\p{Mark}/u,
      `${label}: detached combining mark or dependent vowel`);
    if (lang === 'th') {
      const marks = attachSaraAm
        ? /[\u0e31\u0e33-\u0e3a\u0e47-\u0e4e]/gu
        : /[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/gu;
      for (const mark of part.matchAll(marks)) {
        assert.match(part.slice(0, mark.index), /[ก-ฮ]/u,
          `${label}: ${JSON.stringify(part)} has a Thai mark without a base consonant`);
      }
    }
  }
}

test('the release contains 1,000 distinct learning items in the advertised languages', () => {
  assert.equal(C.words.length, 800);
  assert.equal(C.sentences.length, 200);
  assert.equal(C.words.length + C.sentences.length, 1000);
  assert.equal(C.words.filter(w => w.lang === 'th').length, 560);
  assert.equal(C.words.filter(w => w.lang === 'en').length, 240);
  assert.equal(C.sentences.filter(s => s.lang === 'th').length, 140);
  assert.equal(C.sentences.filter(s => s.lang === 'en').length, 60);
  assert.equal(TH.words.length, 440);
  assert.equal(TH.sentences.length, 128);
  assert.equal(EN.words.length, 120);
  assert.equal(EN.sentences.length, 48);
  assert.equal(new Set([...C.words, ...C.sentences].map(item => item.id)).size, 1000);
  uniqueText(C.words, 'word');
  uniqueText(C.sentences, 'text');
});

test('original saved IDs retain their words and new IDs continue the real convention', () => {
  const anchors = {
    'th-001': 'กา', 'th-040': 'เกม', 'th-041': 'กระต่าย', 'th-080': 'ช่วย',
    'th-081': 'ค้างคาว', 'th-120': 'แบ่งปัน',
    'en-001': 'cat', 'en-040': 'six', 'en-041': 'fish', 'en-080': 'help',
    'en-081': 'rabbit', 'en-120': 'explore'
  };
  for (const [id, word] of Object.entries(anchors)) {
    assert.equal(C.words.find(w => w.id === id)?.word, word, id);
  }
  const sentenceAnchors = {
    'sentence-th-01': 'แมวกินปลา',
    'sentence-th-12': 'เราข้ามสะพานไปหาสมบัติ',
    'sentence-en-01': 'The cat is small.',
    'sentence-en-12': 'A crystal glows in the chest.'
  };
  for (const [id, text] of Object.entries(sentenceAnchors)) {
    assert.equal(C.sentences.find(s => s.id === id)?.text, text, id);
  }
  for (const [lang, totalWords, totalSentences] of [['th', 560, 140], ['en', 240, 60]]) {
    const wordIds = new Set(C.words.filter(w => w.lang === lang).map(w => w.id));
    const sentenceIds = new Set(C.sentences.filter(s => s.lang === lang).map(s => s.id));
    for (let n = 1; n <= totalWords; n++) {
      assert.ok(wordIds.has(`${lang}-${String(n).padStart(3, '0')}`), `${lang} word ${n}`);
    }
    for (let n = 1; n <= totalSentences; n++) {
      assert.ok(sentenceIds.has(`sentence-${lang}-${String(n).padStart(2, '0')}`), `${lang} sentence ${n}`);
    }
  }
});

test('every word can be spelled exactly with usable, mark-safe tiles', () => {
  for (const word of C.words) {
    assert.ok(['th', 'en'].includes(word.lang), word.id);
    assert.ok(Number.isInteger(word.level) && word.level >= 1 && word.level <= 3, word.id);
    assert.equal(word.tiles.join(''), word.word, `${word.id}: written tiles`);
    checkPieces(word.tiles, word.lang, word.id);
    for (const field of ['word', 'meaning', 'example', 'emoji', 'say']) {
      assert.ok(typeof word[field] === 'string' && word[field].trim(), `${word.id}: ${field}`);
    }
    if (word.lang === 'en') {
      assert.match(word.word, /^[a-z]+$/, word.id);
      assert.deepEqual(word.tiles, Array.from(word.word), word.id);
    }
  }
});

test('every sentence reconstructs exactly, including English punctuation and Thai marks', () => {
  for (const sentence of C.sentences) {
    assert.ok(['th', 'en'].includes(sentence.lang), sentence.id);
    assert.ok(Number.isInteger(sentence.level) && sentence.level >= 1 && sentence.level <= 3, sentence.id);
    assert.equal(sentence.joiner, sentence.lang === 'en' ? ' ' : '', sentence.id);
    assert.equal(sentence.parts.join(sentence.joiner), sentence.text, sentence.id);
    assert.ok(sentence.parts.length >= 2, `${sentence.id}: needs an ordering task`);
    checkPieces(sentence.parts, sentence.lang, sentence.id);
    if (sentence.lang === 'en') {
      assert.ok(sentence.parts.every(part => !/^\W+$/.test(part)), `${sentence.id}: detached punctuation`);
    }
  }
});

test('new items carry useful meanings, topics, skill labels, and daily practice tags', () => {
  for (const pack of [TH, EN]) {
    for (const item of [...pack.words, ...pack.sentences]) {
      // New Thai writing supports also keep ำ on its base. Legacy saved
      // letter tiles are intentionally preserved by the separate checks.
      checkPieces(item.word ? item.tiles : item.parts, item.lang, item.id, item.lang === 'th');
      assert.ok(typeof item.meaning === 'string' && /[ก-๙]/u.test(item.meaning), `${item.id}: Thai meaning`);
      for (const field of ['category', 'topic', 'skill']) {
        assert.ok(typeof item[field] === 'string' && item[field].length > 0, `${item.id}: ${field}`);
      }
      assert.equal(item.category, item.topic, item.id);
      assert.ok(pack.topicLabels[item.topic], `${item.id}: topic label`);
      assert.ok(pack.skillLabels[item.skill], `${item.id}: skill label`);
      assert.ok(item.tags.includes('daily'), `${item.id}: daily tag`);
      assert.ok(item.tags.includes(item.skill), `${item.id}: skill tag`);
      assert.ok(item.tags.includes(item.topic), `${item.id}: topic tag`);
      const integrated = (item.word ? C.words : C.sentences).find(row => row.id === item.id);
      assert.ok(integrated, `${item.id}: missing from integrated content`);
      assert.equal(integrated.skill, item.skill, `${item.id}: skill changed during integration`);
      assert.equal(integrated.topic, item.topic, `${item.id}: topic changed during integration`);
    }
  }
  for (const word of EN.words) {
    assert.match(word.example, new RegExp(`\\b${word.word}\\b`, 'i'), `${word.id}: example uses the target word`);
    assert.ok(word.word.length <= 9, `${word.id}: everyday spelling length`);
  }
});

// This is a manually reviewed linguistic reference, not a spelling regex.
// ร/ล/ว in a word does not by itself establish an actual spoken cluster.
// The separate false-cluster examples agree with DLTV's ป.4 worksheet:
// https://dltv.ac.th/utils/files/download/220102 (worksheet page 104).
const reviewedClusters = new Set(`
  กราบ กรอบ กรง กรอก กรอง กรีด กริ่ง เกรง กระจก กระจาย กระจุก กระชอน
  กระดาน กระดูก กระโดด กระติก กระตุก กระถาง กระท่อม กระบอก กระบะ กระป๋อง
  กระปุก กระโปรง กระเทียม กระเพาะ กระแส กระตุ้น กระซิบ กระพือ ขรุขระ ขรึม
  ครู ครัว ครอบครัว ครับ ครบ ครั้ง ครึ่ง คราบ คราด ครอบ ครีม ใคร ตรง ตรวจ
  ตรอก ตรา ปรับ ปรุง ประโยค ประหยัด ประมาณ ประชุม พร้อม พริก พรม พรวน พรุ่งนี้ เพราะ
  กลม กลับ กลาง กลางวัน กลางคืน กล้า กลิ่น กลืน กลุ่ม กล้อง กล่องข้าว กล้วยหอม
  กลางทาง เกลือ เกลียว ใกล้ ไกล เกลี้ยง ขลุ่ย ขลาด คลาน คลอง คล่อง คลื่น คลาย
  คล้าย คลุม คลุก แคล่วคล่อง ปล่อย ปลอดภัย ปลาย ปลอม ปลอบ เปลือก เปลี่ยน แปล แปลง ผลัก พลิก
  กวาง กว้าง กว่า กวาด กวัก ไกว แกว่ง ขวา ขวาน ขว้าง ขวาง ขวัญ แขวน ไขว้ ควัน ความ ควาย คว้า คว่ำ ควาน
`.trim().split(/\s+/u));

const reviewedHoNam = new Set(`
  หงาย หรี่ หงอก หงอย เหงา เหงื่อ หงุดหงิด หญิง ใหญ่ หญ้า หนา หนี หนู หนอน
  หนัก หนาว หน้า หนึ่ง หนวด หนาม หน่อย หนุน หนุ่ม หน่วง เหนื่อย หรือ หลงทาง
  หน่วย หน้าจอ หน้าที่ หน้ากาก หน้าฝน หน้าร้อน หน้าหนาว หน้าบ้าน หน้าปก หน้าผาก หน่อไม้
  หมาย หมด หมอ หมอก หมอน หมอบ หม้อ หมัก หมุน หมู่ หมึก หมัด หมุด หมวด
  หมายเลข หมู่บ้าน หมูป่า หมวกกันน็อก หม้อหุงข้าว หมายเหตุ
  หยุด หยิบ หยด หยอก หย่อน หยัก หยาบ เหรียญ เหยียบ เหยียด หรอก หยิบยืม หยุมหยิม หยุดพัก
  หลับ หลาน หลาย หล่อ หลบ หล่น หลุด หลง หลัก หลัง หลุม หลอด หลอก หลีก
  เหล็ก เหลือ เหลือง เหลว ไหล หลีกเลี่ยง หวาน หวี หวัง หวัด หว่าน หวาย แหวน ไหว หวาด ไหว้
`.trim().split(/\s+/u));

test('specialty pools include at least 80 reviewed actual clusters and 80 genuine ห นำ words', () => {
  const clusters = C.words.filter(w => isCluster(w) && reviewedClusters.has(w.word));
  const hoNam = C.words.filter(w => isHoNam(w) && reviewedHoNam.has(w.word));
  assert.ok(clusters.length >= 80, `Only ${clusters.length} reviewed true clusters`);
  assert.ok(hoNam.length >= 80, `Only ${hoNam.length} reviewed ห นำ words`);
  const examples = {
    'th-cluster-r': ['กราบ', 'ครู', 'ใคร', 'ตรอก', 'พรุ่งนี้'],
    'th-cluster-l': ['กลิ่น', 'ใกล้', 'คลื่น', 'ผลัก'],
    'th-cluster-w': ['ขวัญ', 'แกว่ง', 'คว่ำ'],
    'th-ho-nam': ['หงาย', 'หญิง', 'หนู', 'หมอน', 'หยุด', 'หรือ', 'หลับ', 'หวาน']
  };
  for (const [skill, words] of Object.entries(examples)) {
    for (const word of words) assert.equal(byWord(word)?.skill, skill, word);
  }
});

test('reduced vowels, final consonants, and false clusters are not mislabeled as spoken clusters', () => {
  // มังกร is มัง-กอน, so written กร does not make it a spoken ร cluster.
  // กรรไกร is deliberately absent here: its second syllable ไกร has /kr/.
  assert.ok(byWord('มังกร'), 'The legacy dragon word must remain in the corpus');
  for (const text of ['ขวด', 'ควร', 'กวน', 'กวด', 'ควบ', 'กรณี', 'มังกร', 'หนทาง', 'หวง']) {
    for (const word of C.words.filter(w => w.lang === 'th' && w.word === text)) {
      assert.equal(isCluster(word), false, `${text}: not an actual spoken cluster`);
      assert.equal(R.matchesFocus(word, 'th-clusters'), false, `${text}: cluster focus`);
      if (text === 'หนทาง' || text === 'หวง') {
        assert.equal(isHoNam(word), false, `${text}: ห is the pronounced initial`);
        assert.equal(R.matchesFocus(word, 'th-ho-nam'), false, `${text}: ห นำ focus`);
      }
    }
  }
  for (const text of ['จริง', 'สร้าง', 'ทราบ', 'ทรง', 'เศรษฐี', 'อินทรี']) {
    const word = byWord(text);
    assert.equal(word?.skill, 'th-false-cluster', text);
    assert.equal(R.matchesFocus(word, 'th-clusters'), false, text);
  }
});

test('legacy beginner words and compound syllables join the correct specialty pool', () => {
  const examples = [
    ['th-011', 'ปลา', 'th-cluster-l', 'th-clusters'],
    ['th-010', 'หมา', 'th-ho-nam', 'th-ho-nam'],
    ['th-104', 'กรรไกร', 'th-cluster-r', 'th-clusters']
  ];
  for (const [id, text, skill, focus] of examples) {
    const word = C.words.find(w => w.id === id);
    assert.equal(word?.word, text, `${id}: original word`);
    assert.equal(word.skill, skill, `${text}: spoken feature`);
    assert.equal(R.matchesFocus(word, focus), true, `${text}: selectable in its focus`);
  }
  // กรร is not the reason กรรไกร qualifies: ไกร supplies the pronounced
  // กร onset. Classifying only the first letters would lose this real target.
  const fixtureIds = new Set(['th-001', 'th-010', 'th-011', 'th-104']);
  const content = { ...C, words: C.words.filter(w => fixtureIds.has(w.id)) };
  for (const [focus, expected] of [['th-clusters', 'th-011'], ['th-ho-nam', 'th-010']]) {
    const state = R.fresh();
    Object.assign(state.settings, { focus, language: 'en', difficulty: 'auto' });
    assert.equal(R.level(state, 'th', content), 1);
    assert.equal(R.pickWord(state, content, () => 0.99, 'en')?.id, expected,
      `${focus}: original level-1 word must remain available to beginners`);
  }
});

test('focus settings survive a save reload and invalid settings fall back to all', () => {
  assert.equal(R.fresh().settings.focus, 'all');
  for (const focus of ['all', 'daily', 'th-clusters', 'th-ho-nam']) {
    const state = R.fresh();
    state.settings.focus = focus;
    assert.equal(R.normalize(plain(state), C).settings.focus, focus);
  }
  const invalid = R.fresh();
  invalid.settings.focus = 'unknown-group';
  assert.equal(R.normalize(plain(invalid), C).settings.focus, 'all');
  delete invalid.settings.focus;
  assert.equal(R.normalize(plain(invalid), C).settings.focus, 'all');
});

test('Thai focus overrides language choices, including an explicitly requested English round', () => {
  for (const [focus, accepts] of [['th-clusters', isCluster], ['th-ho-nam', isHoNam]]) {
    for (const language of ['th', 'en', 'mixed']) {
      for (const difficulty of ['auto', '1', '2', '3']) {
        for (const fraction of [0, 0.24, 0.53, 0.999]) {
          const state = R.fresh();
          Object.assign(state.settings, { focus, language, difficulty });
          const word = R.pickWord(state, C, () => fraction, 'en');
          assert.ok(word && accepts(word), `${focus}/${language}/${difficulty}: ${word?.word}`);
        }
      }
    }
  }
});

test('a new reader starts inside the chosen specialty even when its easiest word is level 2', () => {
  for (const [focus, accepts] of [['th-clusters', isCluster], ['th-ho-nam', isHoNam]]) {
    // Use real new level-2 entries, so the fixture still exercises this edge
    // case after the legacy level-1 words ปลา and หมา gain specialty metadata.
    const focused = C.words.filter(w => accepts(w) && w.level === 2 && Number(w.id.slice(3)) > 120).slice(0, 3);
    assert.equal(focused.length, 3, focus);
    const outside = [
      C.words.find(w => w.lang === 'th' && w.level === 1 && !accepts(w)),
      C.words.find(w => w.lang === 'en' && w.level === 1)
    ];
    const content = { ...C, words: [...outside, ...focused] };
    const state = R.fresh();
    Object.assign(state.settings, { focus, language: 'en', difficulty: 'auto' });
    assert.equal(R.level(state, 'th', content), 1);
    // A due beginner word in another group must not steal the focused round.
    state.round = 20;
    state.words[outside[0].id] = { attempts: 2, correct: 2, independent: 0, dueAt: 0, lastRound: 1 };
    // Exercise the repeat fallback as well as the unseen-word path.
    for (const recent of [[], focused.map(w => w.id)]) {
      state.recent = recent;
      for (const fraction of [0, 0.4, 0.99]) {
        const word = R.pickWord(state, content, () => fraction);
        assert.ok(word && accepts(word), `${focus}: fallback escaped to ${word?.word}`);
        assert.equal(word.level, 2, focus);
      }
    }
  }
});

test('daily practice respects the language and all practice retains legacy adventure words', () => {
  for (const lang of ['th', 'en']) {
    const state = R.fresh();
    Object.assign(state.settings, { focus: 'daily', language: lang, difficulty: '3' });
    for (const fraction of [0, 0.1, 0.3, 0.5, 0.75, 0.999]) {
      const word = R.pickWord(state, C, () => fraction);
      assert.equal(word?.lang, lang);
      assert.ok(isDaily(word), `${word?.word}: not daily vocabulary`);
    }
  }
  // A small real-data pool makes both outcomes observable without a random
  // distribution test or dependence on the order of the full content file.
  const legacy = C.words.find(w => w.id === 'en-083'); // dragon
  const everyday = C.words.find(w => w.id === 'en-121'); // home
  assert.equal(legacy.word, 'dragon');
  const content = { ...C, words: [legacy, everyday] };
  const state = R.fresh();
  Object.assign(state.settings, { focus: 'all', language: 'en', difficulty: '3' });
  assert.equal(R.pickWord(state, content, () => 0).id, legacy.id);
  assert.equal(R.pickWord(state, content, () => 0.99).id, everyday.id);
});

test('old and expanded vocabulary progress both survive normalization', () => {
  const state = R.fresh();
  const ids = ['th-001', 'th-120', 'th-560', 'en-001', 'en-120', 'en-240'];
  for (const id of ids) {
    state.words[id] = {
      attempts: 3, correct: 3, independent: 2, fullIndependent: 2,
      recallIndependent: 2, assisted: 1, dueAt: 12, lastRound: 2
    };
  }
  state.words['removed-id'] = { attempts: 1, correct: 1 };
  state.recent = ids;
  const restored = R.normalize(plain(state), C);
  assert.deepEqual(Object.keys(restored.words).sort(), [...ids].sort());
  for (const id of ids) {
    assert.equal(restored.words[id].fullIndependent, 2, id);
    assert.equal(restored.words[id].dueAt, 12, id);
  }
  assert.deepEqual(plain(restored.recent), ids);
});
