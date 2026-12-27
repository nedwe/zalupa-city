/* Zalupa City — cloud saves in Supabase.
 *
 * The game still saves to localStorage after every change. This module wraps
 * that backend: the local copy is written as before, and every save is also
 * mirrored to the "Zalupa City" Supabase project (table public.cities).
 * The table is not open to the public API: access goes only through two
 * database functions, city_load(player_key) and city_save(player_key, data).
 *
 * Each browser gets its own random 128-bit player key, kept in localStorage,
 * so no sign-in is needed and one browser does not see another browser's city.
 * A player can move the city to another device by copying the key (see README).
 *
 * On load the newer copy wins: if the cloud copy is newer, it replaces the
 * local one. If only a local city exists (including old saves v1-v4), it is
 * uploaded to the cloud. When the network is down, the game keeps saving
 * locally and sends the next save when the connection is back.
 */
'use strict';

/* Cloud settings: Supabase project "Zalupa City". The publishable key is
 * public by design: it allows only calls to the two functions above, and every
 * browser has its own random player key. Set CLOUD to null to turn cloud saves off.
 */
const CLOUD = {
  url: 'https://bmcbqafbnsrshuswjxsx.supabase.co',
  key: 'sb_publishable_HHXrPZDuNSy7kM_h3WbYcA_Jhtm06Mg',
  timeoutMs: 5000,
};

window.GameCloud = (function () {
  const CFG = CLOUD;
  const KEY_STORAGE = 'zalupa-city-cloud-key-v1';
  const HEX32 = /^[a-f0-9]{32}$/;
  const KEEPALIVE_LIMIT = 60000; // bytes; larger requests cannot use keepalive

  let playerKey = null;
  let pending = null;   // latest save that is not sent to the cloud yet
  let pushing = false;
  let online = false;
  let lastError = null;
  let lastSyncAt = 0;

  function hasCloud() {
    return !!(CFG && CFG.url && CFG.key && typeof window.fetch === 'function');
  }

  /* ---------- player key ---------- */

  function readKey() {
    if (playerKey) return playerKey;
    try {
      const raw = window.localStorage.getItem(KEY_STORAGE);
      if (raw && HEX32.test(raw)) {
        playerKey = raw;
        return playerKey;
      }
    } catch (err) {
      // Storage is blocked (for example private mode): use a key for this page only.
    }
    const bytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    let hex = '';
    for (let i = 0; i < bytes.length; i++) hex += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    playerKey = hex;
    try {
      window.localStorage.setItem(KEY_STORAGE, hex);
    } catch (err) {
      // Nothing to do: the cloud copy will not be found after a reload.
    }
    return playerKey;
  }

  /* ---------- local copy ---------- */

  function readLocal() {
    try {
      const raw = window.localStorage.getItem(CONFIG.saveKey);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      console.warn('Zalupa City: cannot read local save', err);
      return null;
    }
  }

  function writeLocal(data) {
    try {
      window.localStorage.setItem(CONFIG.saveKey, JSON.stringify(data));
      return true;
    } catch (err) {
      console.warn('Zalupa City: cannot write local save', err);
      return false;
    }
  }

  /* ---------- Supabase REST ---------- */

  async function rpc(fn, args, keepalive) {
    const timeout = CFG.timeoutMs || 5000;
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeout) : null;
    const opts = {
      method: 'POST',
      headers: {
        apikey: CFG.key,
        Authorization: 'Bearer ' + CFG.key,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(args),
    };
    if (ctrl) opts.signal = ctrl.signal;
    if (keepalive) opts.keepalive = true;
    try {
      const res = await window.fetch(CFG.url.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, opts);
      if (!res.ok) {
        let msg = 'HTTP ' + res.status;
        try {
          const body = await res.json();
          if (body && (body.message || body.error)) msg = String(body.message || body.error);
        } catch (err) {
          // Keep the HTTP status as the error text.
        }
        throw new Error(msg);
      }
      const text = await res.text();
      return text ? JSON.parse(text) : null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /* ---------- sync status on the "Сохранено" badge ---------- */

  function updateBadge() {
    if (!hasCloud()) return;
    const el = document.getElementById('save-status');
    if (!el) return;
    if (lastError) el.textContent = 'Сохранено · локально';
    else if (lastSyncAt) el.textContent = 'Сохранено · облако';
    else el.textContent = 'Сохранено';
  }

  /* ---------- upload queue ---------- */

  async function flush() {
    if (pushing || !pending || !hasCloud()) return;
    pushing = true;
    while (pending) {
      const data = pending;
      pending = null;
      const body = { p_key: readKey(), p_data: data };
      const keepalive = JSON.stringify(body).length < KEEPALIVE_LIMIT;
      try {
        await rpc('city_save', body, keepalive);
        online = true;
        lastError = null;
        lastSyncAt = Date.now();
      } catch (err) {
        online = false;
        lastError = String((err && err.message) || err);
        console.warn('Zalupa City: cloud save failed, kept locally', lastError);
      }
      updateBadge();
    }
    pushing = false;
  }

  function savedAt(save) {
    return save && Number.isFinite(save.savedAt) ? save.savedAt : 0;
  }

  /* ---------- backend for GameStorage.setBackend ---------- */

  async function load() {
    const local = readLocal();
    if (!hasCloud()) return local;
    let cloud = null;
    let cloudOk = false;
    try {
      cloud = await rpc('city_load', { p_key: readKey() });
      online = true;
      lastError = null;
      cloudOk = true;
    } catch (err) {
      online = false;
      lastError = String((err && err.message) || err);
      console.warn('Zalupa City: cloud load failed, using local save', lastError);
    }
    let chosen = local;
    if (cloud && (!local || savedAt(cloud) > savedAt(local))) {
      // The cloud city is newer (for example from another device): use it and
      // keep a local copy so the game still works without the network.
      chosen = cloud;
      writeLocal(cloud);
    } else if (local && cloudOk && (!cloud || savedAt(local) > savedAt(cloud))) {
      // Local city is newer, or it is an old save without cloud data yet.
      pending = local;
      flush();
    }
    updateBadge();
    return chosen;
  }

  function save(data) {
    const copy = Object.assign({}, data, { savedAt: Date.now() });
    const ok = writeLocal(copy);
    if (hasCloud()) {
      pending = copy;
      flush();
    }
    return Promise.resolve(ok);
  }

  const backend = { load: load, save: save };

  if (hasCloud()) {
    if (window.GameStorage && typeof window.GameStorage.setBackend === 'function') {
      window.GameStorage.setBackend(backend);
    }
    // Send a save that was waiting for the network when the connection returns.
    window.addEventListener('online', function () {
      if (pending) flush();
    });
    // A save made while the page is closing must not be lost (keepalive fetch).
    window.addEventListener('pagehide', function () {
      if (pending) flush();
    });
  }

  return {
    backend: backend,
    playerKey: readKey,
    hasCloud: hasCloud,
    syncNow: function () { return flush(); },
    status: function () {
      return {
        cloud: hasCloud(),
        online: online,
        lastSyncAt: lastSyncAt,
        lastError: lastError,
        pending: !!pending,
      };
    },
  };
})();
