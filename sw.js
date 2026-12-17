/* Home School launcher worker: never intercept Wordcraft or WORLD assets.
   Each game retains its own offline worker and cache lifecycle. */
'use strict';
const CACHE='arshavin-home-launcher-v1';
const SHELL=['./index.html','./manifest.webmanifest','./assets/css/site.css','./assets/css/biome-home.css','./wordcraft/icon192.png','./wordcraft/icon512.png'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(path=>new URL(path,self.registration.scope).href))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('arshavin-home-launcher-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  const root=new URL('./',self.registration.scope);
  const home=new URL('index.html',root);
  if(url.pathname!==root.pathname&&url.pathname!==home.pathname)return;
  if(event.request.mode!=='navigate')return;
  event.respondWith(fetch(event.request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(home.href,copy)).catch(()=>{});}return response;}).catch(()=>caches.match(home.href)));
});
