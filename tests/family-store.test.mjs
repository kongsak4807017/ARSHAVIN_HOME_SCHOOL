import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';
import vm from 'node:vm';

const source=await readFile(new URL('../family/store.js',import.meta.url),'utf8');
const context={crypto:webcrypto,TextEncoder,Uint8Array,Date,JSON,console,setTimeout};
vm.createContext(context);vm.runInContext(source,context);
const make=context.ArshavinFamilyFactory;
const KEY='arshavin.family.v1';
class MemoryStorage{
  map=new Map();fail=false;
  get length(){return this.map.size;}
  key(index){return [...this.map.keys()][index]??null;}
  getItem(key){return this.map.get(key)??null;}
  setItem(key,value){if(this.fail)throw new Error('QuotaExceeded');this.map.set(key,String(value));}
  removeItem(key){if(this.fail)throw new Error('QuotaExceeded');this.map.delete(key);}
}
function setup(){
  const storage=new MemoryStorage();let clock=Date.parse('2026-12-19T15:00:00Z');
  return {storage,store:make({storage,crypto:webcrypto,now:()=>clock}),advance:ms=>{clock+=ms;},clock:()=>clock};
}
const plain=value=>JSON.parse(JSON.stringify(value));
async function family(){
  const env=setup();await env.store.setPin('248623');
  const p=env.store.createProfile({nickname:'นักสำรวจ',avatar:'🦊'});
  return {...env,profile:p};
}
test('new install requires a parent credential; original saves remain untouched',async()=>{
  const {store,storage}=setup();
  storage.setItem('arshavin.wordcraft.save.v1','legacy-save');
  assert.equal(store.parentStatus().configured,false);
  assert.throws(()=>store.createProfile({nickname:'name'}),/PIN/);
  await assert.rejects(store.setPin('123'),/6–12/);
  await store.setPin('248623');
  const p=store.createProfile({nickname:'บ้านน้อย',avatar:'🦉'});
  assert.equal(store.activeProfile().id,p.id);
  assert.equal(store.scopedKey('arshavin.wordcraft.save.v1'),'arshavin.profile.'+p.id+'.arshavin.wordcraft.save.v1');
  assert.equal(storage.getItem('arshavin.wordcraft.save.v1'),'legacy-save');
  assert.deepEqual(plain(store.getPolicy()),{enabled:false,intervalMinutes:10,baseQuestions:3,maxExtraQuestions:12,escalation:'bounded-double',maxGateMinutes:10});
  const raw=JSON.parse(storage.getItem(KEY));
  assert.equal(raw.pin.algorithm,'PBKDF2-SHA256');
  assert.equal(raw.pin.hash.length,64);assert.equal(raw.pin.salt.length,32);
  assert.ok(!storage.getItem(KEY).includes('248623'),'No plaintext PIN in storage');
});
test('PIN failures are serialized and cooldown survives reload; auth expires',async()=>{
  const {store,storage,clock,advance}=await family();
  store.lockParent();
  assert.throws(()=>store.selectProfile(null),/PIN/);
  const attempts=await Promise.all(Array.from({length:5},()=>store.authenticate('000000')));
  assert.ok(attempts.every(r=>!r.ok));
  assert.equal(store.parentStatus().failedAttempts,5);
  const another=make({storage,crypto:webcrypto,now:clock});
  assert.equal((await another.authenticate('248623')).reason,'cooldown');
  advance(30001);
  assert.equal((await another.authenticate('248623')).ok,true);
  advance(300001);
  assert.equal(another.parentStatus().unlocked,false);
  assert.throws(()=>another.exportCSV(),/PIN/);
});
test('separate profiles, correct/incorrect attempts, dedupe and export scope',async()=>{
  const {store,profile}=await family();
  const one={id:'a-1',questionId:'TH-001',prompt:'เลือกคำ ควาย',given:'คาย',correctAnswer:'ควาย',isCorrect:false,skill:'th-clusters',language:'th',source:'wordcraft',sessionId:'s1',durationMs:4200};
  assert.equal(store.recordAttempt(one).saved,true);
  assert.equal(store.recordAttempt(one).duplicate,true);
  store.recordAttempt({...one,id:'a-2',given:'ควาย',isCorrect:true,hints:1,durationMs:5100});
  store.recordAttempt({...one,id:'a-3',sessionId:'s2',given:'ควาย',isCorrect:true,attemptNumber:1,durationMs:3900});
  const s=store.stats(profile.id);
  assert.equal(s.attempts,3);assert.equal(s.correct,2);assert.equal(s.incorrect,1);assert.equal(s.accuracy,66.7);
  assert.equal(s.assisted,1);assert.equal(s.firstTryCorrect,1);assert.equal(s.uniqueQuestions,1);
  assert.equal(store.history({profileId:profile.id,result:'incorrect'}).length,1);
  const next=store.createProfile({nickname:'คนที่สอง',avatar:'🐱'});
  assert.equal(store.stats().attempts,0);
  store.recordAttempt({...one,id:'a-other',isCorrect:true});
  assert.equal(store.stats(profile.id).attempts,3);
  assert.equal(store.stats(next.id).attempts,1);
  assert.equal(store.stats(null).attempts,4);
  const exported=store.exportData(profile.id);
  assert.equal(exported.attempts.length,3);
  assert.equal(exported.profiles.length,1);
  assert.ok(!('pin' in exported));assert.ok(!JSON.stringify(exported).includes('PBKDF2'));
});
test('whole-form response duration retains its scope for honest analysis',async()=>{
  const {store}=await family();
  store.recordAttempt({questionId:'q-form',isCorrect:true,source:'lesson-quiz',durationMs:15000,timingScope:'whole-form'});
  const record=store.history()[0];assert.equal(record.timingScope,'whole-form');assert.equal(record.durationMs,15000);
  assert.ok(store.exportCSV().includes('"timingScope"'));assert.ok(store.exportCSV().includes('"whole-form"'));
});
test('skill names are literal keys, including Object prototype names',async()=>{
  const {store}=await family();
  store.recordAttempt({questionId:'safe-key',isCorrect:true,skill:'constructor'});
  store.recordAttempt({questionId:'safe-key-2',isCorrect:false,skill:'__proto__'});
  assert.equal(store.stats().bySkill.length,2);assert.equal(store.stats().correct,1);
});
test('first-try metrics distinguish help; copied reads cannot mutate storage',async()=>{
  const {store,profile}=await family();
  store.recordAttempt({questionId:'q1',isCorrect:true,hints:2,attemptNumber:1,source:'lesson'});
  store.recordAttempt({questionId:'q2',isCorrect:true,assisted:true,attemptNumber:1,source:'lesson'});
  store.recordAttempt({questionId:'q3',isCorrect:true,hints:0,attemptNumber:1,source:'lesson'});
  assert.equal(store.stats().firstTryCorrect,1);
  const p=store.activeProfile();p.nickname='changed';
  const list=store.profiles();list.length=0;
  const policy=store.getPolicy();policy.enabled=true;
  assert.equal(store.activeProfile().nickname,profile.nickname);
  assert.equal(store.profiles().length,1);assert.equal(store.getPolicy().enabled,false);
});
test('CSV escapes quotes and formula-like text, including leading whitespace',async()=>{
  const {store}=await family();
  store.recordAttempt({questionId:'=HYPERLINK("https://example.invalid")',prompt:' \t=1+1',given:'+cmd',correctAnswer:'@value',isCorrect:false,source:'wordcraft'});
  const csv=store.exportCSV();
  assert.ok(csv.includes('"\''+' \t=1+1"'));
  assert.ok(csv.includes('"\'+cmd"'));
  assert.ok(csv.includes('"\'@value"'));
  assert.ok(csv.includes('HYPERLINK(""https://example.invalid"")'));
  assert.ok(!csv.includes('pinHash'));
});
test('retention drops oldest attempts honestly and keeps newest, per profile',async()=>{
  const {store,profile,storage}=await family();
  store.recordAttempt({id:'seed',questionId:'q',isCorrect:false,source:'lesson'});
  const data=JSON.parse(storage.getItem(KEY)),seed=data.attempts[0];
  data.attempts=Array.from({length:2000},(_,i)=>({...seed,id:'a'+i}));
  storage.setItem(KEY,JSON.stringify(data));
  store.recordAttempt({id:'newest',questionId:'new',isCorrect:true,source:'lesson'});
  assert.equal(store.history({profileId:profile.id}).length,2000);
  assert.equal(store.history({profileId:profile.id})[0].id,'newest');
  assert.equal(store.stats(profile.id).retainedDropped,1);
  assert.equal(store.stats(profile.id).scope,'retained-history');
  assert.equal(store.history({profileId:profile.id}).some(a=>a.id==='a0'),false);
});
test('deletion removes only that profile namespace, records and policy',async()=>{
  const {store,profile,storage}=await family();
  storage.setItem('arshavin.wordcraft.save.v1','legacy');
  storage.setItem('arshavin.profile.'+profile.id+'.arshavin.wordcraft.save.v1','private');
  storage.setItem('arshavin.profile.'+profile.id+'.arshavin.gate.v1','timer');
  store.recordAttempt({questionId:'q',isCorrect:true,source:'world'});
  const second=store.createProfile({nickname:'second'});
  const secondKey=store.scopedKey('arshavin.wordcraft.save.v1');storage.setItem(secondKey,'other');
  store.deleteProfile(profile.id);
  assert.equal(storage.getItem('arshavin.profile.'+profile.id+'.arshavin.wordcraft.save.v1'),null);
  assert.equal(storage.getItem('arshavin.profile.'+profile.id+'.arshavin.gate.v1'),null);
  assert.equal(storage.getItem(secondKey),'other');assert.equal(storage.getItem('arshavin.wordcraft.save.v1'),'legacy');
  assert.equal(store.stats(profile.id).attempts,0);assert.equal(store.activeProfile().id,second.id);
});
test('policy changes require parent auth and clamp limits without enabling by default',async()=>{
  const {store}=await family();
  store.setPolicy({enabled:true,intervalMinutes:9999,baseQuestions:999,maxExtraQuestions:999,maxGateMinutes:999});
  assert.deepEqual(plain(store.getPolicy()),{enabled:true,intervalMinutes:120,baseQuestions:5,maxExtraQuestions:12,escalation:'bounded-double',maxGateMinutes:15});
  store.lockParent();assert.throws(()=>store.setPolicy({enabled:false}),/PIN/);
  assert.equal(store.getPolicy().enabled,true);
});
test('visible usage is batched with a bounded duration, records sessions and events',async()=>{
  const {store}=await family();
  store.recordUsage(30000,{source:'wordcraft',sessionId:'s1'});
  store.recordUsage(30000,{source:'wordcraft',sessionId:'s1'});
  store.recordUsage(300000,{source:'world',sessionId:'s2'});
  assert.equal(store.stats().totalActiveMs,120000);
  assert.equal(store.exportData().sessions.length,2);
  store.recordEvent({id:'event1',type:'gate-opened',source:'wordcraft'});
  assert.equal(store.recordEvent({id:'event1',type:'gate-opened'}).duplicate,true);
  assert.equal(store.events().length,1);
});
test('event metadata is bounded and allowlisted for reproducible parent analysis',async()=>{
  const {store}=await family();
  store.recordEvent({type:'learning-round-ended',meta:{roundId:'round1',reason:'parent-override',completed:2,total:6,errors:2,extra:3,elapsedMs:12500,preview:false,assisted:true,key:'arshavin.ai.test.v1',secret:'not retained'}});
  const meta=store.exportData().events[0].meta;
  assert.equal(meta.reason,'parent-override');assert.equal(meta.completed,2);assert.equal(meta.total,6);assert.equal(meta.extra,3);assert.equal(meta.assisted,true);assert.equal(meta.secret,undefined);
});
test('storage failures are visible and do not claim a durable attempt',async()=>{
  const {store,storage}=await family();storage.fail=true;
  const result=store.recordAttempt({id:'quota-attempt',questionId:'q',isCorrect:true});
  assert.equal(result.saved,false);assert.equal(store.status().persistent,false);
  assert.equal(store.recordAttempt({id:'quota-attempt',questionId:'q',isCorrect:true}).saved,false,'duplicate of an in-memory-only attempt is not durable');
  assert.throws(()=>store.createProfile({nickname:'bad'}),/บันทึก/);
});
test('corrupt family data is never silently overwritten',async()=>{
  const storage=new MemoryStorage();storage.setItem(KEY,'broken-json');
  const store=make({storage,crypto:webcrypto});
  assert.equal(store.status().issue,'unreadable');
  await assert.rejects(store.setPin('123456'),/เขียนทับ/);
  assert.equal(storage.getItem(KEY),'broken-json');
});
test('another tab changing active profile revokes stale form authorization',async()=>{
  const {store,storage,clock}=await family();
  const other=make({storage,crypto:webcrypto,now:clock});await other.authenticate('248623');
  store.createProfile({nickname:'second'});
  assert.equal(other.parentStatus().unlocked,false);
  assert.throws(()=>other.setPolicy({enabled:true}),/PIN/);
});
test('six profile maximum and credential change invalidates another tab authorization',async()=>{
  const {store,storage,clock}=await family();
  for(let i=1;i<6;i++)store.createProfile({nickname:'profile'+i});
  assert.throws(()=>store.createProfile({nickname:'seventh'}),/6/);
  const other=make({storage,crypto:webcrypto,now:clock});await other.authenticate('248623');
  await store.setPin('771199');
  assert.equal(other.parentStatus().unlocked,false);
  assert.equal((await other.authenticate('248623')).ok,false);
  assert.equal((await other.authenticate('771199')).ok,true);
});
