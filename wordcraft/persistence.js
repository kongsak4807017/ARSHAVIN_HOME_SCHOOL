/* Keep release progress safe if an older cached game rewrites the v1 save. */
(function (root) {
  'use strict';
  const PRIMARY_KEY = 'arshavin.wordcraft.save.v1';
  const RELEASE = 'cinematic-v1';
  const BACKUP_KEY = PRIMARY_KEY + '.backup.' + RELEASE;

  function isV1(state) {
    return state !== null && typeof state === 'object' && !Array.isArray(state) && state.version === 1;
  }

  function decode(text) {
    try {
      const state = JSON.parse(text);
      return isV1(state) ? state : null;
    } catch (_) {
      return null;
    }
  }

  function read(storage) {
    // Storage access errors propagate; only malformed save data is ignored.
    const primary = decode(storage.getItem(PRIMARY_KEY));
    if (primary && primary.contentRelease === RELEASE) return primary;
    const backup = decode(storage.getItem(BACKUP_KEY));
    if (backup && backup.contentRelease === RELEASE) return backup;
    // On the first cinematic launch, an even older open tab may already have
    // removed daily-word progress from primary. Honor the previous release's
    // protected copy before migrating that unmarked legacy save.
    if (primary && primary.contentRelease) return primary;
    const previous = decode(storage.getItem(PRIMARY_KEY + '.backup.daily1000-v1'));
    if (previous && previous.contentRelease === 'daily1000-v1') return previous;
    // Reading never writes; migration happens on the next explicit save.
    return primary;
  }

  function write(storage, state) {
    if (!isV1(state)) throw new TypeError('Wordcraft requires a version 1 save object');
    const text = JSON.stringify({ ...state, contentRelease: RELEASE });
    // Commit the protected copy first. Reset and import use this same path so
    // their explicit replacement also replaces the old protected progress.
    storage.setItem(BACKUP_KEY, text);
    storage.setItem(PRIMARY_KEY, text);
  }

  root.WordcraftPersistence = { read, write };
})(typeof window !== 'undefined' ? window : globalThis);
