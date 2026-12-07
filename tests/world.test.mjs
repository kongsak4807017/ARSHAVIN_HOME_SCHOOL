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
