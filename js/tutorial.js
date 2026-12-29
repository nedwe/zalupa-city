/* Zalupa City — interactive tutorial, reference hints and the Settings tab.
 *
 * The tutorial is a step-by-step overlay: it highlights the button or object
 * of the current step, explains it in simple words and, when possible, asks
 * the player to do the action. Next, Back and Skip are always available.
 * Passing or skipping is saved in localStorage (key zalupa-city-tutorial-v1),
 * so the tutorial does not start again after a reload. The Settings tab of
 * the "Город" window has "Пройти обучение заново" and "Сбросить прогресс"
 * (with two confirmations; the reset itself runs ZC.resetProgress).
 */
'use strict';

window.ZCTutorial = (function () {
  const STORE = 'zalupa-city-tutorial-v1';
  const N = CONFIG.mapSize;
  const T = CONFIG.tileSize;

  let active = false;
  let idx = 0;
  let base = null;
  let actionDone = false;
  let folded = false;
  let autoTimer = null;
  let prevLeave = null;
  let resetStage = 0;
  let resetMsg = '';
  let resetBusy = false;
  let hintsBuilt = false;

  /* ---------------- small helpers ---------------- */

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function zc() { return window.ZC || null; }

  function isDone() {
    try {
      const raw = window.localStorage.getItem(STORE);
      if (!raw) return false;
      const v = JSON.parse(raw);
      return !!(v && v.done);
    } catch (err) {
      return false;
    }
  }

  function setDone() {
    try {
      window.localStorage.setItem(STORE, JSON.stringify({ done: true, at: Date.now() }));
    } catch (err) {
      // Storage is blocked: the tutorial may show again next time.
    }
  }

  function removeDone() {
    try {
      window.localStorage.removeItem(STORE);
    } catch (err) {
      // ignore
    }
  }

  function cityEmpty() {
    const z = zc();
    if (!z || !z.getState) return true;
    const tiles = z.getState().tiles;
    for (let i = 0; i < tiles.length; i++) if (tiles[i]) return false;
    return true;
  }

  function hide(id) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  }

  function closeModals() {
    ['econ-modal', 'levels-modal', 'life-modal', 'bld-modal', 'offline-modal'].forEach(hide);
    if (window.ZCExtrasUI) {
      if (ZCExtrasUI.closeBuilding) ZCExtrasUI.closeBuilding();
      if (ZCExtrasUI.closeHub) ZCExtrasUI.closeHub();
    }
  }

  function ensureHub() {
    const m = document.getElementById('hub-modal');
    if (!m || m.hidden) {
      if (window.ZCExtrasUI && ZCExtrasUI.openHub) ZCExtrasUI.openHub('farm');
    }
    ['econ-modal', 'levels-modal', 'life-modal', 'bld-modal', 'offline-modal'].forEach(hide);
    if (window.ZCExtrasUI && ZCExtrasUI.closeBuilding) ZCExtrasUI.closeBuilding();
  }

  function ensureTab(cat) {
    const tab = document.querySelector('#build-tabs .build-tab[data-cat="' + cat + '"]');
    if (tab && !tab.classList.contains('active')) tab.click();
  }

  function buildingCount() {
    const z = zc();
    if (!z || !z.getState) return 0;
    const tiles = z.getState().tiles;
    let n = 0;
    for (let i = 0; i < tiles.length; i++) if (tiles[i]) n++;
    return n;
  }

  function rectOf(el) {
    if (!el || !el.getBoundingClientRect) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return null;
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }

  function resolveTarget(target) {
    if (!target) return null;
    if (typeof target === 'function') {
      let res = null;
      try { res = target(); } catch (err) { res = null; }
      if (!res) return null;
      if (res.getBoundingClientRect) return rectOf(res);
      return res;
    }
    return rectOf(document.querySelector(target));
  }

  function seedSelected() {
    const z = zc();
    if (!z || !z.getSelected) return false;
    const s = z.getSelected();
    return s === 'harvest' || (typeof s === 'string' && s.indexOf('seed_') === 0);
  }

  function farmTarget() {
    const card = document.querySelector('.build-card[data-tool="seed_wheat"]');
    if (card && rectOf(card)) return card;
    return document.querySelector('#build-tabs .build-tab[data-cat="agro"]');
  }

  function demolishTarget() {
    const card = document.querySelector('.build-card[data-tool="demolish"]');
    if (card && rectOf(card)) return card;
    return document.querySelector('#build-tabs .build-tab[data-cat="infra"]');
  }

  function landTarget() {
    const card = document.querySelector('.build-card[data-tool="expand"]');
    if (card && rectOf(card)) return card;
    return document.querySelector('#build-tabs .build-tab[data-cat="land"]');
  }

  /* ---------------- tutorial steps ---------------- */

  const STEPS = [
    {
      id: 'welcome',
      title: 'Добро пожаловать в Zalupa City!',
      text: 'Вы строите свой город. Жители работают, приносят доход, растят урожай и делают заказы. Цель — развивать город и открывать новые здания. Обучение короткое: можно нажать «Далее» или пропустить его.',
    },
    {
      id: 'camera',
      target: '#zoom-controls',
      title: 'Карта и камера',
      text: 'Карту можно двигать, а масштаб — менять. На компьютере тяните карту мышью, крутите колесо для зума, двигайте камеру клавишами WASD или стрелками. На телефоне один палец двигает карту, два пальца меняют масштаб. Кнопки + и − справа тоже меняют масштаб.',
      actionHint: 'подвигайте карту или измените масштаб.',
      capture: function () {
        const z = zc();
        const c = z && z.getCamera ? z.getCamera() : { x: 0, y: 0, zoom: 1 };
        return { x: c.x, y: c.y, zoom: c.zoom };
      },
      done: function (b) {
        const z = zc();
        if (!z || !z.getCamera || !b) return false;
        const c = z.getCamera();
        return Math.abs(c.x - b.x) > 4 || Math.abs(c.y - b.y) > 4 || Math.abs(c.zoom - b.zoom) > 0.02;
      },
    },
    {
      id: 'build',
      target: '.build-card[data-tool="house"]',
      prepare: function () { closeModals(); ensureTab('home'); },
      title: 'Покупка и постройка зданий',
      text: 'Внизу — панель строительства. Сначала выберите вкладку («Жильё», «Работа», «Ферма», «Цеха», «Город», «Инфра», «Земля»), потом карточку здания. Затем нажмите на свободную клетку открытой земли. Деньги спишутся, здание появится. Например, постройте жилой дом: он даст 8 жителей.',
      actionHint: 'постройте любое здание на свободной клетке.',
      capture: function () { return buildingCount(); },
      done: function (b) { return buildingCount() > b; },
    },
    {
      id: 'demolish',
      target: demolishTarget,
      prepare: closeModals,
      title: 'Перемещение и удаление построек',
      text: 'Целиком передвинуть здание нельзя. Если постройка стоит не на месте, снесите её и постройте заново в другом месте. Для этого откройте вкладку «Инфра» и выберите «Снести», затем нажмите на здание. Снос возвращает 50% цены. Будьте внимательны: снос сразу убирает здание.',
      actionHint: 'откройте вкладку «Инфра» и выберите «Снести» (потом можно отменить).',
      done: function () {
        const z = zc();
        return !!(z && z.getSelected && z.getSelected() === 'demolish');
      },
      leave: function () {
        const z = zc();
        if (z && z.getSelected && z.getSelected() === 'demolish' && z.clearTool) z.clearTool();
      },
    },
    {
      id: 'buildings',
      target: '#build-tabs',
      prepare: closeModals,
      title: 'Назначение основных зданий',
      text: 'Жилой дом и многоэтажка дают жителей. Магазин, кафе, ферма, завод, полицейский участок и пожарная станция дают рабочие места и доход. Парк, школа, больница, полиция и пожарные усиливают жильё рядом. Электростанция усиливает доход соседних зданий. Очистные сооружения уменьшают загрязнение. Дерево и дорога украшают город. Многие бонусы работают в радиусе нескольких клеток.',
    },
    {
      id: 'residents',
      target: '#econ-btn',
      prepare: closeModals,
      title: 'Жители и рабочие места',
      text: 'Примерно половина жителей ищет работу — дети и пенсионеры не работают. Люди автоматически занимают рабочие места: сначала туда, где выше доход на место. Здание приносит доход только за занятые места. Безработные жители дохода не приносят. Откройте экономику кнопкой с графиком в верхней панели — там видно население, рабочие места и занятость.',
      actionHint: 'нажмите на кнопку экономики (график) вверху.',
      done: function () {
        const m = document.getElementById('econ-modal');
        return !!(m && !m.hidden);
      },
    },
    {
      id: 'income',
      target: '#econ-net-card',
      prepare: function () {
        ['levels-modal', 'life-modal', 'bld-modal', 'hub-modal', 'offline-modal'].forEach(hide);
        const m = document.getElementById('econ-modal');
        if (m && m.hidden) {
          const b = document.getElementById('econ-btn');
          if (b) b.click();
        }
      },
      title: 'Доходы и расходы',
      text: 'Каждые 5 секунд город получает доход и платит содержание зданий. Чистая прибыль — это доход минус расходы. Если денег не хватает на содержание, баланс останавливается на нуле. Здесь же видно доход по каждому типу зданий. Закройте окно экономики, чтобы продолжить.',
      actionHint: 'закройте окно экономики (×), чтобы продолжить.',
      done: function () {
        const m = document.getElementById('econ-modal');
        return !m || m.hidden;
      },
    },
    {
      id: 'farm',
      target: farmTarget,
      prepare: closeModals,
      title: 'Фермерство и урожай',
      text: 'Откройте вкладку «Ферма» и постройте поле (15 монет). Затем выберите семена — например, «Пшеницу» — и нажмите на поле. Пшеница созреет за 1 минуту, после этого нажмите на поле ещё раз и соберите урожай. Можно выбрать «Сбор урожая» и провести пальцем или мышью по нескольким готовым полям. Другие культуры открываются на новых уровнях.',
      actionHint: 'во вкладке «Ферма» выберите семена, например «Пшеницу».',
      done: function () { return seedSelected(); },
      leave: function () {
        if (seedSelected() && zc() && zc().clearTool) zc().clearTool();
      },
    },
    {
      id: 'warehouse',
      target: '#hub-btn',
      prepare: closeModals,
      title: 'Склад и ресурсы',
      text: 'Урожай, продукция животных и товары цехов хранятся на складе. Всего 18 видов ресурсов, и каждый занимает своё число мест. Склад можно улучшать за монеты и материалы. Откройте окно «Город» кнопкой с домиком справа.',
      actionHint: 'нажмите на кнопку «Город» (домик) справа.',
      done: function () {
        const m = document.getElementById('hub-modal');
        return !!(m && !m.hidden);
      },
    },
    {
      id: 'warehouse-tab',
      target: '#hub-tabs [data-tab="stock"]',
      prepare: ensureHub,
      title: 'Вкладка «Склад»',
      text: 'Откройте вкладку «Склад»: здесь видно, сколько мест занято и сколько свободно. Если склад заполнен, ничего не пропадает: урожай ждёт на полях, а товар — в зданиях. Кнопка «Улучшить склад» добавляет места.',
      actionHint: 'откройте вкладку «Склад».',
      done: function () {
        const m = document.getElementById('hub-modal');
        return !!(m && !m.hidden && window.ZCExtrasUI && ZCExtrasUI.getTab() === 'stock');
      },
    },
    {
      id: 'orders',
      target: '#hub-tabs [data-tab="orders"]',
      prepare: ensureHub,
      title: 'Заказы жителей и задания',
      text: 'Заказы делают жители. Пока в городе нет жителей, новых заказов нет. Чем больше население, тем больше заказов одновременно (до 3). Выполняйте их за монеты, опыт, репутацию и материалы. Во вкладке «Задания» — награды за развитие города.',
      actionHint: 'откройте вкладку «Заказы» или «Задания».',
      done: function () {
        const m = document.getElementById('hub-modal');
        const tab = window.ZCExtrasUI ? ZCExtrasUI.getTab() : '';
        return !!(m && !m.hidden && (tab === 'orders' || tab === 'quests'));
      },
    },
    {
      id: 'development',
      target: '#level-badge',
      prepare: closeModals,
      title: 'Развитие города',
      text: 'За постройки, покупку участков, урожай, товары, заказы и задания город получает опыт. Когда выполнены все требования уровня, город растёт и открывает новые здания. Нажмите на плашку уровня вверху, чтобы увидеть требования и награды.',
      actionHint: 'нажмите на плашку уровня вверху.',
      done: function () {
        const m = document.getElementById('levels-modal');
        return !!(m && !m.hidden);
      },
      leave: function () { hide('levels-modal'); },
    },
    {
      id: 'land',
      target: landTarget,
      prepare: closeModals,
      title: 'Расширение территории',
      text: 'Сначала открыт центр карты. Остальные участки покупаются во вкладке «Земля»: выберите «Расширить территорию» и нажмите на закрытый участок, который граничит с вашей землёй. Цена растёт с каждым новым участком. На закрытой земле строить нельзя.',
      actionHint: 'откройте вкладку «Земля» и выберите «Расширить территорию».',
      done: function () {
        const z = zc();
        return !!(z && z.getSelected && z.getSelected() === 'expand');
      },
      leave: function () {
        const z = zc();
        if (z && z.getSelected && z.getSelected() === 'expand' && z.clearTool) z.clearTool();
      },
    },
    {
      id: 'done',
      nextLabel: 'Завершить',
      title: 'Обучение завершено!',
      text: 'Вы знаете основные механики города. Пройти обучение снова или сбросить прогресс можно в окне «Город» → «Настройки». Маленькие значки «?» возле кнопок показывают короткие подсказки. Приятной игры!',
    },
  ];

  /* ---------------- DOM ---------------- */

  const root = document.createElement('div');
  root.id = 'tut-root';
  root.hidden = true;
  root.innerHTML =
    '<div id="tut-spot" hidden></div>' +
    '<div id="tut-card" role="dialog" aria-modal="false" aria-label="Обучение">' +
      '<div class="tut-top"><span id="tut-count" class="tut-count"></span>' +
      '<span class="tut-top-right"><button type="button" id="tut-fold" class="tut-skip">Свернуть</button>' +
      '<button type="button" id="tut-skip" class="tut-skip">Пропустить обучение</button></span></div>' +
      '<div id="tut-title" class="tut-title"></div>' +
      '<div id="tut-text" class="tut-text"></div>' +
      '<div id="tut-action" class="tut-action" hidden></div>' +
      '<div class="tut-foot">' +
        '<button type="button" id="tut-prev" class="hx-btn small">Назад</button>' +
        '<button type="button" id="tut-next" class="hx-btn small gold">Далее</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(root);

  const spotEl = document.getElementById('tut-spot');
  const cardEl = document.getElementById('tut-card');
  const countEl = document.getElementById('tut-count');
  const titleEl = document.getElementById('tut-title');
  const textEl = document.getElementById('tut-text');
  const actionEl = document.getElementById('tut-action');
  const prevBtn = document.getElementById('tut-prev');
  const nextBtn = document.getElementById('tut-next');
  const skipBtn = document.getElementById('tut-skip');
  const foldBtn = document.getElementById('tut-fold');

  function setFolded(v) {
    folded = !!v;
    cardEl.classList.toggle('folded', folded);
    foldBtn.textContent = folded ? 'Развернуть' : 'Свернуть';
    layout();
  }

  const hintLayer = document.createElement('div');
  hintLayer.id = 'tut-hint-layer';
  document.body.appendChild(hintLayer);
  const tipEl = document.createElement('div');
  tipEl.id = 'tut-tip';
  tipEl.hidden = true;
  document.body.appendChild(tipEl);

  const HINTS = [
    { sel: '#zoom-controls', text: 'Карта и камера: тяните карту, масштаб — колесо, два пальца или кнопки + и −. На компьютере: WASD и стрелки.' },
    { sel: '#econ-btn', text: 'Экономика: доход и расходы каждые 5 секунд, население, работа и занятость.' },
    { sel: '#hub-btn', text: 'Город: ферма, склад, производство, заказы, задания, события, настройки и сброс прогресса.' },
    { sel: '#level-badge', text: 'Уровень города: опыт, требования и открытия. Участки покупают во вкладке «Земля».' },
    { sel: '#build-hint', text: 'Выберите вкладку и здание, затем нажмите на клетку. «Снести» возвращает 50% цены.' },
  ];

  function updateHintPositions() {
    if (!hintsBuilt || hintLayer.hidden) return;
    HINTS.forEach(function (h) {
      const r = rectOf(document.querySelector(h.sel));
      if (!r) { h.dot.style.display = 'none'; return; }
      h.dot.style.display = 'flex';
      h.dot.style.left = Math.min(window.innerWidth - 10, Math.max(10, r.x + r.w - 8)) + 'px';
      h.dot.style.top = Math.max(10, r.y - 6) + 'px';
    });
  }

  function showTip(dot, text) {
    tipEl.textContent = text;
    tipEl.hidden = false;
    const r = dot.getBoundingClientRect();
    const w = Math.min(240, window.innerWidth - 16);
    tipEl.style.width = w + 'px';
    let left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left - w + 24));
    let top = r.bottom + 8;
    if (top + 90 > window.innerHeight) top = Math.max(8, r.top - 84);
    tipEl.style.left = left + 'px';
    tipEl.style.top = top + 'px';
  }

  function buildHints() {
    if (hintsBuilt) return;
    hintsBuilt = true;
    HINTS.forEach(function (h) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'tut-hint-dot';
      dot.textContent = '?';
      dot.setAttribute('aria-label', 'Подсказка');
      dot.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        const open = !tipEl.hidden && tipEl.dataset.sel === h.sel;
        if (open) { tipEl.hidden = true; tipEl.dataset.sel = ''; return; }
        tipEl.dataset.sel = h.sel;
        showTip(dot, h.text);
      });
      hintLayer.appendChild(dot);
      h.dot = dot;
    });
    document.addEventListener('pointerdown', function (e) {
      if (tipEl.hidden) return;
      if (e.target && e.target.classList && e.target.classList.contains('tut-hint-dot')) return;
      if (e.target === tipEl) return;
      tipEl.hidden = true;
      tipEl.dataset.sel = '';
    });
    updateHintPositions();
  }

  /* ---------------- layout ---------------- */

  function layout() {
    if (!active) return;
    const step = STEPS[idx];
    const r = resolveTarget(step && step.target);
    if (r) {
      const pad = 6;
      const x = Math.max(2, r.x - pad);
      const y = Math.max(2, r.y - pad);
      const w = Math.min(window.innerWidth - x - 2, r.w + pad * 2);
      const h = Math.min(window.innerHeight - y - 2, r.h + pad * 2);
      spotEl.hidden = false;
      spotEl.style.left = x + 'px';
      spotEl.style.top = y + 'px';
      spotEl.style.width = Math.max(1, w) + 'px';
      spotEl.style.height = Math.max(1, h) + 'px';
    } else {
      spotEl.hidden = true;
    }

    const hud = document.getElementById('hud');
    const hudBottom = hud ? hud.getBoundingClientRect().bottom : 80;
    const panel = document.getElementById('build-panel');
    const panelTop = panel ? panel.getBoundingClientRect().top : window.innerHeight;
    const cardH = cardEl.offsetHeight;
    const targetCenterY = r ? r.y + r.h / 2 : null;
    const targetAtBottom = r && targetCenterY > window.innerHeight * 0.58;
    cardEl.style.top = '';
    cardEl.style.bottom = '';
    if (targetAtBottom) {
      cardEl.style.top = Math.max(8, hudBottom + 8) + 'px';
    } else {
      const bottomGap = Math.max(8, window.innerHeight - panelTop + 8);
      if (window.innerHeight - bottomGap - cardH < hudBottom + 8) {
        cardEl.style.top = Math.max(8, hudBottom + 8) + 'px';
      } else {
        cardEl.style.bottom = bottomGap + 'px';
      }
    }
  }

  /* ---------------- step flow ---------------- */

  function updateCard() {
    const step = STEPS[idx];
    if (!step) return;
    countEl.textContent = 'Шаг ' + (idx + 1) + ' из ' + STEPS.length;
    titleEl.textContent = step.title;
    textEl.textContent = step.text;
    prevBtn.disabled = idx === 0;
    nextBtn.textContent = step.nextLabel || 'Далее';
    skipBtn.hidden = idx === STEPS.length - 1;
    if (step.actionHint) {
      actionEl.hidden = false;
      if (actionDone) {
        actionEl.textContent = '✓ Готово!';
        actionEl.classList.add('done');
        cardEl.classList.add('step-done');
      } else {
        actionEl.textContent = 'Попробуйте: ' + step.actionHint;
        actionEl.classList.remove('done');
        cardEl.classList.remove('step-done');
      }
    } else {
      actionEl.hidden = true;
      actionEl.textContent = '';
      actionEl.classList.remove('done');
      cardEl.classList.remove('step-done');
    }
  }

  function showStep() {
    const step = STEPS[idx];
    if (!step) return;
    actionDone = false;
    base = null;
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    if (prevLeave) {
      try { prevLeave(); } catch (err) { /* ignore */ }
      prevLeave = null;
    }
    if (step.prepare) {
      try { step.prepare(); } catch (err) { /* ignore */ }
    }
    if (step.capture) {
      try { base = step.capture(); } catch (err) { base = null; }
    }
    prevLeave = step.leave || null;
    if (folded) setFolded(false);
    updateCard();
    layout();
  }

  function goTo(next) {
    if (!active) return;
    idx = Math.max(0, Math.min(STEPS.length - 1, next));
    showStep();
  }

  function next() {
    if (!active) return;
    if (idx >= STEPS.length - 1) { finish(false); return; }
    goTo(idx + 1);
  }

  function prev() {
    if (!active || idx <= 0) return;
    goTo(idx - 1);
  }

  function startTutorial() {
    if (!zc()) return;
    if (prevLeave) {
      try { prevLeave(); } catch (err) { /* ignore */ }
      prevLeave = null;
    }
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    hide('offline-modal');
    active = true;
    idx = 0;
    folded = false;
    cardEl.classList.remove('folded');
    foldBtn.textContent = 'Свернуть';
    hintLayer.hidden = true;
    tipEl.hidden = true;
    root.hidden = false;
    showStep();
  }

  function finish(skipped) {
    if (!active) return;
    if (prevLeave) {
      try { prevLeave(); } catch (err) { /* ignore */ }
      prevLeave = null;
    }
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    active = false;
    root.hidden = true;
    spotEl.hidden = true;
    setDone();
    if (hintsBuilt) hintLayer.hidden = false;
    updateHintPositions();
    const z = zc();
    if (z && z.showToast) {
      z.showToast(skipped
        ? 'Обучение пропущено. Пройти его снова можно в «Город» → «Настройки».'
        : 'Обучение завершено. Приятной игры!');
    }
  }

  function restartTutorial() {
    removeDone();
    if (window.ZCExtrasUI && ZCExtrasUI.closeHub) ZCExtrasUI.closeHub();
    startTutorial();
  }

  prevBtn.addEventListener('click', prev);
  nextBtn.addEventListener('click', next);
  skipBtn.addEventListener('click', function () { finish(true); });
  foldBtn.addEventListener('click', function () { setFolded(!folded); });
  window.addEventListener('resize', function () {
    if (active) layout();
    updateHintPositions();
  });

  /* ---------------- settings tab ---------------- */

  function refreshHub() {
    if (window.ZCExtrasUI && ZCExtrasUI.refresh) ZCExtrasUI.refresh();
  }

  function renderSettings() {
    let h = '<div class="hx-card">' +
      '<div class="hx-head"><span class="hx-name">Обучение</span><span class="hx-pill' + (isDone() ? ' hx-ok' : '') + '">' + (isDone() ? 'пройдено' : 'не пройдено') + '</span></div>' +
      '<div class="hx-sub">Пошаговое обучение объясняет карту, постройки, жителей, экономику, ферму, склад, заказы и развитие города. Его можно пройти заново в любой момент.</div>' +
      '<div class="hx-actions"><button type="button" class="hx-btn" data-act="tut-restart">Пройти обучение заново</button></div>' +
      '</div>';

    h += '<div class="hx-card">' +
      '<div class="hx-head"><span class="hx-name">Сброс прогресса</span></div>' +
      '<div class="hx-sub">Удаляет ваш город здесь и в облаке: здания, территорию, ресурсы, деньги, жителей, уровень, задания и заказы. Начнётся новый стартовый город. Города других игроков не затрагиваются.</div>';
    if (resetStage === 0) {
      h += '<div class="hx-actions"><button type="button" class="hx-btn danger" data-act="reset-start">Сбросить прогресс</button></div>';
    } else if (resetStage === 1) {
      h += '<div class="tut-warn">Внимание! Весь ваш город будет удалён без возможности восстановления. Продолжить?</div>' +
        '<div class="hx-actions">' +
          '<button type="button" class="hx-btn danger" data-act="reset-next">Да, я понимаю</button>' +
          '<button type="button" class="hx-btn" data-act="reset-cancel">Отмена</button>' +
        '</div>';
    } else {
      h += '<div class="tut-warn">Последнее подтверждение: начать новый город? Старый город нельзя будет вернуть.</div>' +
        '<div class="hx-actions">' +
          '<button type="button" class="hx-btn danger" data-act="reset-confirm"' + (resetBusy ? ' disabled' : '') + '>' + (resetBusy ? 'Сбрасываем…' : 'Начать новый город') + '</button>' +
          '<button type="button" class="hx-btn" data-act="reset-cancel"' + (resetBusy ? ' disabled' : '') + '>Отмена</button>' +
        '</div>';
    }
    if (resetMsg) h += '<div class="hx-sub' + (resetMsg.indexOf('Не удалось') === 0 ? ' hx-bad' : ' hx-ok') + '">' + esc(resetMsg) + '</div>';
    h += '</div>';
    return h;
  }

  async function doReset() {
    if (resetBusy) return;
    resetBusy = true;
    resetMsg = '';
    refreshHub();
    try {
      const z = zc();
      if (!z || !z.resetProgress) throw new Error('сброс недоступен');
      await z.resetProgress();
      resetStage = 0;
      resetMsg = 'Прогресс сброшен. Построен новый стартовый город.';
    } catch (err) {
      resetMsg = 'Не удалось сбросить прогресс: ' + String((err && err.message) || err);
      resetStage = 0;
    }
    resetBusy = false;
    if (window.ZCExtrasUI && ZCExtrasUI.openHub) {
      const m = document.getElementById('hub-modal');
      if (m && m.hidden) ZCExtrasUI.openHub('settings');
      else ZCExtrasUI.refresh();
    }
  }

  const hubBodyEl = document.getElementById('hub-body');
  if (hubBodyEl) {
    hubBodyEl.addEventListener('click', function (e) {
      const btn = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!btn || btn.disabled) return;
      const act = btn.dataset.act;
      if (act === 'tut-restart') {
        restartTutorial();
      } else if (act === 'reset-start') {
        resetStage = 1;
        resetMsg = '';
        refreshHub();
      } else if (act === 'reset-next') {
        resetStage = 2;
        refreshHub();
      } else if (act === 'reset-cancel') {
        resetStage = 0;
        resetMsg = '';
        refreshHub();
      } else if (act === 'reset-confirm') {
        doReset();
      }
    });
  }

  /* ---------------- tick: highlight, action check, hints ---------------- */

  setInterval(function () {
    if (active) {
      layout();
      const step = STEPS[idx];
      if (step && step.actionHint && step.done && !actionDone) {
        let ok = false;
        try { ok = !!step.done(base); } catch (err) { ok = false; }
        if (ok) {
          actionDone = true;
          updateCard();
          if (autoTimer) clearTimeout(autoTimer);
          autoTimer = setTimeout(function () {
            if (active && actionDone) next();
          }, 1200);
        }
      }
    } else {
      updateHintPositions();
    }
  }, 140);

  /* ---------------- start on ready ---------------- */

  function onReady() {
    buildHints();
    if (isDone()) return;
    // Do not interrupt a player who already has a city; new empty cities get
    // the tutorial automatically. Existing players can start it in Settings.
    if (cityEmpty()) startTutorial();
  }

  window.addEventListener('zc-ready', onReady);
  if (window.ZC && window.ZC.ready) onReady();

  return {
    start: restartTutorial,
    skip: function () { finish(true); },
    isDone: isDone,
    isActive: function () { return active; },
    getStep: function () { return active ? idx : -1; },
    getSteps: function () { return STEPS.map(function (s) { return s.id; }); },
    renderSettings: renderSettings,
  };
})();
