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
    if (!['getCapabilities', 'requestFocus', 'releaseFocus', 'exportFile'].includes(type)) {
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
  root.ArshavinNativeClient = Object.freeze({ available, request });
})(window);
