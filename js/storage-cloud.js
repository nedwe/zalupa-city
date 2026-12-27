/* Zalupa City — cloud saves in Supabase.
 *
 * The game still saves to localStorage after every change. This module wraps
 * that backend: the local copy is written as before, and every save is also
 * mirrored to the "Zalupa City" Supabase project (table public.cities).
 * The table is not open to the public API: access goes only through database
 * functions.
 *
 * Two modes:
 *  - Guest (no account): the browser has a random 128-bit player key and uses
 *    city_load / city_save. A guest city can later be bound to an account with
 *    GameAuth (account_claim), which rotates the key.
 *  - Account (signed in): the session token is used with account_load_city /
 *    account_save_city. The city belongs to the account and opens on every
 *    device after sign-in.
 *
 * On load the newer copy wins (field savedAt). Right after sign-in the account
 * city wins if the account already has one, and the local guest city is kept in
 * a backup key. When the network is down, the game keeps saving locally and
 * sends the next save when the connection is back.
 */
'use strict';

/* Cloud settings: Supabase project "Zalupa City". The publishable key is
 * public by design: it allows only calls to the RPC functions. Set CLOUD to
 * null to turn cloud saves off.
 */
const CLOUD = {
  url: 'https://bmcbqafbnsrshuswjxsx.supabase.co',
  key: 'sb_publishable_HHXrPZDuNSy7kM_h3WbYcA_Jhtm06Mg',
  timeoutMs: 5000,
};

window.GameCloud = (function () {
  const CFG = CLOUD;
  const KEY_STORAGE = 'zalupa-city-cloud-key-v1';
  const BACKUP_STORAGE = 'zalupa-city-local-backup-v1';
  const PREFER_ACCOUNT = 'zalupa-city-prefer-account-v1';
  const HEX32 = /^[a-f0-9]{32}$/;
  const KEEPALIVE_LIMIT = 60000; // bytes; larger requests cannot use keepalive

  let playerKey = null;
  let pending = null;   // latest save that is not sent to the cloud yet
  let pushing = false;
  let online = false;
  let lastError = null;
  let lastSyncAt = 0;
  let locked = false;   // true while switching account: do not write saves

  function hasCloud() {
    return !!(CFG && CFG.url && CFG.key && typeof window.fetch === 'function');
  }

  function authToken() {
    try {
      return window.GameAuth && typeof window.GameAuth.token === 'function' ? window.GameAuth.token() : null;
    } catch (err) {
      return null;
    }
  }

  /* ---------- player key (guest mode) ---------- */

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

  // Existing guest key without creating a new one (used for account_claim).
  function peekKey() {
    if (playerKey) return playerKey;
    try {
      const raw = window.localStorage.getItem(KEY_STORAGE);
      if (raw && HEX32.test(raw)) return raw;
    } catch (err) {
      // ignore
    }
    return null;
  }

  function forgetKey() {
    playerKey = null;
    try {
      window.localStorage.removeItem(KEY_STORAGE);
    } catch (err) {
      // ignore
    }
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

  // Keeps the guest city when the account city replaces the local copy.
  function backupLocal(data) {
    try {
      window.localStorage.setItem(BACKUP_STORAGE, JSON.stringify(data));
    } catch (err) {
      // ignore
    }
  }

  function takePreferAccount() {
    try {
      const v = window.sessionStorage.getItem(PREFER_ACCOUNT);
      if (v) window.sessionStorage.removeItem(PREFER_ACCOUNT);
      return !!v;
    } catch (err) {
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

  function expireSession() {
    if (window.GameAuth && typeof window.GameAuth.expire === 'function') window.GameAuth.expire();
  }

  /* ---------- upload queue ---------- */

  async function flush() {
    if (pushing || !pending || !hasCloud()) return;
    pushing = true;
    while (pending) {
      const data = pending;
      pending = null;
      const token = authToken();
      const fn = token ? 'account_save_city' : 'city_save';
      const body = token ? { p_token: token, p_data: data } : { p_key: readKey(), p_data: data };
      const keepalive = JSON.stringify(body).length < KEEPALIVE_LIMIT;
      try {
        await rpc(fn, body, keepalive);
        online = true;
        lastError = null;
        lastSyncAt = Date.now();
      } catch (err) {
        online = false;
        lastError = String((err && err.message) || err);
        console.warn('Zalupa City: cloud save failed, kept locally', lastError);
        if (token && /session_expired/.test(lastError)) {
          expireSession();
          break;
        }
      }
      updateBadge();
    }
    pushing = false;
  }

  function savedAt(save) {
    return save && Number.isFinite(save.savedAt) ? save.savedAt : 0;
  }

  /* ---------- load: account city ---------- */

  async function loadAccount(local, token) {
    const prefer = takePreferAccount();
    let cloud = null;
    let cloudOk = false;
    try {
      cloud = await rpc('account_load_city', { p_token: token });
      online = true;
      lastError = null;
      cloudOk = true;
    } catch (err) {
      online = false;
      lastError = String((err && err.message) || err);
      console.warn('Zalupa City: account load failed, using local save', lastError);
      if (/session_expired/.test(lastError)) {
        expireSession();
        return local;
      }
    }
    let chosen = local;
    if (cloudOk) {
      if (cloud) {
        // Account city exists. After sign-in it wins so a stranger's guest city
        // on this device cannot replace it; the guest city goes to a backup.
        if (prefer || !local || savedAt(cloud) > savedAt(local)) {
          if (local) backupLocal(local);
          chosen = cloud;
          writeLocal(cloud);
        } else if (savedAt(local) > savedAt(cloud)) {
          pending = local;
          flush();
        }
      } else if (local) {
        // The account has no city yet: the local city becomes the account city.
        pending = local;
        flush();
      }
    }
    updateBadge();
    return chosen;
  }

  /* ---------- load: guest city (legacy player key) ---------- */

  async function loadLegacy(local) {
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

  /* ---------- backend for GameStorage.setBackend ---------- */

  async function load() {
    const local = readLocal();
    if (!hasCloud()) return local;
    const token = authToken();
    if (token) return loadAccount(local, token);
    return loadLegacy(local);
  }

  function save(data) {
    if (locked) return Promise.resolve(false);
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
    legacyKey: peekKey,
    forgetLegacyKey: forgetKey,
    hasCloud: hasCloud,
    setLocked: function (v) { locked = !!v; },
    syncNow: function () { return flush(); },
    status: function () {
      return {
        cloud: hasCloud(),
        online: online,
        account: !!authToken(),
        locked: locked,
        lastSyncAt: lastSyncAt,
        lastError: lastError,
        pending: !!pending,
      };
    },
  };
})();
