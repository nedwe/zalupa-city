'use strict';

// Splash screen: hide after the game is ready.
(function () {
  function hideSplash() {
    var el = document.getElementById('pwa-splash');
    if (el) el.classList.add('pwa-splash-hidden');
  }
  if (document.readyState === 'complete') {
    setTimeout(hideSplash, 300);
  } else {
    window.addEventListener('load', function () { setTimeout(hideSplash, 300); });
  }
})();

// Service worker registration with auto-update.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').then(function (reg) {
      if (reg.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      reg.addEventListener('updatefound', function () {
        var nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', function () {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            nw.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      });
    }).catch(function (err) {
      console.warn('Zalupa City: service worker registration failed', err);
    });

    var refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  });
}

// Install button.
(function () {
  var btn = document.getElementById('install-app-btn');
  if (!btn) return;
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    btn.hidden = false;
  });
  btn.addEventListener('click', function () {
    if (!deferred) return;
    deferred.prompt();
    deferred.userChoice.then(function () {
      deferred = null;
      btn.hidden = true;
    });
  });
  window.addEventListener('appinstalled', function () {
    btn.hidden = true;
    deferred = null;
  });
})();
