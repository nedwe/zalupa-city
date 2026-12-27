/* Zalupa City — accounts: sign in by nickname and password.
 *
 * Registration needs only a nickname and a password. The server (Supabase
 * database functions) hashes the password and returns a session token valid
 * for 30 days, plus a one-time recovery code. Several devices can be signed in
 * at the same time. On sign-in the browser's guest city is bound to the account
 * (account_claim) or the account's cloud city is loaded.
 *
 * This module only uses the publishable Supabase key. Passwords are sent over
 * HTTPS to the RPC functions and are never stored in the browser.
 */
'use strict';

window.GameAuth = (function () {
  const CFG = typeof CLOUD !== 'undefined' ? CLOUD : null;
  const STORE = 'zalupa-city-auth-v1';
  const PREFER_ACCOUNT = 'zalupa-city-prefer-account-v1';
  const EXPIRED_FLAG = 'zalupa-city-auth-expired-v1';
  const NICK_RE = /^[A-Za-z0-9_]{3,20}$/;

  const ERRORS = {
    invalid_nickname: 'Ник: 3–20 символов, латиница, цифры и _.',
    weak_password: 'Пароль должен быть не короче 8 символов.',
    nickname_taken: 'Этот ник уже занят.',
    invalid_credentials: 'Неверный ник или пароль.',
    too_many_attempts: 'Слишком много попыток. Подождите 15 минут.',
    wrong_password: 'Старый пароль неверный.',
    invalid_recovery: 'Неверный ник или резервный код.',
    session_expired: 'Сессия истекла. Войдите снова.',
    network: 'Нет связи с сервером. Попробуйте позже.',
  };

  let session = readSession();
  let view = 'login';     // login | register | recover
  let changing = false;   // change-password form in the signed-in view
  let busy = false;
  let message = '';
  let messageOk = false;
  let pendingCode = '';

  const modal = document.getElementById('auth-modal');
  const body = document.getElementById('auth-body');
  const btn = document.getElementById('account-btn');

  function readSession() {
    try {
      const raw = window.localStorage.getItem(STORE);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || typeof s.token !== 'string' || !/^[a-f0-9]{64}$/.test(s.token)) return null;
      return s;
    } catch (err) {
      return null;
    }
  }

  function saveSession(s) {
    session = s;
    try {
      window.localStorage.setItem(STORE, JSON.stringify(s));
    } catch (err) {
      // Session stays in memory for this page.
    }
  }

  function clearStoredSession() {
    session = null;
    try {
      window.localStorage.removeItem(STORE);
    } catch (err) {
      // ignore
    }
  }

  function token() {
    return session ? session.token : null;
  }

  function nickname() {
    return session ? String(session.nickname || '') : '';
  }

  function isLoggedIn() {
    return !!session;
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function hasRpc() {
    return !!(CFG && CFG.url && CFG.key && typeof window.fetch === 'function');
  }

  async function rpc(fn, args) {
    if (!hasRpc()) throw new Error('network');
    const timeout = CFG.timeoutMs || 5000;
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function () { if (ctrl) ctrl.abort(); }, timeout) : null;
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
    try {
      let res;
      try {
        res = await window.fetch(CFG.url.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, opts);
      } catch (err) {
        throw new Error('network');
      }
      if (!res.ok) {
        let msg = 'network';
        try {
          const b = await res.json();
          if (b && (b.message || b.error)) msg = String(b.message || b.error);
        } catch (err) {
          // keep network
        }
        throw new Error(msg);
      }
      const text = await res.text();
      return text ? JSON.parse(text) : null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function lockCloud() {
    if (window.GameCloud && typeof window.GameCloud.setLocked === 'function') {
      window.GameCloud.setLocked(true);
    }
  }

  function expire() {
    if (!session) return;
    clearStoredSession();
    lockCloud();
    try {
      window.localStorage.removeItem(CONFIG.saveKey);
    } catch (err) {
      // ignore
    }
    try {
      window.sessionStorage.setItem(EXPIRED_FLAG, '1');
    } catch (err) {
      // ignore
    }
    window.location.reload();
  }

  /* ---------------- UI ---------------- */

  function updateButton() {
    if (!btn) return;
    if (session) {
      btn.textContent = nickname() || 'Аккаунт';
      btn.title = 'Аккаунт: ' + (nickname() || '') + '. Нажмите, чтобы сменить пароль или выйти.';
    } else {
      btn.textContent = 'Войти';
      btn.title = 'Вход и регистрация по нику и паролю';
    }
  }

  function setMessage(text, ok) {
    message = text || '';
    messageOk = !!ok;
  }

  function show(text, ok) {
    setMessage(text, ok);
    render();
  }

  function errorText(code) {
    return ERRORS[code] || 'Ошибка: ' + code;
  }

  function tabsHtml() {
    const tabs = [
      { id: 'login', name: 'Вход' },
      { id: 'register', name: 'Регистрация' },
      { id: 'recover', name: 'Забыли пароль' },
    ];
    return '<div class="auth-tabs">' + tabs.map(function (t) {
      return '<button type="button" class="hub-tab' + (view === t.id ? ' active' : '') +
        '" data-auth-tab="' + t.id + '">' + t.name + '</button>';
    }).join('') + '</div>';
  }

  function msgHtml() {
    if (!message) return '<div class="auth-msg"></div>';
    return '<div class="auth-msg' + (messageOk ? ' ok' : '') + '">' + esc(message) + '</div>';
  }

  function render() {
    if (!body) return;
    if (pendingCode) {
      body.innerHTML =
        '<div class="hx-card">' +
          '<div class="hx-name">Сохраните резервный код</div>' +
          '<div class="auth-note">Этот код показывается один раз. С ним можно сбросить пароль, если вы его забудете. ' +
          'Никому не показывайте код.</div>' +
          '<div class="auth-code" id="auth-code">' + esc(pendingCode) + '</div>' +
          '<div class="hx-actions"><button type="button" class="hx-btn gold" id="auth-code-ok">Я сохранил код — продолжить</button></div>' +
        '</div>';
      const okBtn = document.getElementById('auth-code-ok');
      if (okBtn) okBtn.addEventListener('click', function () {
        pendingCode = '';
        window.location.reload();
      });
      return;
    }

    if (session) {
      let h = '<div class="hx-card">' +
        '<div class="hx-row"><span class="hx-sub">Вы вошли как</span><span class="hx-name">' + esc(nickname()) + '</span></div>' +
        '<div class="auth-note">Город привязан к аккаунту и открывается на любом устройстве после входа. ' +
        'Ник изменить нельзя.</div>' +
        '<div class="hx-actions">' +
          '<button type="button" class="hx-btn" id="auth-change-open">Сменить пароль</button>' +
          '<button type="button" class="hx-btn" id="auth-logout">Выйти</button>' +
        '</div>' +
      '</div>';
      if (changing) {
        h += '<form class="hx-card auth-form" id="auth-change-form" autocomplete="off">' +
          '<div class="hx-name">Смена пароля</div>' +
          '<label class="auth-field">Старый пароль<input type="password" id="auth-old" autocomplete="current-password" maxlength="200"></label>' +
          '<label class="auth-field">Новый пароль (от 8 символов)<input type="password" id="auth-new" autocomplete="new-password" maxlength="200"></label>' +
          '<div class="auth-note">После смены пароля другие устройства выйдут из аккаунта.</div>' +
          msgHtml() +
          '<div class="hx-actions"><button type="submit" class="hx-btn gold" id="auth-change-save">Сохранить пароль</button></div>' +
        '</form>';
      } else if (message) {
        h += msgHtml();
      }
      body.innerHTML = h;
      bindAccountView();
      return;
    }

    let h = tabsHtml();
    if (view === 'login') {
      h += '<form class="hx-card auth-form" id="auth-login-form" autocomplete="off">' +
        '<div class="hx-name">Вход</div>' +
        '<label class="auth-field">Ник<input type="text" id="auth-nick" autocomplete="username" maxlength="20" autocapitalize="off" spellcheck="false"></label>' +
        '<label class="auth-field">Пароль<input type="password" id="auth-pass" autocomplete="current-password" maxlength="200"></label>' +
        msgHtml() +
        '<div class="hx-actions"><button type="submit" class="hx-btn gold" id="auth-login-btn">Войти</button></div>' +
        '<div class="auth-note">Гость может играть без аккаунта. Войдите, чтобы открыть свой город на другом устройстве.</div>' +
      '</form>';
    } else if (view === 'register') {
      h += '<form class="hx-card auth-form" id="auth-register-form" autocomplete="off">' +
        '<div class="hx-name">Новый аккаунт</div>' +
        '<label class="auth-field">Ник (3–20 символов: латиница, цифры, _)<input type="text" id="auth-nick" autocomplete="username" maxlength="20" autocapitalize="off" spellcheck="false"></label>' +
        '<label class="auth-field">Пароль (от 8 символов)<input type="password" id="auth-pass" autocomplete="new-password" maxlength="200"></label>' +
        msgHtml() +
        '<div class="hx-actions"><button type="submit" class="hx-btn gold" id="auth-register-btn">Создать аккаунт</button></div>' +
        '<div class="auth-note">Email и телефон не нужны. Текущий город на этом устройстве станет городом аккаунта. ' +
        'Ник потом изменить нельзя. После регистрации покажем резервный код восстановления.</div>' +
      '</form>';
    } else {
      h += '<form class="hx-card auth-form" id="auth-recover-form" autocomplete="off">' +
        '<div class="hx-name">Восстановление пароля</div>' +
        '<label class="auth-field">Ник<input type="text" id="auth-nick" autocomplete="username" maxlength="20" autocapitalize="off" spellcheck="false"></label>' +
        '<label class="auth-field">Резервный код<input type="text" id="auth-code-in" autocomplete="off" maxlength="40" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"></label>' +
        '<label class="auth-field">Новый пароль (от 8 символов)<input type="password" id="auth-pass" autocomplete="new-password" maxlength="200"></label>' +
        msgHtml() +
        '<div class="hx-actions"><button type="submit" class="hx-btn gold" id="auth-recover-btn">Восстановить</button></div>' +
        '<div class="auth-note">Нужен резервный код, который показали при регистрации. После восстановления покажем новый код.</div>' +
      '</form>';
    }
    body.innerHTML = h;
    bindGuestView();
  }

  function bindGuestView() {
    body.querySelectorAll('[data-auth-tab]').forEach(function (t) {
      t.addEventListener('click', function () {
        view = t.dataset.authTab;
        setMessage('');
        render();
      });
    });
    const loginForm = document.getElementById('auth-login-form');
    if (loginForm) loginForm.addEventListener('submit', onSubmitLogin);
    const regForm = document.getElementById('auth-register-form');
    if (regForm) regForm.addEventListener('submit', onSubmitRegister);
    const recForm = document.getElementById('auth-recover-form');
    if (recForm) recForm.addEventListener('submit', onSubmitRecover);
  }

  function bindAccountView() {
    const openBtn = document.getElementById('auth-change-open');
    if (openBtn) openBtn.addEventListener('click', function () {
      changing = true;
      setMessage('');
      render();
    });
    const outBtn = document.getElementById('auth-logout');
    if (outBtn) outBtn.addEventListener('click', onLogout);
    const chForm = document.getElementById('auth-change-form');
    if (chForm) chForm.addEventListener('submit', onSubmitChangePassword);
  }

  function setBusy(on) {
    busy = on;
    body.querySelectorAll('button').forEach(function (b) {
      if (b.dataset.authTab) return;
      b.disabled = on;
    });
  }

  /* ---------------- actions ---------------- */

  async function switchTo(res) {
    lockCloud();
    saveSession({ token: res.token, nickname: res.nickname, expiresAt: res.expires_at });
    try {
      const me = await rpc('account_me', { p_token: res.token });
      if (me && me.has_city) {
        try {
          window.sessionStorage.setItem(PREFER_ACCOUNT, '1');
        } catch (err) {
          // ignore
        }
      }
      const oldKey = window.GameCloud && typeof window.GameCloud.legacyKey === 'function'
        ? window.GameCloud.legacyKey() : null;
      if (oldKey && me && !me.has_city) {
        // Bind the guest cloud city to the new account. The server rotates the
        // key, so the old key cannot open this city any more.
        try {
          const c = await rpc('account_claim', { p_token: res.token, p_key: oldKey });
          if (c && c.claimed && typeof window.GameCloud.forgetLegacyKey === 'function') {
            window.GameCloud.forgetLegacyKey();
          }
        } catch (err) {
          // If binding failed, the local city is uploaded on the next load.
        }
      }
    } catch (err) {
      // Network problem during the extra steps: normal load will sync later.
    }
  }

  async function onSubmitLogin(e) {
    e.preventDefault();
    if (busy) return;
    const nick = (document.getElementById('auth-nick').value || '').trim();
    const pass = document.getElementById('auth-pass').value || '';
    if (!NICK_RE.test(nick)) { show(errorText('invalid_nickname')); return; }
    if (pass.length < 8) { show(errorText('weak_password')); return; }
    setBusy(true);
    setMessage('');
    try {
      const res = await rpc('account_login', { p_nickname: nick, p_password: pass });
      if (!res || !res.ok) throw new Error((res && res.error) || 'network');
      await switchTo(res);
      window.location.reload();
    } catch (err) {
      setBusy(false);
      show(errorText(String((err && err.message) || err)));
    }
  }

  async function onSubmitRegister(e) {
    e.preventDefault();
    if (busy) return;
    const nick = (document.getElementById('auth-nick').value || '').trim();
    const pass = document.getElementById('auth-pass').value || '';
    if (!NICK_RE.test(nick)) { show(errorText('invalid_nickname')); return; }
    if (pass.length < 8) { show(errorText('weak_password')); return; }
    setBusy(true);
    setMessage('');
    try {
      const res = await rpc('account_register', { p_nickname: nick, p_password: pass });
      if (!res || !res.ok) throw new Error((res && res.error) || 'network');
      await switchTo(res);
      pendingCode = res.recovery_code || '';
      setBusy(false);
      render();
    } catch (err) {
      setBusy(false);
      show(errorText(String((err && err.message) || err)));
    }
  }

  async function onSubmitRecover(e) {
    e.preventDefault();
    if (busy) return;
    const nick = (document.getElementById('auth-nick').value || '').trim();
    const code = (document.getElementById('auth-code-in').value || '').trim();
    const pass = document.getElementById('auth-pass').value || '';
    if (!NICK_RE.test(nick)) { show(errorText('invalid_nickname')); return; }
    if (pass.length < 8) { show(errorText('weak_password')); return; }
    setBusy(true);
    setMessage('');
    try {
      const res = await rpc('account_recover', { p_nickname: nick, p_code: code, p_new_password: pass });
      if (!res || !res.ok) throw new Error((res && res.error) || 'network');
      await switchTo(res);
      pendingCode = res.recovery_code || '';
      setBusy(false);
      render();
    } catch (err) {
      setBusy(false);
      show(errorText(String((err && err.message) || err)));
    }
  }

  async function onSubmitChangePassword(e) {
    e.preventDefault();
    if (busy || !session) return;
    const oldPass = document.getElementById('auth-old').value || '';
    const newPass = document.getElementById('auth-new').value || '';
    if (newPass.length < 8) { show(errorText('weak_password')); return; }
    setBusy(true);
    setMessage('');
    try {
      const res = await rpc('account_change_password', {
        p_token: session.token,
        p_old: oldPass,
        p_new: newPass,
      });
      if (!res || !res.ok) throw new Error((res && res.error) || 'network');
      changing = false;
      setBusy(false);
      show('Пароль изменён. Другие устройства вышли из аккаунта.', true);
    } catch (err) {
      setBusy(false);
      show(errorText(String((err && err.message) || err)));
    }
  }

  async function onLogout() {
    if (busy) return;
    setBusy(true);
    lockCloud();
    const t = token();
    if (t) {
      try {
        await rpc('account_logout', { p_token: t });
      } catch (err) {
        // Offline: the session stays on the server until it expires.
      }
    }
    clearStoredSession();
    try {
      window.localStorage.removeItem(CONFIG.saveKey);
    } catch (err) {
      // ignore
    }
    try {
      window.sessionStorage.removeItem(PREFER_ACCOUNT);
    } catch (err) {
      // ignore
    }
    window.location.reload();
  }

  /* ---------------- session check ---------------- */

  async function verifySession() {
    if (!session || !hasRpc()) return;
    if (session.expiresAt && Date.parse(session.expiresAt) <= Date.now()) {
      expire();
      return;
    }
    try {
      const me = await rpc('account_me', { p_token: session.token });
      if (me === null) {
        expire();
        return;
      }
      if (me && me.nickname) {
        saveSession({
          token: session.token,
          nickname: me.nickname,
          expiresAt: me.expires_at || session.expiresAt,
        });
        updateButton();
      }
    } catch (err) {
      // Offline: keep the session and try again later.
    }
  }

  /* ---------------- open / close ---------------- */

  function open(which) {
    if (!modal) return;
    if (which) view = which;
    changing = false;
    setMessage('');
    modal.hidden = false;
    render();
  }

  function close() {
    if (modal) modal.hidden = true;
  }

  /* ---------------- init ---------------- */

  if (btn) btn.addEventListener('click', function () { open(); });
  const closeBtn = document.getElementById('auth-close');
  if (closeBtn) closeBtn.addEventListener('click', close);
  if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal && !modal.hidden) close();
  });
  updateButton();

  if (session) verifySession();
  try {
    if (window.sessionStorage.getItem(EXPIRED_FLAG)) {
      window.sessionStorage.removeItem(EXPIRED_FLAG);
      setMessage(errorText('session_expired'));
      open();
    }
  } catch (err) {
    // ignore
  }

  window.addEventListener('online', function () { if (session) verifySession(); });

  return {
    token: token,
    nickname: nickname,
    isLoggedIn: isLoggedIn,
    expire: expire,
    open: open,
    close: close,
    verify: verifySession,
  };
})();
