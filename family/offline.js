/* The APK bundles its own files. Browser profiles use the public root cache. */
(() => {
 'use strict';
 if(location.origin==='https://appassets.androidplatform.net'||!('serviceWorker' in navigator))return;
 const register=()=>navigator.serviceWorker.register('../service-worker.js',{scope:'../',updateViaCache:'none'}).catch(()=>{ /* Online learning stays usable if storage/offline caching is unavailable. */ });
 if(document.readyState==='complete')register();else window.addEventListener('load',register,{once:true});
})();
