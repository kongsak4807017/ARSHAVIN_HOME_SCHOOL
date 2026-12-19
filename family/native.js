/* Narrow native bridge. The ordinary website has no OS-control capability. */
(function (root) {
  'use strict';
  const pending = new Map();
  let serial = 0;
  const origin = 'https://appassets.androidplatform.net';
  function available() {
    return root.location?.origin === origin && typeof root.ArshavinNative?.postMessage === 'function';
  }
  function receive(event) {
    let message;
    try { message = typeof event.data === 'string' ? JSON.parse(event.data) : event.data; } catch (_) { return; }
    if (!message || typeof message.id !== 'string') return;
    const entry = pending.get(message.id);
    if (!entry) return;
    clearTimeout(entry.timer);
    pending.delete(message.id);
    if (message.ok === true) entry.resolve(message.data);
    else entry.reject(new Error(typeof message.error === 'string' ? message.error : 'Native request failed'));
  }
  function request(type, payload = {}) {
    if (!available()) return Promise.reject(new Error('ใช้ความสามารถนี้ภายในแอป Android เท่านั้น'));
    if (!['getCapabilities', 'requestFocus', 'releaseFocus', 'exportFile', 'deviceLearningStatus', 'configureDeviceLearning', 'deviceLearningJournal', 'acknowledgeDeviceLearningJournal', 'deviceGateState', 'deviceGateAnswer', 'deviceGateHint', 'deviceGateFinish', 'deviceGateParent'].includes(type)) {
      return Promise.reject(new TypeError('Unsupported native command'));
    }
    // Native commands can open a parent credential or a system document picker.
    const id = 'family-' + Date.now().toString(36) + '-' + (++serial);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('ยังไม่ยืนยันบน Android กรุณาลองอีกครั้ง'));
      }, 180000);
      pending.set(id, { resolve, reject, timer });
      try {
        root.ArshavinNative.onmessage = receive;
        root.ArshavinNative.postMessage(JSON.stringify({ id, type, payload }));
      } catch (error) {
        clearTimeout(timer); pending.delete(id); reject(error);
      }
    });
  }
  let journalFlight = null;
  async function importJournal(store) {
    if(!available()) return {supported:false,imported:0,duplicates:0,blocked:[],dropped:0};
    if(!store || typeof store.importNativeReceipt!=='function' || typeof store.nativeReceiptStatus!=='function') throw new Error('Learning history store is unavailable');
    const result={supported:true,imported:0,duplicates:0,blocked:[],dropped:0};
    const blocked=new Map();
    let previousBatch='';
    for(let page=0;page<10;page++){
      const journal=await request('deviceLearningJournal',{limit:200});
      if(!journal || !Array.isArray(journal.receipts) || journal.receipts.length>200) throw new Error('Invalid native learning journal');
      result.dropped=Math.max(result.dropped,Number.isFinite(journal.dropped)?journal.dropped:0);
      if(!journal.receipts.length)break;
      const signature=journal.receipts.map(r=>r?.id).join('|');
      if(signature===previousBatch){result.acknowledgementPending=true;break;}
      previousBatch=signature;
      const ids=[];
      for(const receipt of journal.receipts){
        const stored=store.importNativeReceipt(receipt);
        if(stored.saved){
          ids.push(stored.id);
          if(stored.duplicate)result.duplicates++;else result.imported++;
        }else blocked.set(String(receipt?.id||'invalid'),{id:String(receipt?.id||''),profileId:String(receipt?.profileId||''),reason:stored.reason||'storage-unavailable'});
      }
      // Re-read durable storage immediately before ACK. A profile deleted in a
      // different WebView or a failed write must leave the native record intact.
      const confirmed=ids.filter(id=>store.nativeReceiptStatus(id).saved);
      for(const id of ids)if(!confirmed.includes(id))blocked.set(id,{id,reason:'not-durable'});
      if(!confirmed.length)break;
      await request('acknowledgeDeviceLearningJournal',{ids:confirmed});
      if(journal.receipts.length<200)break;
      if(page===9)result.morePending=true;
    }
    result.blocked=[...blocked.values()];
    return result;
  }
  function syncLearningJournal(store) {
    if(!journalFlight)journalFlight=importJournal(store).finally(()=>{journalFlight=null;});
    return journalFlight;
  }
  root.ArshavinNativeClient = Object.freeze({ available, request, syncLearningJournal });
})(window);
