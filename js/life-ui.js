/* Zalupa City — living city wiring and settings window.
 * Loads after js/life.js and js/render.js, before js/game.js.
 * js/game.js stays untouched: this file wraps the renderer draw call to hand
 * the city state and the HUD statistics to LifeSim, runs LifeSim.frame on the
 * game's own requestAnimationFrame clock, and wires the traffic-light button,
 * the settings window and the J / Escape keys.
 */
'use strict';

(function () {
  const LifeSim = window.LifeSim;
  if (!LifeSim) return;

  LifeSim.init();

  const lifeModalEl = document.getElementById('life-modal');
  const lifeBodyEl = document.getElementById('life-body');
  const lifeBtnEl = document.getElementById('life-btn');
  const levelsModalEl = document.getElementById('levels-modal');
  const econModalEl = document.getElementById('econ-modal');
  const statPopEl = document.getElementById('stat-pop');
  const LIFE_DENSITIES = [['low', 'Низкая'], ['normal', 'Средняя'], ['high', 'Высокая']];
  let lastLifeStatusAt = 0;
  let lastSig = '';
  let lastTitle = '';

  /* ---------------- settings window ---------------- */

  function lifeRow(id, name, desc, on) {
    return '<div class="life-row">' +
      '<div class="life-row-text">' +
        '<div class="life-row-name">' + name + '</div>' +
        '<div class="life-row-desc">' + desc + '</div>' +
      '</div>' +
      '<button type="button" class="life-switch' + (on ? ' on' : '') + '" id="life-sw-' + id + '" data-life-toggle="' + id + '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" aria-label="' + name + '"><span></span></button>' +
      '</div>';
  }

  function buildLifePanel() {
    const s = LifeSim.getSettings();
    let seg = '';
    LIFE_DENSITIES.forEach(function (d) {
      seg += '<button type="button" class="life-seg-btn" data-life-density="' + d[0] + '">' + d[1] + '</button>';
    });
    lifeBodyEl.innerHTML =
      '<div class="life-status" id="life-status"></div>' +
      lifeRow('peds', 'Пешеходы', 'Жители ходят от домов к работе, магазинам, кафе и паркам', s.peds) +
      lifeRow('cars', 'Автомобили', 'Машины ездят по дорогам, поворачивают на перекрёстках и не сталкиваются', s.cars) +
      '<div class="life-row life-row-col">' +
        '<div class="life-row-name">Плотность движения</div>' +
        '<div class="life-seg" id="life-density">' + seg + '</div>' +
        '<div class="life-row-desc">Сколько пешеходов и машин одновременно находится на карте</div>' +
      '</div>' +
      lifeRow('auto', 'Автоматический режим', 'Сам включает облегчённый режим на телефоне и снижает число объектов, если падает частота кадров', s.auto) +
      '<div class="life-note" id="life-note"></div>';

    lifeBodyEl.querySelectorAll('[data-life-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const key = btn.dataset.lifeToggle;
        const cur = LifeSim.getSettings();
        LifeSim.setSetting(key, !cur[key]);
        updateLifePanel();
      });
    });
    lifeBodyEl.querySelectorAll('[data-life-density]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        LifeSim.setSetting('density', btn.dataset.lifeDensity);
        updateLifePanel();
      });
    });
    updateLifePanel();
  }

  function updateLifePanel() {
    const s = LifeSim.getSettings();
    ['peds', 'cars', 'auto'].forEach(function (key) {
      const btn = document.getElementById('life-sw-' + key);
      if (!btn) return;
      btn.classList.toggle('on', s[key]);
      btn.setAttribute('aria-checked', s[key] ? 'true' : 'false');
    });
    if (lifeBodyEl) {
      lifeBodyEl.querySelectorAll('[data-life-density]').forEach(function (btn) {
        btn.classList.toggle('active', btn.dataset.lifeDensity === s.density);
      });
    }
    if (lifeBtnEl) lifeBtnEl.classList.toggle('off', !s.peds && !s.cars);
    updateLifeStatus();
  }

  function updateLifeStatus() {
    if (!lifeModalEl || lifeModalEl.hidden) return;
    const el = document.getElementById('life-status');
    const noteEl = document.getElementById('life-note');
    if (!el || !noteEl) return;
    const st = LifeSim.getStatus();
    const mode = st.lite ? 'облегчённый' : 'обычный';
    const load = st.perfScale < 1 ? ' · нагрузка снижена до ' + Math.round(st.perfScale * 100) + '%' : '';
    el.textContent = 'Сейчас в городе: пешеходов ' + st.peds + ', машин ' + st.cars + ' · режим: ' + mode + load;
    let note;
    if (!st.settings.peds && !st.settings.cars) {
      note = 'Симуляция выключена: город стоит.';
    } else if (!st.settings.cars) {
      note = 'Автомобили выключены.';
    } else if (st.roadCells < 2) {
      note = 'Для машин нужны хотя бы две соседние дорожные клетки.';
    } else if (st.settings.peds && st.pop <= 0) {
      note = 'В городе пока нет жителей: постройте жилой дом, и на улицах появятся люди.';
    } else if (st.settings.peds && st.homes === 0) {
      note = 'Пешеходам нужен жилой дом с открытой клеткой рядом.';
    } else {
      note = 'Жители и машины — только оформление города. Они не меняют доход, население и рабочие места. Координаты не сохраняются.';
    }
    noteEl.textContent = note;
  }

  function openLife() {
    if (levelsModalEl) levelsModalEl.hidden = true;
    if (econModalEl) econModalEl.hidden = true;
    buildLifePanel();
    lifeModalEl.hidden = false;
    updateLifePanel();
  }

  function closeLife() {
    if (lifeModalEl) lifeModalEl.hidden = true;
  }

  function toggleLife() {
    if (!lifeModalEl) return;
    if (lifeModalEl.hidden) openLife();
    else closeLife();
  }

  /* ---------------- connection with the game ---------------- */

  function drawIcon(id, sprite) {
    const c = document.getElementById(id);
    if (!c || !sprite) return;
    const x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    x.imageSmoothingEnabled = false;
    x.drawImage(sprite, 0, 0);
  }

  // A cheap signature of the city (tiles + opened land) and of the HUD statistics.
  function citySignature(state, title) {
    const tiles = state.tiles;
    let h = 2166136261;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (t) {
        h ^= t.length + t.charCodeAt(0) * 31;
        h = Math.imul(h, 16777619);
      }
    }
    const owned = state.owned;
    if (owned) {
      for (let i = 0; i < owned.length; i++) {
        h ^= owned[i];
        h = Math.imul(h, 16777619);
      }
    }
    return title + '|' + h;
  }

  // The HUD tooltip is written by game.js updateHUD(): "Население: N. Работают: M, безработные: K".
  function syncFromState(state) {
    const title = statPopEl ? statPopEl.title : '';
    lastTitle = title;
    const sig = citySignature(state, title);
    if (sig === lastSig) return;
    lastSig = sig;
    const m = /Население: (\d+)\. Работают: (\d+)/.exec(title);
    const stats = {
      pop: m ? Number(m[1]) : 0,
      employed: m ? Number(m[2]) : 0,
      perCell: {},
    };
    LifeSim.sync(state, stats);
  }

  /* ---------------- renderer wrapper ---------------- */

  const Renderer = window.GameRenderer;
  if (Renderer && typeof Renderer.draw === 'function') {
    const baseDraw = Renderer.draw;
    Renderer.draw = function (ctx, view, state, camera, hover, selected, now) {
      if (state && state.tiles) {
        syncFromState(state);
        LifeSim.frame(now);
        if (lifeModalEl && !lifeModalEl.hidden && now - lastLifeStatusAt > 450) {
          lastLifeStatusAt = now;
          updateLifeStatus();
        }
      }
      return baseDraw.apply(this, arguments);
    };
  }

  /* ---------------- events ---------------- */

  if (lifeBtnEl) {
    lifeBtnEl.addEventListener('click', toggleLife);
    drawIcon('icon-life', window.Sprites && window.Sprites.icons.life);
  }
  const lifeCloseEl = document.getElementById('life-close');
  if (lifeCloseEl) lifeCloseEl.addEventListener('click', closeLife);
  if (lifeModalEl) {
    lifeModalEl.addEventListener('click', function (e) {
      if (e.target === lifeModalEl) closeLife();
    });
  }
  ['levels-btn', 'level-badge', 'econ-btn'].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', closeLife);
  });

  window.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key;
    if (k === 'j' || k === 'J' || k === 'о' || k === 'О') {
      e.preventDefault();
      e.stopImmediatePropagation();
      toggleLife();
    } else if (k === 'Escape' && lifeModalEl && !lifeModalEl.hidden) {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeLife();
    } else if (k === 'l' || k === 'L' || k === 'д' || k === 'Д' || k === 'k' || k === 'K' || k === 'л' || k === 'Л') {
      closeLife();
    }
  });

  updateLifePanel();
})();
