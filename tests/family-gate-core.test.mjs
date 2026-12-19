import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const context={};vm.createContext(context);
vm.runInContext(await readFile(new URL('../family/gate-core.js',import.meta.url),'utf8'),context);
const R=context.ArshavinGateRules;
const bank=Array.from({length:12},(_,i)=>({id:'q'+i,subject:i<8?'science':'language',prompt:'Question '+i,choices:['right','wrong','other'],correctIndex:0}));
const plain=value=>JSON.parse(JSON.stringify(value));
const begin=(settings={})=>{const state=R.fresh();assert.equal(R.begin(state,bank,{enabled:true,baseQuestions:3,maxExtraQuestions:12,...settings},'round-test'),true);return state;};
test('disabled clock never forces a round; enabled counts bounded foreground intervals',()=>{
 const s=R.fresh();for(let i=0;i<100;i++)assert.equal(R.tick(s,5000,{enabled:false,intervalMinutes:1}),false);assert.equal(s.usedMs,0);
 for(let i=0;i<11;i++)assert.equal(R.tick(s,5000,{enabled:true,intervalMinutes:1}),false);
 assert.equal(R.tick(s,5000,{enabled:true,intervalMinutes:1}),true);assert.equal(s.usedMs,60000);
 const before=s.usedMs;R.tick(s,-10000,{enabled:true});assert.equal(s.usedMs,before);R.tick(s,1e12,{enabled:true});assert.equal(s.usedMs,before+5000);
});
test('wrong answers add 1 2 4 then stop at 12 extra / 17 total ceiling',()=>{
 const s=begin({baseQuestions:5}),counts=[];for(let i=0;i<8;i++)counts.push(R.submit(s,bank,1).added);
 assert.deepEqual(plain(counts),[1,2,4,5,0,0,0,0]);assert.equal(s.round.queue.length,17);assert.equal(s.round.added,12);assert.equal(s.round.cursor,0);
});
test('zero extra policy allows correction with hints without expanding queue',()=>{
 const s=begin({maxExtraQuestions:0});assert.equal(R.submit(s,bank,1).added,0);assert.equal(s.round.queue.length,3);
 assert.equal(R.current(s,bank).item.hinted,true);assert.equal(R.submit(s,bank,0).isCorrect,true);assert.equal(s.round.cursor,1);
});
test('completed answers remain completed after errors on later questions',()=>{
 const s=begin();assert.equal(R.submit(s,bank,0).isCorrect,true);const first=s.round.queue[0].id;
 assert.equal(R.submit(s,bank,1).isCorrect,false);assert.equal(s.round.cursor,1);assert.equal(s.round.queue[0].id,first);assert.equal(s.round.queue[0].wrong,0);
});
test('invalid answers and a second begin leave active round unchanged',()=>{
 const s=begin(),before=plain(s);for(const invalid of [-1,3,1.4,'0',undefined,null,NaN,Infinity])assert.equal(R.submit(s,bank,invalid),null);
 assert.deepEqual(plain(s),before);assert.equal(R.begin(s,bank,{},'another'),false);assert.deepEqual(plain(s),before);
});
test('normal completion is blocked until every pending question is correct',()=>{
 const s=begin();assert.equal(R.finish(s),null);R.submit(s,bank,1);
 while(R.current(s,bank)){const before=s.round.cursor,r=R.submit(s,bank,0);assert.equal(s.round.cursor,before+1);if(!r.done)assert.equal(R.finish(s),null);}
 const summary=R.finish(s);assert.equal(summary.reason,'completed');assert.equal(summary.completed,4);assert.equal(summary.total,4);
 assert.equal(s.round,null);assert.equal(s.usedMs,0);assert.equal(s.cycle,1);assert.equal(R.finish(s),null);
});
test('reload preserves completed progress and pending mistakes',()=>{
 const s=begin();R.submit(s,bank,0);R.submit(s,bank,1);R.hint(s);const r=R.normalize(plain(s),bank);
 assert.deepEqual(plain(r),plain(s));assert.equal(R.current(r,bank).item.id,'q1');assert.equal(R.current(r,bank).item.wrong,1);assert.equal(R.current(r,bank).item.hinted,true);
});
test('retired question removal on reload cannot skip unanswered surviving question',()=>{
 const s=begin();R.submit(s,bank,0);const reduced=bank.filter(q=>q.id!=='q0'),r=R.normalize(plain(s),reduced);
 assert.equal(r.round.cursor,0,'completed prefix remapped after retired IDs removed');assert.equal(R.current(r,reduced).question.id,'q1');assert.equal(R.finish(r),null);
});
test('malformed added limit cannot produce negative review additions',()=>{
 const s=begin();s.round.added=12;s.round.extraLimit=0;const r=R.normalize(plain(s),bank);
 assert.equal(r.round.added,0,'restored added clamped to allowed extra limit');const result=R.submit(r,bank,1);
 assert.equal(result.added,0);assert.ok(r.round.added>=0);assert.equal(r.round.queue.length,3);
});
test('help threshold offers guidance without discarding completed work',()=>{
 const s=begin({maxGateMinutes:1});R.submit(s,bank,0);for(let i=0;i<11;i++)R.tick(s,5000,{enabled:true});
 assert.equal(s.round.guided,false);R.tick(s,5000,{enabled:true});assert.equal(s.round.guided,true);assert.equal(s.round.cursor,1);assert.equal(R.submit(s,bank,0).assisted,true);
});
test('completed state survives reload until explicit continue',()=>{
 const s=begin();while(R.current(s,bank))R.submit(s,bank,0);const r=R.normalize(plain(s),bank);
 assert.equal(R.current(r,bank),null);assert.equal(r.round.cursor,r.round.queue.length);assert.equal(R.finish(r).completed,3);
});
test('parent and preview exits are explicit; no question bank creates no impossible round',()=>{
 const s=begin();assert.equal(R.finish(s,'parent-override').reason,'parent-override');assert.equal(s.round,null);
 assert.equal(R.begin(s,[],{},'empty'),false);assert.equal(s.round,null);
 R.begin(s,bank,{baseQuestions:2},'preview',true);const summary=R.finish(s,'preview-ended');
 assert.equal(summary.preview,true);assert.equal(summary.completed,0);assert.equal(summary.total,2);
});
