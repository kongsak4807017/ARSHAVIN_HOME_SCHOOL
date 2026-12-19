/* Explicit per-page storage adapter; never replace Storage.prototype. */
(function (root) {
  'use strict';
  const family = root.ArshavinFamily;
  const profileId = family?.activeProfile()?.id || null;
  const prefix = profileId ? 'arshavin.profile.' + profileId + '.' : '';
  function storage() {
    // Freeze ownership at page load. A second tab must not move this game's save
    // into a different child's profile while the old game remains in memory.
    if ((family?.activeProfile()?.id || null) !== profileId) {
      throw new Error('PROFILE_CHANGED_RELOAD_REQUIRED');
    }
    return root.localStorage;
  }
  function scopedKey(key) {
    const name = String(key);
    return name.startsWith('arshavin.') ? prefix + name : name;
  }
  function getItem(key) { return storage().getItem(scopedKey(key)); }
  function setItem(key, value) {
    const target = storage(), name = scopedKey(key), old = target.getItem(name);
    target.setItem(name, String(value));
    if (old !== String(value) && /^arshavin\.(sleep|humanbody|ai|environment|maker|citizenship)\./.test(String(key))) {
      // Completion snapshots are events, never reconstructed answer attempts.
      root.dispatchEvent(new CustomEvent('arshavin-progress', { detail: { key: String(key) } }));
    }
  }
  function removeItem(key) { storage().removeItem(scopedKey(key)); }
  root.ArshavinLearnerStorage = Object.freeze({ getItem, setItem, removeItem, scopedKey, profileId });
})(window);
