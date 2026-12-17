import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const source=readFileSync(new URL('wordcraft/combat-content.js',root),'utf8');
const sandbox={window:{}};
vm.createContext(sandbox);
vm.runInContext(source,sandbox,{filename:'wordcraft/combat-content.js'});
const C=sandbox.window.WordcraftCombatContent;
const plain=value=>JSON.parse(JSON.stringify(value));
const quests=JSON.parse(readFileSync(new URL('world/quests.json',root),'utf8')).quests;
const originalContent=readFileSync(new URL('wordcraft/content.js',root),'utf8');
const legacyBlock=originalContent.match(/const monsters\s*=\s*\[([\s\S]*?)\n\s*\];/)?.[1];
assert.ok(legacyBlock,'Original creature definitions must remain available for collision checks');
const legacyIds=new Set([...legacyBlock.matchAll(/\bid:\s*'([^']+)'/g)].map(match=>match[1]));
const legacyNames=new Set([...legacyBlock.matchAll(/\bname:\s*'([^']+)'/g)].map(match=>match[1]));
const subjectIds=new Set(C.subjects.map(subject=>subject.id));
const answer=id=>{const q=C.questionById[id];assert.ok(q,id);return q.choices[q.correctIndex];};

test('35 distinct new species have the promised 20/10/5 tier distribution',()=>{
  assert.equal(C.monsters.length,35);
  assert.deepEqual(Object.fromEntries([2,3,4].map(tier=>[tier,C.monsters.filter(m=>m.tier===tier).length])),{2:20,3:10,4:5});
  assert.equal(new Set(C.monsters.map(m=>m.id)).size,35);
  assert.equal(new Set(C.monsters.map(m=>m.name.normalize('NFC'))).size,35);
  assert.equal(legacyIds.size,28,'The collision fixture includes the original 24 creatures and 4 guardians');
  for(const monster of C.monsters){
    assert.match(monster.id,/^roam-[ueb]-[a-z0-9-]+$/);
    assert.ok(!legacyIds.has(monster.id),monster.id+' replaces a saved species ID');
    assert.ok(!legacyNames.has(monster.name),monster.id+' repeats an original display name');
    assert.equal(monster.level,monster.tier);
    assert.equal(monster.rarity,C.tiers[monster.tier].id);
    assert.equal(monster.badge,C.tiers[monster.tier].badge);
    assert.equal(C.monsterById[monster.id],monster);
    assert.equal(monster.boss,monster.tier===4);
    assert.equal(monster.guardian,false,'A roaming victory must not clear an original world guardian');
    assert.equal(monster.encounter,'random');
    assert.equal(monster.questionTier,monster.tier>=3?monster.tier:null);
  }
});

test('creatures use supported shapes, readable labels, and explicit visual variations',()=>{
  const shapes=new Set(['slime','bat','mushroom','beetle','golem','dragon']);
  const accessories=new Set(['leaf-crown','flower','lantern','crystal-horns','crystal-cluster','scarf','snow-cap','satchel','goggles','wings','shell','antenna','cape','crown','halo','horns','book','gears','antlers','comet-tail']);
  const patterns=new Set(['spots','stripe','runes','checker','star','leaf']);
  for(const monster of C.monsters){
    assert.ok(shapes.has(monster.shape),monster.id);
    assert.match(monster.name,/[ก-๙]/u,monster.id);
    assert.ok(monster.name.length<=32,monster.id+' has an overlong label');
    assert.ok(monster.emoji&&monster.variation.length>=8,monster.id);
    assert.ok(subjectIds.has(monster.subject),monster.id);
    assert.ok(patterns.has(monster.pattern),monster.id);
    assert.ok(monster.accessories.length>=1&&monster.accessories.length<=3,monster.id);
    assert.equal(monster.accessory,monster.accessories[0]);
    for(const item of monster.accessories)assert.ok(accessories.has(item),monster.id+': '+item);
    for(const color of [monster.color,monster.accent,monster.badgeColor])assert.ok(Number.isInteger(color)&&color>=0&&color<=0xffffff,monster.id);
    assert.ok(Number.isInteger(monster.hp)&&monster.hp>=2&&monster.hp<=6,monster.id);
    assert.ok(Number.isInteger(monster.reward)&&monster.reward>0,monster.id);
    assert.ok(monster.scale>=1&&monster.scale<=1.8,monster.id);
    assert.ok(monster.biomes.includes(monster.biome),monster.id);
    assert.ok(monster.biomes.every(b=>Number.isInteger(b)&&b>=0&&b<=3),monster.id);
    assert.equal(new Set(monster.biomes).size,monster.biomes.length,monster.id);
  }
  assert.equal(new Set(C.monsters.map(m=>m.shape)).size,6);
  assert.equal(new Set(C.monstersByTier[4].map(m=>m.subject)).size,5,'The five roaming bosses represent all five subjects');
  assert.ok(Math.max(...C.monstersByTier[2].map(m=>m.reward))<Math.min(...C.monstersByTier[3].map(m=>m.reward)));
  assert.ok(Math.max(...C.monstersByTier[3].map(m=>m.reward))<Math.min(...C.monstersByTier[4].map(m=>m.reward)));
});

test('all 52 actual lessons have one concept and one application question',()=>{
  assert.equal(quests.length,52);
  assert.equal(C.lessons.length,52);
  assert.equal(C.questions.length,104);
  assert.equal(C.byTier[3].length,52);
  assert.equal(C.byTier[4].length,52);
  assert.equal(new Set(C.questions.map(q=>q.id)).size,104);
  assert.equal(new Set(C.questions.map(q=>q.prompt.normalize('NFC'))).size,104);
  assert.deepEqual([...new Set(C.questions.map(q=>q.lessonId))].sort(),quests.map(q=>q.id).sort());
  assert.deepEqual(Object.fromEntries(C.subjects.map(s=>[s.code,C.lessons.filter(l=>l.subject===s.id).length])),{HB:12,AI:10,ENV:10,MAKER:10,CIT:10});
  for(const lesson of quests){
    for(const tier of [3,4]){
      const matching=C.questions.filter(q=>q.lessonId===lesson.id&&q.tier===tier);
      assert.equal(matching.length,1,lesson.id+' tier '+tier);
      const question=matching[0];
      assert.equal(question.id,'combat-'+lesson.id+'-t'+tier);
      assert.equal(question.level,tier);
      assert.equal(question.difficulty,tier===3?'concept':'application');
      assert.equal(question.sourceUrl,lesson.source);
      assert.equal(C.questionById[question.id],question);
      assert.equal(C.lessonById[lesson.id].idea,lesson.idea);
    }
  }
});

test('every source points to the matching real subject page rather than a placeholder',()=>{
  for(const lesson of C.lessons){
    assert.match(lesson.sourceUrl,/^\.\.\/subjects\/[a-z-]+\/[a-z0-9-]+\.html$/);
    assert.ok(subjectIds.has(lesson.subject),lesson.id);
    assert.ok(lesson.sourceUrl.includes('/'+lesson.subject+'/'),lesson.id);
    const location=new URL(lesson.sourceUrl,new URL('wordcraft/',root));
    const html=readFileSync(location,'utf8');
    assert.match(html,new RegExp('data-current-lesson=["\\\']'+lesson.id+'["\\\']'),fileURLToPath(location));
    assert.ok(lesson.title.length>5,lesson.id);
    assert.ok(lesson.biomes.includes(lesson.biome),lesson.id);
  }
  for(const question of C.questions){
    const lesson=C.lessonById[question.lessonId];
    assert.equal(question.lessonTitle,lesson.title);
    assert.equal(question.subject,lesson.subject);
    assert.equal(question.biome,lesson.biome);
    assert.deepEqual(plain(question.biomes),plain(lesson.biomes));
  }
});

test('all questions remain readable and answerable through text when speech is unavailable',()=>{
  const positions=[0,0,0];
  for(const question of C.questions){
    assert.equal(question.lang,'th');
    assert.ok(question.prompt.length>=10&&question.prompt.length<=90,question.id);
    assert.equal(question.choices.length,3,question.id);
    assert.equal(new Set(question.choices.map(c=>c.normalize('NFC').trim())).size,3,question.id);
    assert.ok(Number.isInteger(question.correctIndex)&&question.correctIndex>=0&&question.correctIndex<3,question.id);
    positions[question.correctIndex]++;
    for(const choice of question.choices)assert.ok(choice.trim().length>0&&choice.length<=36,question.id+': '+choice);
    assert.ok(question.hint.length>=12&&question.hint.length<=150,question.id+' hint');
    assert.ok(question.explanation.length>=15&&question.explanation.length<=180,question.id+' explanation');
    assert.ok(question.readingChunks.length>=2&&question.readingChunks.length<=5,question.id);
    assert.equal(question.readingChunks.join(''),question.prompt,question.id);
    for(const chunk of question.readingChunks){
      assert.ok(chunk.trim().length>0&&chunk.length<=45,question.id+': '+chunk);
      assert.doesNotMatch(chunk.trimStart(),/^[\p{Mark}\u0e33]/u,question.id+' detached Thai mark');
    }
    for(const text of [question.prompt,question.hint,question.explanation,...question.choices]){
      assert.match(text,/[ก-๙]/u,question.id);
      assert.doesNotMatch(text,/<\/?[a-z][^>]*>|\bTODO\b|placeholder/iu,question.id);
    }
  }
  assert.deepEqual(positions,[35,35,34],'Correct positions are balanced, never always option one');
});

test('medical, model, and reasoning anchor answers retain the lesson meaning after choice rotation',()=>{
  const expected={
    'combat-HB-01-t4':'10 ชั่วโมง',
    'combat-HB-05-t4':'ปอด',
    'combat-HB-06-t3':'ลำไส้เล็ก',
    'combat-HB-07-t3':'เลือด',
    'combat-HB-07-t4':'ท่อไต',
    'combat-HB-09-t4':'ตรวจข้อมูลทางการ',
    'combat-HB-10-t4':'จังหวะเติบโตต่างกันได้',
    'combat-HB-11-t4':'เคารพคำปฏิเสธ',
    'combat-AI-05-t3':'ไม่เสมอ ต้องตรวจหลักฐาน',
    'combat-AI-07-t4':'หยุดและแจ้งคนตรวจ',
    'combat-AI-09-t4':'พบเป้าหมายทั้งที่ไม่ใช่',
    'combat-ENV-02-t4':'รดต้นไม้ที่เหมาะสม',
    'combat-ENV-05-t4':'ไฟ A',
    'combat-ENV-06-t3':'สภาพอากาศระยะสั้น',
    'combat-ENV-07-t3':'ย่อยซากและคืนสารอาหาร',
    'combat-ENV-09-t4':'ส่องลงทางเดินพอเหมาะ',
    'combat-MAKER-01-t4':'ใช้แรงน้อยลง',
    'combat-MAKER-02-t3':'เปลี่ยนทิศแรง',
    'combat-MAKER-02-t4':'4 หน่วย',
    'combat-MAKER-03-t4':'18 ช่อง',
    'combat-MAKER-07-t3':'ไม่ใช่ทุกชนิด',
    'combat-MAKER-08-t4':'ต่อทางผ่านหลอดให้ครบ',
    'combat-MAKER-09-t3':'ชะลอการถ่ายโอนความร้อน',
    'combat-CIT-02-t4':'ปรับให้ทุกคนเข้าร่วมได้',
    'combat-CIT-07-t4':'ปรับแผนให้ไม่เกิน 8 เหรียญ',
    'combat-CIT-08-t4':'บ่ายมากสุดในผู้ตอบกลุ่มนี้',
    'combat-CIT-09-t4':'หยุดเรียนและทำตามผู้ใหญ่'
  };
  for(const [id,text] of Object.entries(expected))assert.equal(answer(id),text,id);
  assert.match(C.questionById['combat-MAKER-01-t4'].prompt,/อุดมคติ/);
  assert.match(C.questionById['combat-MAKER-02-t4'].prompt,/อุดมคติ/);
  assert.match(C.questionById['combat-MAKER-03-t4'].prompt,/ไม่ลื่น/);
  assert.match(C.questionById['combat-HB-01-t4'].explanation,/ตื่นกลางคืน/);
});

test('seeded randomness is repeatable and stays within the sampling interval',()=>{
  const a=C.makeRng('arshavin'),b=C.makeRng('arshavin'),other=C.makeRng('another-world');
  const sequence=Array.from({length:64},()=>a());
  assert.deepEqual(sequence,Array.from({length:64},()=>b()));
  assert.notDeepEqual(sequence,Array.from({length:64},()=>other()));
  assert.ok(sequence.every(n=>n>=0&&n<1));
  for(const seed of [0,1,-1,123456,4294967295]){
    const left=C.makeRng(seed),right=C.makeRng(seed);
    assert.deepEqual(Array.from({length:8},()=>left()),Array.from({length:8},()=>right()));
  }
});

test('rarity rolls honor weight boundaries and permit host-supplied odds',()=>{
  assert.deepEqual([0,.6499,.65,.8999,.90,.9799,.98,.9999].map(n=>C.rollTier(()=>n)),[1,1,2,2,3,3,4,4]);
  assert.equal(C.rollTier(()=>.5,{4:1}),4);
  assert.equal(C.rollTier(()=>.5,{2:7,3:0}),2);
  assert.equal(C.rollTier(()=>.5,{}),1);
  assert.equal(C.rollTier(()=>1),4,'Clamp a host RNG at its upper boundary');
  assert.equal(C.rollTier(()=>-1),1,'Clamp a host RNG at its lower boundary');
  assert.throws(()=>C.rollTier(()=>NaN),/finite number/);
});

test('each biome can encounter all new tiers and absent biome preferences fall back safely',()=>{
  for(const biome of [0,1,2,3])for(const tier of [2,3,4]){
    const pool=C.spawnPool({tier,biome});
    assert.ok(pool.length>0,'Empty tier '+tier+' biome '+biome);
    assert.ok(pool.every(m=>m.tier===tier&&m.biomes.includes(biome)));
    const picked=C.pickMonster({tier,biome},C.makeRng(tier*10+biome));
    assert.ok(pool.some(m=>m.id===picked.id));
  }
  for(const tier of [2,3,4]){
    assert.equal(C.spawnPool({tier,biome:99}).length,C.monstersByTier[tier].length);
    const all=C.monstersByTier[tier].map(m=>m.id);
    assert.ok(C.pickMonster({tier,excludeIds:all},C.makeRng(2)),'Exhausted recency list must not block a new encounter');
    const picked=C.pickMonster({tier,excludeIds:[all[0]]},()=>0);
    assert.notEqual(picked.id,all[0]);
  }
  assert.equal(C.pickMonster({tier:1},()=>0),null,'Original common creatures are owned by the host game');
  assert.equal(C.pickMonster({tier:99},()=>0),null);
});

test('question selection keeps the requested tier and subject while avoiding recent repeats',()=>{
  for(const tier of [3,4])for(const subject of C.subjects){
    const pool=C.questionPool({tier,subject:subject.id,biome:99});
    assert.ok(pool.length>=10);
    assert.ok(pool.every(q=>q.tier===tier&&q.subject===subject.id));
    const recent=pool[0].id;
    assert.notEqual(C.pickQuestion({tier,subject:subject.id,excludeIds:[recent]},()=>0).id,recent);
    assert.ok(C.pickQuestion({tier,subject:subject.id,excludeIds:pool.map(q=>q.id)},()=>0));
  }
  for(const lesson of quests)for(const tier of [3,4]){
    assert.equal(C.pickQuestion({tier,lessonId:lesson.id},()=>.99).id,'combat-'+lesson.id+'-t'+tier);
  }
  assert.equal(C.pickQuestion({tier:2},()=>0),null);
  assert.equal(C.pickQuestion({tier:3,subject:'missing-subject'},()=>0),null);
  assert.equal(C.pickQuestion({tier:4,lessonId:'missing-lesson'},()=>0),null);
});

test('selection helpers never mutate the data or caller options',()=>{
  const before=JSON.stringify([C.monsters,C.questions,C.lessons]);
  const monsterOptions={tier:3,biome:1,excludeIds:['roam-e-orbit-bat']};
  const questionOptions={tier:4,subject:'human-body',excludeIds:['combat-HB-01-t4']};
  const optionSnapshot=JSON.stringify([monsterOptions,questionOptions]);
  const rng=C.makeRng(5);
  for(let i=0;i<40;i++){C.pickMonster(monsterOptions,rng);C.pickQuestion(questionOptions,rng);}
  const pool=C.spawnPool({tier:2});pool.pop();
  const questionPool=C.questionPool({tier:3});questionPool.pop();
  assert.equal(C.spawnPool({tier:2}).length,20);
  assert.equal(C.questionPool({tier:3}).length,52);
  assert.equal(JSON.stringify([C.monsters,C.questions,C.lessons]),before);
  assert.equal(JSON.stringify([monsterOptions,questionOptions]),optionSnapshot);
});
