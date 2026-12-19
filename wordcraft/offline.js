(function(root){
 'use strict';
 const RELEASE='family-android-v1';
 let status={state:'preparing',release:RELEASE,build:''},started=false;
 const messages={preparing:'กำลังเตรียมคำและเสียงสำหรับเล่นออฟไลน์…',ready:'พร้อมเล่นออฟไลน์ · คำ บทเรียน และเสียงพร้อมแล้ว',unavailable:'เล่นออนไลน์ได้ · เชื่อมต่ออินเทอร์เน็ตเพื่อเตรียมเสียงออฟไลน์'};
 function snapshot(){return {...status};}
 function label(){return messages[status.state];}
 function start(onChange=()=>{}){
  if(started)return;
  started=true;
  const publish=(state,details={})=>{status={...status,...details,state};onChange(snapshot(),label());};
  publish('preparing');
  if(root.location?.origin==='https://appassets.androidplatform.net'){publish('ready',{build:'android-bundled'});return;}
  if(!('serviceWorker'in navigator)||!root.MessageChannel){publish('unavailable');return;}
  let registration,request=0;
  function refresh(){
   const worker=navigator.serviceWorker.controller;
   if(!worker)return;
   const serial=++request,channel=new MessageChannel();
   const timeout=setTimeout(()=>{channel.port1.close();if(serial===request&&status.state!=='ready')publish('preparing');},4000);
   channel.port1.onmessage=event=>{
    clearTimeout(timeout);channel.port1.close();
    if(serial!==request)return;
    const data=event.data;
    if(data?.release===RELEASE&&data.ready===true)publish('ready',{build:data.build});
    else if(status.state!=='ready')publish('preparing');
   };
   try{worker.postMessage({type:'WORDCRAFT_GET_STATUS',release:RELEASE},[channel.port2]);}
   catch(error){clearTimeout(timeout);channel.port1.close();if(status.state!=='ready')publish('unavailable');}
  }
  function adopt(){
   const waiting=registration?.waiting;
   // Only a complete, installed worker may adopt this already-loaded release.
   // No page reload: a child's current challenge stays open.
   if(waiting?.state==='installed')waiting.postMessage({type:'WORDCRAFT_ACTIVATE_UPDATE',release:RELEASE});
  }
  function watchInstalling(){
   const installing=registration?.installing;
   if(!installing)return;
   installing.addEventListener('statechange',()=>{
    if(installing.state==='installed'){setTimeout(adopt,0);refresh();}
    else if(installing.state==='redundant'&&status.state!=='ready')publish('unavailable');
   });
  }
  navigator.serviceWorker.addEventListener('controllerchange',refresh);
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
   registration=reg;reg.addEventListener('updatefound',watchInstalling);watchInstalling();adopt();refresh();
  }).catch(()=>{if(status.state!=='ready')publish('unavailable');});
 }
 root.WordcraftOffline=Object.freeze({start,snapshot,label,release:RELEASE});
})(typeof window!=='undefined'?window:globalThis);
