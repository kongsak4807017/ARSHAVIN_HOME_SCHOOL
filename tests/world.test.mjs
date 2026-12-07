import assert from "node:assert/strict";
import {readFile,access} from "node:fs/promises";
import {test} from "node:test";
import {fresh,transition,evaluate,solve,shuffled} from "../world/rules.mjs";
const quests=JSON.parse(await readFile(new URL("../world/quests.json",import.meta.url),"utf8")).quests;
const index=await readFile(new URL("../index.html",import.meta.url),"utf8");
const source=[...index.matchAll(/<h3>((?:HB|AI|ENV|MAKER|CIT)-\d+)\s+[^<]*<\/h3><a[^>]*href="([^"]+)"/g)].map(m=>[m[1],"../"+m[2]]);
test("52 unique missions cover every original lesson and link to existing pages",async()=>{
 assert.equal(quests.length,52);assert.equal(new Set(quests.map(q=>q.id)).size,52);
 assert.deepEqual(Object.fromEntries(quests.map(q=>[q.id,q.source])),Object.fromEntries(source));
 for(const q of quests){assert.ok(q.title&&q.mission&&q.idea);await access(new URL(q.source,new URL("../world/index.html",import.meta.url)))}
});
for(const q of quests)test(q.id+" deterministic rule, failure, retry, solution",()=>{
 const initial=fresh(q);assert.equal(evaluate(q,initial).done,false);
 assert.equal(transition(q,initial,{type:"choose",index:-1}),initial);
 const solved=solve(q);assert.equal(evaluate(q,solved).done,true);
 assert.deepEqual(transition(q,solved,{type:"reset"}),initial);
 if(q.mode==="order"){assert.equal(evaluate(q,transition(q,initial,{type:"choose",index:q.steps.length-1})).done,false);assert.notDeepEqual(shuffled(q.steps.length,q.id),q.steps.map((_,i)=>i))}
 if(q.mode==="plan"){assert.ok(evaluate(q,solved).remaining>=0);assert.ok(q.actions.every(a=>a.delta.length===q.target.length))}
 if(q.mode==="sort")assert.ok(q.items.every(i=>Number.isInteger(i.bin)&&i.bin>=0&&i.bin<q.bins.length));
});


import {MODES,readingChoices,readingCorrect,readingOrder,markReading,normalizeReading,readingStats} from "../world/reading-rules.mjs";
const entries=JSON.parse(await readFile(new URL("../world/reading.json",import.meta.url),"utf8")).entries;
test("Reading curriculum covers exactly the 52 original station IDs",()=>{
 assert.deepEqual(entries.map(e=>e.id),quests.map(q=>q.id));
 assert.equal(entries.length*MODES.length,156);
 assert.deepEqual(normalizeReading({"HB-01":3,"AI-01":7,"ENV-01":8,"NO":7},entries.map(e=>e.id)),{"HB-01":3,"AI-01":7});
});
for(const entry of entries)test(entry.id+" reading: spelling, reconstruction, phrase pause, reward",()=>{
 assert.equal(entry.chunks.join(""),entry.word);assert.ok(entry.chunks.length>=2);
 assert.equal(new Set([entry.word,...entry.wrong]).size,3);
 assert.ok(entry.spellingTip&&entry.funny&&entry.brief&&entry.meaning);
 assert.ok(entry.clauses.every(x=>x.trim().length>2));
 let progress={};
 for(const m of MODES){
   let choices=readingChoices(entry,m);let order=readingOrder(entry,m);
   assert.equal(new Set(order).size,choices.length);
   assert.equal(readingCorrect(entry,m,null),false);
   let answer=m==="blocks"?entry.chunks.map((_,i)=>i):0;
   assert.equal(readingCorrect(entry,m,answer),true);
   assert.equal(readingCorrect(entry,m,m==="blocks"?[0]:1),false);
   if(m==="pause"){assert.equal(new Set(choices).size,3);assert.equal(choices[0],entry.clauses.join(" │ "));for(const c of choices)assert.equal(c.replace(" │ ",""),entry.clauses.join(""))}
   let result=markReading(progress,entry.id,m);progress=result.progress;
   assert.equal(result.changed,true);assert.equal(result.earned,m==="pause");
   let repeat=markReading(progress,entry.id,m);assert.equal(repeat.earned,false);assert.equal(repeat.changed,false);
 }
 assert.deepEqual(readingStats(progress),{tasks:3,words:1});
});
