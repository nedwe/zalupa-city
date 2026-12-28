/* Zalupa City — extras UI: hub window, farm, stock, production, orders, quests, events, settings. */
'use strict';

window.ZCExtrasUI = (function () {
  let tab = 'farm';
  let selectedBuilding = null;
  let selectedStock = null;

  function zc() { return window.ZC || null; }
  function esc(s) { return String(s).replace(/[&<>\"]/, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function openHub(initial) {
    tab = initial || 'farm';
    const m = document.getElementById('hub-modal');
    if (m) m.hidden = false;
    render();
  }
  function closeHub() {
    const m = document.getElementById('hub-modal');
    if (m) m.hidden = true;
  }
  function getTab() { return tab; }
  function refresh() { render(); }

  function render() {
    const body = document.getElementById('hub-body');
    const tabs = document.getElementById('hub-tabs');
    if (!body || !tabs) return;
    const Z = zc();
    if (!Z) return;
    const cats = ['farm', 'stock', 'prod', 'orders', 'quests', 'events', 'settings'];
    const names = { farm: 'Ферма', stock: 'Склад', prod: 'Производство', orders: 'Заказы', quests: 'Задания', events: 'События', settings: 'Настройки' };
    tabs.innerHTML = cats.map(function (c) {
      return '<button type="button" class="hub-tab' + (c === tab ? ' active' : '') + '" data-tab="' + c + '">' + names[c] + '</button>';
    }).join('');
    tabs.querySelectorAll('.hub-tab').forEach(function (b) {
      b.addEventListener('click', function () { tab = b.dataset.tab; render(); });
    });
    if (tab === 'settings') {
      body.innerHTML = (window.ZCTutorial && ZCTutorial.renderSettings) ? ZCTutorial.renderSettings() : '<div class="hx-sub">Настройки недоступны.</div>';
      return;
    }
    body.innerHTML = '<div class="hx-sub">Раздел «' + names[tab] + '» в разработке.</div>';
  }

  // Close building modal helper
  function closeBuilding() { const m = document.getElementById('bld-modal'); if (m) m.hidden = true; }

  return { openHub: openHub, closeHub: closeHub, getTab: getTab, refresh: refresh, closeBuilding: closeBuilding };
})();
