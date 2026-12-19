const CACHE="arshavin-world-v5-family";
const FILES=["index.html","world.css","game.mjs","biome-renderer.mjs","rules.mjs","quests.json","reading.json","reading.mjs","reading-rules.mjs","manifest.webmanifest","icon.svg","../assets/fonts/NotoSansThai.ttf","../family/store.js","../family/native.js","../family/learner-storage.js","../family/journal.js","../family/gate-core.js","../family/gate.js","../family/gate.css","../wordcraft/combat-content.js"].map(p=>new URL(p,self.registration.scope).href);
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("arshavin-world-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 if(e.request.method!=="GET")return;
 const url=new URL(e.request.url);
 const normalized=url.href===self.registration.scope?new URL("index.html",self.registration.scope).href:url.href;
 if(!FILES.includes(normalized))return;
 e.respondWith(fetch(e.request).then(async r=>{if(r.ok){let c=await caches.open(CACHE);await c.put(normalized,r.clone())}return r}).catch(async()=>{const c=await caches.open(CACHE);return await c.match(normalized)||Response.error()}));
});
