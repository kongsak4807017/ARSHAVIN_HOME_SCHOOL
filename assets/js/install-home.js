/* Install launcher: browser owns install eligibility; never pretend a shortcut is an app. */
(()=>{
  'use strict';
  const button=document.getElementById('install-home');
  const status=document.getElementById('install-home-status');
  if(!button||!status)return;
  let deferred=null;
  const installed=()=>location.origin==='https://appassets.androidplatform.net'||window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  function update(){
    if(installed()){button.hidden=true;status.textContent='เปิดจากแอป ARSHAVIN HOME SCHOOL แล้ว';return;}
    button.hidden=!deferred;
    status.textContent=deferred?'พร้อมติดตั้งเป็นแอป · แตะปุ่มด้านบน':'Android Chrome: หากยังไม่มีปุ่มติดตั้ง ให้เปิดเมนู ⋮ → ติดตั้งแอป (ถ้ามี) · หากแสดงแค่ทางลัด Chrome ยังไม่อนุญาตให้ติดตั้งในขณะนี้';
  }
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferred=event;update();});
  window.addEventListener('appinstalled',()=>{deferred=null;update();});
  button.addEventListener('click',async()=>{
    if(!deferred)return;
    const prompt=deferred;deferred=null;button.hidden=true;
    try{await prompt.prompt();const choice=await prompt.userChoice;if(choice?.outcome!=='accepted')status.textContent='ยังไม่ได้ติดตั้ง สามารถลองใหม่จากเมนู Chrome ได้';else status.textContent='กำลังติดตั้ง ARSHAVIN HOME SCHOOL…';}
    catch{status.textContent='Chrome ไม่สามารถเปิดหน้าติดตั้งได้ ลองเมนู ⋮ → ติดตั้งแอป';}
  });
  if(location.origin!=='https://appassets.androidplatform.net'&&'serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js',{scope:'./',updateViaCache:'none'}).catch(()=>{status.textContent='ไม่สามารถเตรียมแอปออฟไลน์ได้ ตรวจการเชื่อมต่อแล้วโหลดใหม่';}));
  update();
})();
