/* Zalupa City — interface of the city expansion: the "Город" hub window
 * (farm, warehouse, production, orders, market, quests, events, ecology),
 * the building window, the offline report and the map taps for fields.
 * Loaded before js/game.js; wraps GameRenderer.draw to run the expansion tick.
 */
'use strict';

(function () {
  const Ext = window.ZCExtras;
  if (!Ext) return;
  const City = window.ZCExtrasCity;
  const Sprites = window.Sprites;
  const fmt = Ext.fmt;
  const fmtTime = Ext.fmtTime;

  const hubModal = document.getElementById('hub-modal');
  const hubTabsEl = document.getElementById('hub-tabs');
  const hubBody = document.getElementById('hub-body');
  const hubBtn = document.getElementById('hub-btn');
  const hubAlert = document.getElementById('hub-alert');
  const bldModal = document.getElementById('bld-modal');
  const bldTitle = document.getElementById('bld-title');
  const bldBody = document.getElementById('bld-body');
  const offlineModal = document.getElementById('offline-modal');
  const offlineBody = document.getElementById('offline-body');
  const lifeModal = document.getElementById('life-modal');
  const levelsModal = document.getElementById('levels-modal');
  const econModal = document.getElementById('econ-modal');

  let tab = 'farm';
  let bldCell = -1;
  let lastRender = 0;
  let offlineShown = false;

  const TABS = [
    { id: 'farm', name: 'Ферма' },
    { id: 'stock', name: 'Склад' },
    { id: 'prod', name: 'Производство' },
    { id: 'orders', name: 'Заказы' },
    { id: 'market', name: 'Рынок' },
    { id: 'quests', name: 'Задания' },
    { id: 'events', name: 'События' },
    { id: 'eco', name: 'Город' },
    { id: 'settings', name: 'Настройки' },
  ];

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function ico(res) {
    return '<canvas class="hx-ico" data-ico="' + res + '" width="16" height="16"></canvas>';
  }

  function money(n) { return fmt(n) + ' монет'; }
  function toast(msg) { if (window.ZC) window.ZC.showToast(msg); }

  function paintIcons(root) {
    if (!root) return;
    root.querySelectorAll('canvas[data-ico]').forEach(function (c) {
      const sp = Sprites.res && Sprites.res[c.dataset.ico];
      if (!sp) return;
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = false;
      x.clearRect(0, 0, c.width, c.height);
      x.drawImage(sp, 0, 0);
    });
  }

  /* ---------------- hub tabs ---------------- */

  function renderFarm() {
    const exp = Ext.getExp();
    const st = Ext.statusSummary();
    const now = window.ZCTime.now();
    const level = window.ZC.getLevel();
    let h = '';

    const modsF = Ext.getMods();
    const slowPct = Math.round(((modsF.ecoGrowMult || 1) - 1) * 100);
    const rotPct = Math.round((modsF.ecoRotChance || 0) * 100);
    h += '<div class="hx-card">' +
      '<div class="hx-head"><span class="hx-name">Поля и урожай</span><span class="hx-pill">готово: ' + st.readyFields + (st.rottenFields ? ' · гнилых: ' + st.rottenFields : '') + '</span></div>' +
      '<div class="hx-sub">Растёт: ' + st.growingFields + ' · готово к сбору: ' + st.readyFields + ' · гнилых: ' + st.rottenFields + ' · пустых: ' + st.emptyFields + '. Выберите семена во вкладке «Ферма» внизу и нажмите на поле или проведите пальцем по нескольким полям.</div>' +
      (slowPct > 0 || rotPct > 0
        ? '<div class="hx-sub hx-bad">Экология плохая: рост медленнее на ' + slowPct + '%' + (rotPct > 0 ? ', шанс гнилого урожая ' + rotPct + '%' : '') + '. Деревья, парки, поля, делянка и очистные сооружения улучшают экологию.</div>'
        : '<div class="hx-sub">Экология в норме: урожай растёт с обычной скоростью и не гниёт.</div>') +
      '<div class="hx-actions">' +
        '<button type="button" class="hx-btn small" data-act="build-tool:field">Построить поле (15)</button>' +
        '<button type="button" class="hx-btn small gold" data-act="harvest-all"' + ((st.readyFields || st.rottenFields) ? '' : ' disabled') + '>Собрать всё готовое</button>' +
      '</div></div>';

    h += '<div class="hx-card"><div class="hx-head"><span class="hx-name">Культуры</span></div><div class="hx-list">';
    CROP_ORDER.forEach(function (id) {
      const c = CROPS[id];
      const locked = c.level > level;
      let planted = 0;
      Object.keys(exp.fields).forEach(function (k) { if (exp.fields[k].crop === id) planted++; });
      h += '<div class="hx-item">' + ico(id) +
        '<div class="hx-item-main"><div class="hx-item-name">' + esc(c.name) + (planted ? ' <span class="hx-pill">' + planted + ' на полях</span>' : '') + '</div>' +
        '<div class="hx-sub">Рост: ' + c.time + ' · урожай: ' + c.yield + ' шт. · цена продажи ' + c.sell + ' · семена ' + c.seedCost + '</div></div>' +
        (locked
          ? '<button type="button" class="hx-btn small" disabled>Ур. ' + c.level + '</button>'
          : '<button type="button" class="hx-btn small" data-act="seed:' + id + '">Посадить</button>') +
        '</div>';
    });
    h += '</div></div>';

    const cells = Object.keys(exp.animals).map(Number);
    h += '<div class="hx-card"><div class="hx-head"><span class="hx-name">Животные</span><span class="hx-pill">корм в складе: ' + (exp.inv.feed || 0) + '</span></div>' +
      '<div class="hx-sub">' + (cells.length
        ? 'Готово продукции: ' + st.animalReady + ' · работают: ' + st.animalBusy + ' · ждут корм: ' + st.animalHungry
        : 'Животноводческих зданий пока нет. Курятник откроется на уровне 2, коровник — на 3.') + '</div>' +
      '<div class="hx-actions">' +
        '<button type="button" class="hx-btn small" data-act="feed-all"' + (cells.length ? '' : ' disabled') + '>Покормить всех</button>' +
        '<button type="button" class="hx-btn small gold" data-act="collect-animals-all"' + (st.animalReady ? '' : ' disabled') + '>Собрать всю продукцию</button>' +
      '</div>';
    if (cells.length) {
      h += '<div class="hx-list">';
      cells.forEach(function (cell) {
        const t = window.ZC.getState().tiles[cell];
        const def = ANIMALS[t];
        const a = exp.animals[cell];
        if (!def || !a) return;
        const status = a.cycleEnd
          ? 'работают · ' + fmtTime(Math.max(0, a.cycleEnd - now))
          : (a.feed >= def.feed ? 'готовы начать' : 'нужен корм');
        h += '<div class="hx-item">' + ico(def.product) +
          '<div class="hx-item-main"><div class="hx-item-name">' + esc(def.name) + '</div>' +
          '<div class="hx-sub">Корм: ' + a.feed + '/' + ANIMAL_FEED_CAP + ' · готово: ' + a.ready + ' · ' + status + '</div></div>' +
          '<div class="hx-actions">' +
            '<button type="button" class="hx-btn small" data-act="feed:' + cell + '">Покормить</button>' +
            '<button type="button" class="hx-btn small gold" data-act="collect-animal:' + cell + '"' + (a.ready > 0 ? '' : ' disabled') + '>Собрать</button>' +
          '</div></div>';
      });
      h += '</div>';
    }
    h += '</div>';
    return h;
  }

  function renderStock() {
    const exp = Ext.getExp();
    const used = Ext.invUsed();
    const cap = Ext.invCap();
    const pct = Math.round(used / cap * 100);
    const info = Ext.upgradeInfo();
    const reason = Ext.upgradeBlockReason();
    let h = '<div class="hx-card">' +
      '<div class="hx-head"><span class="hx-name">Склад · уровень ' + exp.whLevel + '</span><span class="hx-pill">' + used + ' / ' + cap + ' мест</span></div>' +
      '<div class="hx-bar"><i style="width:' + Math.min(100, pct) + '%"></i></div>' +
      '<div class="hx-sub">Каждый товар занимает своё число мест. Когда склад заполнен, урожай и товар не пропадают: они остаются на полях и в зданиях, пока не освободится место.</div>';
    if (info) {
      const mats = Object.keys(info.mats).map(function (r) {
        const have = exp.inv[r] || 0;
        return esc(RESOURCES[r].name) + ' ' + have + '/' + info.mats[r];
      });
      h += '<div class="hx-sub">Улучшение до уровня ' + info.level + ': +' + (info.cap - cap) + ' мест · ' + money(info.cost) + (mats.length ? ' · ' + mats.join(', ') : '') + '</div>' +
        '<div class="hx-actions"><button type="button" class="hx-btn gold" data-act="wh-up"' + (reason ? ' disabled' : '') + '>' + (reason || 'Улучшить склад') + '</button></div>';
    } else {
      h += '<div class="hx-sub">Склад максимального уровня.</div>';
    }
    h += '</div>';

    let any = false;
    ['agro', 'prod', 'build'].forEach(function (cat) {
      const rows = RESOURCE_ORDER.filter(function (r) { return RESOURCES[r].cat === cat && (exp.inv[r] || 0) > 0; });
      if (!rows.length) return;
      any = true;
      h += '<div class="hx-card"><div class="hx-head"><span class="hx-name">' + RES_CAT_NAMES[cat] + '</span></div><div class="hx-list">';
      rows.forEach(function (r) {
        const d = RESOURCES[r];
        const q = exp.inv[r];
        h += '<div class="hx-item">' + ico(r) +
          '<div class="hx-item-main"><div class="hx-item-name">' + esc(d.name) + '</div><div class="hx-sub">Займёт ' + (d.space * q) + ' мест</div></div>' +
          '<div class="hx-qty">' + q + '</div></div>';
      });
      h += '</div></div>';
    });
    if (!any) h += '<div class="hx-card"><div class="hx-sub">Склад пуст. Соберите урожай, продукцию животных или товар из цехов.</div></div>';
    return h;
  }

  function renderProd() {
    const exp = Ext.getExp();
    const st = Ext.statusSummary();
    const cells = Object.keys(exp.prod).map(Number);
    const now = window.ZCTime.now();
    let h = '<div class="hx-card"><div class="hx-head"><span class="hx-name">Производство</span><span class="hx-pill">готово: ' + st.prodReady + '</span></div>' +
      '<div class="hx-sub">' + (cells.length
        ? 'Работает цехов: ' + st.prodBusy + ' из ' + cells.length + '. Нажмите на здание на карте или на «Управление», чтобы открыть его окно.'
        : 'Производственных зданий пока нет. Мельница откроется на уровне 2, пекарня — на 3.') + '</div>' +
      '<div class="hx-actions"><button type="button" class="hx-btn gold" data-act="collect-prod-all"' + (st.prodReady ? '' : ' disabled') + '>Забрать всё готовое</button></div></div>';
    cells.forEach(function (cell) {
      const t = window.ZC.getState().tiles[cell];
      const p = exp.prod[cell];
      const b = BUILDINGS[t];
      if (!b || !p) return;
      let status;
      if (p.current && RECIPES[p.current.r]) {
        const rec = RECIPES[p.current.r];
        status = 'готовится ' + rec.name + ': ' + fmtTime(Math.max(0, p.current.endAt - now));
      } else if (p.queue.length) {
        status = 'ждёт ресурсы для очереди';
      } else {
        status = 'свободно';
      }
      const ready = Ext.prodReadyTotal(p);
      const readyText = Object.keys(p.ready).map(function (r) { return RESOURCES[r].name + ' ×' + p.ready[r]; }).join(', ');
      h += '<div class="hx-item"><div class="hx-item-main"><div class="hx-item-name">' + esc(b.name) + (ready ? ' <span class="hx-pill">готово: ' + ready + '</span>' : '') + '</div>' +
        '<div class="hx-sub">' + esc(status) + (readyText ? ' · ' + esc(readyText) : '') + ' · очередь: ' + p.queue.length + '</div></div>' +
        '<div class="hx-actions">' +
          '<button type="button" class="hx-btn small" data-act="open-building:' + cell + '">Управление</button>' +
          '<button type="button" class="hx-btn small gold" data-act="collect-prod:' + cell + '"' + (ready ? '' : ' disabled') + '>Забрать</button>' +
        '</div></div>';
    });
    return h;
  }

  function renderOrders() {
    const exp = Ext.getExp();
    const now = window.ZCTime.now();
    let h = '<div class="hx-card"><div class="hx-head"><span class="hx-name">Доска заказов</span><span class="hx-pill">репутация: ' + (exp.rep || 0) + '</span></div>' +
      '<div class="hx-sub">Заказы появляются по уровню города. За выполнение дают монеты, опыт, репутацию и иногда материалы. Всего выполнено: ' + (exp.counters.orders || 0) + '.</div></div>';
    if (!exp.orders.list.length) {
      h += '<div class="hx-card"><div class="hx-sub">Сейчас заказов нет. Новый может появиться через ' + fmtTime(Math.max(0, exp.orders.nextAt - now)) + '.</div></div>';
      return h;
    }
    exp.orders.list.forEach(function (o) {
      const tpl = Ext.orderTemplate(o.tid);
      if (!tpl) return;
      const rw = Ext.orderReward(o);
      const ok = Ext.canFulfill(o);
      let needs = '';
      Object.keys(o.need).forEach(function (r) {
        const have = exp.inv[r] || 0;
        const need = o.need[r];
        needs += '<span class="hx-need ' + (have >= need ? 'ok' : 'bad') + '">' + ico(r) + ' ' + esc(RESOURCES[r].name) + ' ' + Math.min(have, need) + '/' + need + '</span>';
      });
      const rewardParts = ['+' + fmt(rw.money) + ' монет'];
      if (rw.xp) rewardParts.push('+' + rw.xp + ' XP');
      if (rw.rep) rewardParts.push('+' + rw.rep + ' реп.');
      if (rw.mat) rewardParts.push(esc(RESOURCES[rw.mat].name) + ' ×' + rw.matQty);
      h += '<div class="hx-card"><div class="hx-head"><span class="hx-name">' + esc(tpl.title) + '</span><span class="hx-pill' + (o.expiresAt - now < 120000 ? ' hx-bad' : '') + '">' + fmtTime(Math.max(0, o.expiresAt - now)) + '</span></div>' +
        '<div class="hx-needs">' + needs + '</div>' +
        '<div class="hx-sub">Награда: ' + rewardParts.join(' · ') + '</div>' +
        '<div class="hx-actions"><button type="button" class="hx-btn gold" data-act="order:' + esc(o.oid) + '"' + (ok ? '' : ' disabled') + '>' + (ok ? 'Выполнить' : 'Не хватает товара') + '</button></div></div>';
    });
    return h;
  }

  function renderMarket() {
    const exp = Ext.getExp();
    const mult = Ext.getMods().marketMult || 1;
    let h = '<div class="hx-card"><div class="hx-head"><span class="hx-name">Рынок</span><span class="hx-pill">монет: ' + fmt(window.ZC.getState().money) + '</span></div>' +
      '<div class="hx-sub">Продавайте выращенное и произведённое. Древесину, корм, камень и металл можно купить для производства и улучшений. Древесину также даёт делянка.' +
      (mult !== 1 ? ' Сейчас цены продажи ×' + mult.toFixed(2) + '.' : '') + '</div></div>';
    let any = false;
    RESOURCE_ORDER.forEach(function (r) {
      const d = RESOURCES[r];
      const q = exp.inv[r] || 0;
      if (q <= 0 && !d.buy) return;
      any = true;
      let btns = '';
      if (q > 0) {
        btns += '<button type="button" class="hx-btn small" data-act="sell:' + r + ':1">Продать 1</button>' +
          '<button type="button" class="hx-btn small gold" data-act="sell:' + r + ':all">Продать всё (' + fmt(Ext.sellPrice(r) * q) + ')</button>';
      }
      if (d.buy) {
        btns += '<button type="button" class="hx-btn small" data-act="buy:' + r + ':1">Купить 1 (' + Ext.buyCost(r, 1) + ')</button>' +
          '<button type="button" class="hx-btn small" data-act="buy:' + r + ':10">Купить 10 (' + Ext.buyCost(r, 10) + ')</button>';
      }
      h += '<div class="hx-item">' + ico(r) +
        '<div class="hx-item-main"><div class="hx-item-name">' + esc(d.name) + '</div>' +
        '<div class="hx-sub">В складе: ' + q + ' · продажа: ' + Ext.sellPrice(r) + (d.buy ? ' · покупка: ' + Ext.buyCost(r, 1) : '') + '</div></div>' +
        '<div class="hx-actions">' + btns + '</div></div>';
    });
    if (!any) h += '<div class="hx-card"><div class="hx-sub">На рынке пока нечего продавать и покупать.</div></div>';
    return h;
  }

  function renderQuests() {
    const exp = Ext.getExp();
    const list = Ext.visibleQuests();
    const claimedCount = Object.keys(exp.quests.claimed).length;
    let h = '<div class="hx-card"><div class="hx-head"><span class="hx-name">Задания города</span><span class="hx-pill">выполнено: ' + claimedCount + '</span></div>' +
      '<div class="hx-sub">Новые задания появляются по мере развития города. Награду можно получить один раз.</div></div>';
    if (!list.length) {
      h += '<div class="hx-card"><div class="hx-sub">Все доступные задания выполнены. Новые откроются на следующих уровнях города.</div></div>';
      return h;
    }
    list.forEach(function (v) {
      const q = v.q;
      const pct = Math.round(v.progress / q.goal * 100);
      const rw = q.reward || {};
      const parts = [];
      if (rw.money) parts.push('+' + fmt(rw.money) + ' монет');
      if (rw.xp) parts.push('+' + rw.xp + ' XP');
      if (rw.rep) parts.push('+' + rw.rep + ' реп.');
      if (rw.res) Object.keys(rw.res).forEach(function (r) { parts.push(esc(RESOURCES[r].name) + ' ×' + rw.res[r]); });
      h += '<div class="hx-card"><div class="hx-head"><span class="hx-name">' + esc(q.title) + '</span><span class="hx-pill' + (v.done ? ' hx-ok' : '') + '">' + v.progress + ' / ' + q.goal + '</span></div>' +
        '<div class="hx-sub">' + esc(q.desc) + '</div>' +
        '<div class="hx-bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="hx-sub">Награда: ' + parts.join(' · ') + '</div>' +
        '<div class="hx-actions"><button type="button" class="hx-btn' + (v.done ? ' gold' : '') + '" data-act="quest:' + q.id + '"' + (v.done ? '' : ' disabled') + '>' + (v.done ? 'Получить награду' : 'В процессе') + '</button></div></div>';
    });
    return h;
  }

  function renderEvents() {
    const exp = Ext.getExp();
    const level = window.ZC.getLevel();
    const tiles = window.ZC.getState().tiles;
    const now = window.ZCTime.now();
    const ev = exp.events;
    let h = '';
    if (ev.active) {
      const tpl = Ext.eventTemplate(ev.active.id);
      if (tpl) {
        h += '<div class="hx-card"><div class="hx-head"><span class="hx-name">' + esc(tpl.name) + '</span><span class="hx-pill">' + fmtTime(Math.max(0, ev.active.endsAt - now)) + '</span></div>' +
          '<div class="hx-sub">' + esc(Ext.eventDesc ? Ext.eventDesc(tpl, ev.active) : tpl.desc) + '</div></div>';
      }
    } else {
      h += '<div class="hx-card"><div class="hx-head"><span class="hx-name">Сейчас событий нет</span></div>' +
        '<div class="hx-sub">События случаются время от времени, когда город развивается. Одно событие идёт за раз, между ними есть пауза. Следующая проверка скоро.</div></div>';
    }
    h += '<div class="hx-card"><div class="hx-head"><span class="hx-name">Возможные события</span></div><div class="hx-list">';
    EVENTS.templates.forEach(function (tpl) {
      const tile = tpl.require && tpl.require.tile;
      const title = tpl.id === 'demand' ? tpl.name + ' на товар' : tpl.name;
      const ok = tpl.level <= level && (!tile || tiles.indexOf(tile) >= 0);
      const cond = 'Уровень ' + tpl.level + (tile ? ' · нужна ' + (BUILDINGS[tile] ? BUILDINGS[tile].name.toLowerCase() : tile) : '');
      h += '<div class="hx-item"><div class="hx-item-main"><div class="hx-item-name">' + esc(title) + '</div>' +
        '<div class="hx-sub">' + esc(tpl.desc.replace('{product}', 'выбранный товар')) + '</div>' +
        '<div class="hx-sub">' + esc(cond) + ' · длительность ' + fmtTime(tpl.durationMs) + '</div></div>' +
        '<span class="hx-pill' + (ok ? ' hx-ok' : '') + '">' + (ok ? 'доступно' : 'закрыто') + '</span></div>';
    });
    h += '</div></div>';
    return h;
  }

  function renderEco() {
    const exp = Ext.getExp();
    const mods = Ext.getMods();
    const di = City && City.dayInfo ? City.dayInfo(window.ZCTime.now()) : { night: 0, warm: 0, label: 'День' };
    const on = City && City.dayNightOn ? City.dayNightOn() : true;
    function metric(label, val, badHigh) {
      const pct = Math.max(0, Math.min(100, Math.round(val)));
      let col = '#8fe08f';
      if (badHigh) col = pct > 60 ? '#ff8a6a' : (pct > 30 ? '#f2c14e' : '#8fe08f');
      return '<div class="hx-metric"><div class="hx-metric-head"><span>' + label + '</span><b>' + pct + '</b></div>' +
        '<div class="hx-bar"><i style="width:' + pct + '%;background:' + col + '"></i></div></div>';
    }
    let h = '<div class="hx-card"><div class="hx-head"><span class="hx-name">Город</span><span class="hx-pill">' + esc(di.label) + '</span></div>' +
      metric('Счастье жителей', mods.happiness, false) +
      metric('Привлекательность', mods.attractiveness, false) +
      '<div class="hx-sub">Счастье влияет на доход города (±5%) и на число жителей (±10%). Репутация: ' + (exp.rep || 0) + '. ' +
      (mods.happiness >= 65 ? 'Жители довольны городом.' : (mods.happiness < 40 ? 'Жители недовольны: постройте парки, больницу и уменьшите загрязнение.' : 'Жители оценивают город средне.')) + '</div></div>';

    h += '<div class="hx-card"><div class="hx-head"><span class="hx-name">Экология</span></div>' +
      metric('Загрязнение воздуха', mods.eco.air, true) +
      metric('Загрязнение воды', mods.eco.water, true) +
      metric('Шум', mods.eco.noise, true) +
      metric('Озеленение', mods.eco.green, false) +
      '<div class="hx-sub">Заводы, электростанция, цеха, животноводство и дороги загрязняют город. Деревья, парки, поля, делянка и очистные сооружения улучшают экологию. Строить промышленность рядом с жильём не запрещено — просто следите за последствиями. Если экология плохая (ниже 60 баллов), урожай растёт медленнее и может сгнить: чем хуже экология, тем сильнее.</div></div>';

    const c = mods.components || {};
    const parts = [
      ['Жильё', c.housing, HAPPINESS.weights.housing],
      ['Работа', c.jobs, HAPPINESS.weights.jobs],
      ['Здоровье', c.health, HAPPINESS.weights.health],
      ['Развлечения', c.fun, HAPPINESS.weights.fun],
      ['Услуги', c.services, HAPPINESS.weights.services],
      ['Экология', c.eco, HAPPINESS.weights.eco],
    ];
    h += '<div class="hx-card"><div class="hx-head"><span class="hx-name">Из чего складывается счастье</span></div>';
    parts.forEach(function (p) {
      h += '<div class="hx-sub hx-row"><span>' + p[0] + '</span><span>' + (p[1] || 0).toFixed(1) + ' / ' + p[2] + '</span></div>';
    });
    if (mods.eventHappiness) h += '<div class="hx-sub hx-row"><span>События</span><span>+' + mods.eventHappiness + '</span></div>';
    h += '</div>';

    h += '<div class="hx-card"><div class="hx-head"><span class="hx-name">Смена дня и ночи</span></div>' +
      '<div class="hx-row"><span class="hx-sub">Дневное, вечернее и ночное освещение; ночью светятся окна зданий</span>' +
      '<button type="button" class="life-switch' + (on ? ' on' : '') + '" data-act="daynight" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" aria-label="Смена дня и ночи"><span></span></button></div></div>';
    return h;
  }

  function buildTabs() {
    hubTabsEl.innerHTML = '';
    TABS.forEach(function (t) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hub-tab';
      b.dataset.tab = t.id;
      b.textContent = t.name;
      b.addEventListener('click', function () {
        tab = t.id;
        hubBody.scrollTop = 0;
        renderHub();
      });
      hubTabsEl.appendChild(b);
    });
  }

  function renderHub() {
    if (!hubModal || hubModal.hidden) return;
    let html = '';
    if (tab === 'farm') html = renderFarm();
    else if (tab === 'stock') html = renderStock();
    else if (tab === 'prod') html = renderProd();
    else if (tab === 'orders') html = renderOrders();
    else if (tab === 'market') html = renderMarket();
    else if (tab === 'quests') html = renderQuests();
    else if (tab === 'events') html = renderEvents();
    else if (tab === 'settings') html = (window.ZCTutorial && window.ZCTutorial.renderSettings) ? window.ZCTutorial.renderSettings() : '<div class="hx-sub">Настройки недоступны.</div>';
    else html = renderEco();
    hubBody.innerHTML = html;
    paintIcons(hubBody);
    if (hubTabsEl) {
      hubTabsEl.querySelectorAll('.hub-tab').forEach(function (b) {
        b.classList.toggle('active', b.dataset.tab === tab);
      });
    }
  }

  function openHub(which) {
    if (which) tab = which;
    [lifeModal, levelsModal, econModal].forEach(function (m) { if (m) m.hidden = true; });
    if (bldModal) bldModal.hidden = true;
    bldCell = -1;
    if (!hubModal) return;
    hubModal.hidden = false;
    renderHub();
  }

  function closeHub() {
    if (hubModal) hubModal.hidden = true;
  }

  function toggleHub() {
    if (!hubModal) return;
    if (hubModal.hidden) openHub();
    else closeHub();
  }

  /* ---------------- building window ---------------- */

  function needText(rid) {
    const rec = RECIPES[rid];
    const s = Object.keys(rec.in).map(function (r) { return RESOURCES[r].name + ' ' + rec.in[r]; }).join(', ');
    return s || 'без сырья';
  }

  function outText(rec) {
    return Object.keys(rec.out).map(function (r) { return RESOURCES[r].name + ' ' + rec.out[r]; }).join(', ');
  }

  function queueNeed(p, rec) {
    const need = {};
    p.queue.forEach(function (it) {
      const r2 = RECIPES[it.r];
      if (!r2) return;
      Object.keys(r2.in).forEach(function (k) { need[k] = (need[k] || 0) + r2.in[k]; });
    });
    Object.keys(rec.in).forEach(function (k) { need[k] = (need[k] || 0) + rec.in[k]; });
    return need;
  }

  function canQueueCheck(p, rec) {
    const exp = Ext.getExp();
    if (p.queue.length >= PRODUCTION.queueMax) return false;
    const need = queueNeed(p, rec);
    return Object.keys(need).every(function (k) { return (exp.inv[k] || 0) >= need[k]; });
  }

  function whereGetText(r) {
    if (r === 'wood') return 'Древесину заготавливает делянка (вкладка «Цеха» → «Делянка») или продаёт рынок (вкладка «Рынок»).';
    if (RESOURCES[r] && RESOURCES[r].buy) return 'Купите на рынке (вкладка «Рынок»).';
    const list = Object.keys(RECIPES).map(function (k) { return RECIPES[k]; });
    for (let i = 0; i < list.length; i++) {
      if (list[i].outRes === r && BUILDINGS[list[i].building]) return 'Сначала сделайте на здании «' + BUILDINGS[list[i].building].name + '».';
    }
    return '';
  }

  function whyBlocked(p, rec) {
    if (p.queue.length >= PRODUCTION.queueMax) return 'Очередь заполнена: максимум ' + PRODUCTION.queueMax + ' операций.';
    const exp = Ext.getExp();
    const need = queueNeed(p, rec);
    const miss = [];
    let first = '';
    Object.keys(need).forEach(function (k) {
      const have = exp.inv[k] || 0;
      if (have < need[k]) {
        miss.push(RESOURCES[k].name + ' ' + have + '/' + need[k]);
        if (!first) first = k;
      }
    });
    if (!miss.length) return '';
    return 'Не хватает: ' + miss.join(', ') + '. ' + whereGetText(first);
  }

  function renderBuilding() {
    if (bldCell < 0 || !bldModal) return;
    const tiles = window.ZC.getState().tiles;
    const t = tiles[bldCell];
    const exp = Ext.getExp();
    const now = window.ZCTime.now();
    let html = '';

    if (ANIMALS[t] && exp.animals[bldCell]) {
      const def = ANIMALS[t];
      const a = exp.animals[bldCell];
      bldTitle.textContent = def.name.toUpperCase();
      const busyLeft = a.cycleEnd ? Math.max(0, a.cycleEnd - now) : 0;
      let status;
      if (a.cycleEnd) status = 'Производство идёт: осталось ' + fmtTime(busyLeft);
      else if (a.ready + def.yield > def.readyCap) status = 'Место для продукции заполнено — соберите её';
      else if (a.feed >= def.feed) status = 'Готовы начать производство';
      else status = 'Нужен корм';
      const pct = a.cycleEnd ? Math.round((1 - busyLeft / def.cycleMs) * 100) : 0;
      html += '<div class="hx-card"><div class="hx-head"><span class="hx-name">' + esc(def.name) + '</span><span class="hx-pill">' + ico(def.product) + ' ' + esc(def.productName) + '</span></div>' +
        '<div class="hx-sub">' + esc(status) + '</div>' +
        (a.cycleEnd ? '<div class="hx-bar"><i style="width:' + Math.max(0, Math.min(100, pct)) + '%"></i></div>' : '') +
        '<div class="hx-sub">Корм в здании: ' + a.feed + ' / ' + ANIMAL_FEED_CAP + '. Один цикл: ' + def.feed + ' корма → ' + def.yield + ' ' + esc(def.productName.toLowerCase()) + ' за ' + fmtTime(def.cycleMs) + '.</div>' +
        '<div class="hx-sub">Готово продукции: <b>' + a.ready + '</b> / ' + def.readyCap + ' · корм в складе: ' + (exp.inv.feed || 0) + '</div>' +
        '<div class="hx-actions">' +
          '<button type="button" class="hx-btn" data-act="feed:' + bldCell + '">Покормить</button>' +
          '<button type="button" class="hx-btn gold" data-act="collect-animal:' + bldCell + '"' + (a.ready > 0 ? '' : ' disabled') + '>Собрать (' + a.ready + ')</button>' +
        '</div>' +
        '<div class="hx-sub">Без корма производство останавливается, но животные не погибают.</div></div>';
    } else if (Ext.isProdTile(t) && exp.prod[bldCell]) {
      const p = exp.prod[bldCell];
      const b = BUILDINGS[t];
      bldTitle.textContent = b.name.toUpperCase();
      html += '<div class="hx-card"><div class="hx-head"><span class="hx-name">' + esc(b.name) + '</span><span class="hx-pill">очередь: ' + p.queue.length + ' / ' + PRODUCTION.queueMax + '</span></div>';
      if (p.current && RECIPES[p.current.r]) {
        const rec = RECIPES[p.current.r];
        const left = Math.max(0, p.current.endAt - now);
        const pct = Math.round((1 - left / rec.timeMs) * 100);
        html += '<div class="hx-sub">Готовится: ' + esc(rec.name) + ' · осталось ' + fmtTime(left) + '</div>' +
          '<div class="hx-bar"><i style="width:' + Math.max(0, Math.min(100, pct)) + '%"></i></div>';
      } else if (p.queue.length) {
        html += '<div class="hx-sub hx-bad">Очередь ждёт ресурсы: ' + esc(needText(p.queue[0].r)) + '</div>';
      } else {
        html += '<div class="hx-sub">Здание свободно. Выберите, что производить.</div>';
      }
      if (p.queue.length) {
        html += '<div class="hx-sub">Очередь:</div><div class="hx-list">';
        p.queue.forEach(function (it, idx) {
          const rec = RECIPES[it.r];
          if (!rec) return;
          html += '<div class="hx-item"><div class="hx-item-main"><div class="hx-item-name">' + esc(rec.name) + '</div>' +
            '<div class="hx-sub">' + esc(needText(it.r)) + ' → ' + esc(outText(rec)) + ' · ' + fmtTime(rec.timeMs) + '</div></div>' +
            '<button type="button" class="hx-btn small" data-act="prod-remove:' + bldCell + ':' + idx + '">Убрать</button></div>';
        });
        html += '</div>';
      }
      html += '<div class="hx-sub">Рецепты — можно запускать несколько операций подряд:</div><div class="hx-list">';
      Ext.prodRecipesFor(t).forEach(function (rid) {
        const rec = RECIPES[rid];
        const can = canQueueCheck(p, rec);
        html += '<div class="hx-item">' + ico(rec.outRes) +
          '<div class="hx-item-main"><div class="hx-item-name">' + esc(rec.name) + '</div>' +
          '<div class="hx-sub">' + esc(needText(rid)) + ' → ' + esc(outText(rec)) + ' за ' + fmtTime(rec.timeMs) + ' · +' + rec.xp + ' XP</div>' +
          (can ? '' : '<div class="hx-sub hx-bad">' + esc(whyBlocked(p, rec)) + '</div>') + '</div>' +
          '<button type="button" class="hx-btn small" data-act="prod-add:' + bldCell + ':' + rid + '"' + (can ? '' : ' disabled') + '>Запустить</button></div>';
      });
      html += '</div>';
      const readyRows = Object.keys(p.ready).map(function (r) { return ico(r) + ' ' + esc(RESOURCES[r].name) + ' ×' + p.ready[r]; }).join(' · ');
      html += '<div class="hx-sub">Готово к выдаче: ' + (readyRows || 'пока ничего') + '</div>' +
        '<div class="hx-actions"><button type="button" class="hx-btn gold" data-act="collect-prod:' + bldCell + '"' + (Ext.prodReadyTotal(p) ? '' : ' disabled') + '>Забрать готовое</button></div>' +
        '<div class="hx-sub">Если склад заполнен, готовый товар остаётся в здании и не пропадает. Если ресурсов не хватает, операция не запускается.</div></div>';
    }
    bldBody.innerHTML = html;
    paintIcons(bldBody);
  }

  function openBuilding(cell) {
    bldCell = cell;
    if (hubModal) hubModal.hidden = true;
    [lifeModal, levelsModal, econModal].forEach(function (m) { if (m) m.hidden = true; });
    if (!bldModal) return;
    bldModal.hidden = false;
    renderBuilding();
  }

  function closeBuilding() {
    bldCell = -1;
    if (bldModal) bldModal.hidden = true;
  }

  /* ---------------- offline report ---------------- */

  function buildOffline(r) {
    const ui = Ext.getUi();
    ui.lastOffline = r;
    let h = '<div class="hx-card"><div class="hx-head"><span class="hx-name">Вас не было ' + fmtTime(Math.min(r.elapsedRaw, OFFLINE.maxMs)) + '</span>' +
      (r.elapsedRaw > OFFLINE.maxMs ? '<span class="hx-pill">учтено не больше 24 ч</span>' : '') + '</div>';
    if (r.elapsedRaw > OFFLINE.maxMs) {
      h += '<div class="hx-sub">Офлайн-прогресс считается не больше чем за ' + Math.round(OFFLINE.maxMs / 3600000) + ' часа.</div>';
    }
    h += '</div>';
    const lines = [];
    if (r.ticks > 0) {
      lines.push(['Доход города', '+' + fmt(r.income) + ' монет', r.income > 0 ? 'hx-ok' : '']);
      lines.push(['Расходы на содержание', '−' + fmt(r.upkeep) + ' монет', r.upkeep > 0 ? 'hx-bad' : '']);
      lines.push(['Итого за ' + r.ticks + ' выплат', (r.net >= 0 ? '+' : '−') + fmt(Math.abs(r.net)) + ' монет', r.net >= 0 ? 'hx-ok' : 'hx-bad']);
    }
    const crops = Object.keys(r.cropsReady);
    if (crops.length) lines.push(['Готовый урожай на полях', crops.map(function (c) { return CROPS[c].name + ' ×' + r.cropsReady[c]; }).join(', ') + ' — соберите его', 'hx-ok']);
    const an = Object.keys(r.animalsReady);
    if (an.length) lines.push(['Продукция животных', an.map(function (x) { return RESOURCES[x].name + ' ×' + r.animalsReady[x]; }).join(', '), 'hx-ok']);
    const pr = Object.keys(r.prodReady);
    if (pr.length) lines.push(['Готовый товар в цехах', pr.map(function (x) { return RESOURCES[x].name + ' ×' + r.prodReady[x]; }).join(', '), 'hx-ok']);
    if (r.orders > 0) lines.push(['Новые заказы', r.orders + ' шт.', 'hx-ok']);
    if (r.eventsEnded && r.eventsEnded.length) lines.push(['Завершившиеся события', r.eventsEnded.join(', '), '']);
    if (r.eventRewards && r.eventRewards.length) {
      lines.push(['Награды за события', r.eventRewards.map(function (e) {
        return e.name + ': +' + fmt(e.money) + ' монет' + (e.xp ? ', +' + e.xp + ' XP' : '');
      }).join('; '), 'hx-ok']);
    }
    lines.push(['Жителей в городе', String(r.residents), '']);
    if (!lines.length) {
      h += '<div class="hx-card"><div class="hx-sub">За это время ничего не изменилось.</div></div>';
    } else {
      h += '<div class="hx-card"><div class="hx-list">';
      lines.forEach(function (l) {
        h += '<div class="hx-off-line"><span>' + esc(l[0]) + '</span><b class="' + l[2] + '">' + esc(l[1]) + '</b></div>';
      });
      h += '</div></div>';
    }
    h += '<div class="hx-sub">Время идёт, даже когда игра закрыта: растут культуры, работают животные и цеха, начисляется доход города. Расчёт ограничен 24 часами.</div>';
    offlineBody.innerHTML = h;
    paintIcons(offlineBody);
    offlineModal.hidden = false;
  }

  function closeOffline() {
    if (offlineModal) offlineModal.hidden = true;
  }

  function checkOffline() {
    const ui = Ext.getUi();
    if (ui.offlineReport && !offlineShown) {
      offlineShown = true;
      const rep = ui.offlineReport;
      ui.offlineReport = null;
      buildOffline(rep);
    }
  }

  /* ---------------- actions ---------------- */

  function handleAction(act) {
    if (!act) return;
    const parts = act.split(':');
    const name = parts[0];
    if (name === 'harvest-all') Ext.harvestAll();
    else if (name === 'build-tool') { closeHub(); window.ZC.selectTool(parts[1]); return; }
    else if (name === 'seed') {
      closeHub();
      const id = 'seed_' + parts[1];
      Ext.getUi().seed = id;
      window.ZC.selectTool(id);
      return;
    }
    else if (name === 'wh-up') Ext.upgradeWarehouse();
    else if (name === 'feed-all') Ext.feedAll();
    else if (name === 'feed') Ext.feedBuilding(Number(parts[1]), false);
    else if (name === 'collect-animals-all') Ext.collectAllAnimals();
    else if (name === 'collect-animal') {
      const r = Ext.collectAnimal(Number(parts[1]), false);
      if (r.added > 0) toast('Собрано: ' + RESOURCES[r.res].name + ' ×' + r.added + (r.left > 0 ? '. Склад заполнен, остаток остался в здании' : ''));
      else if (r.left > 0) toast('Склад заполнен: продукция осталась в здании');
    }
    else if (name === 'collect-prod-all') Ext.collectAllProd();
    else if (name === 'collect-prod') {
      const r = Ext.collectProd(Number(parts[1]), false);
      if (r.added > 0) {
        const t = Object.keys(r.items).map(function (k) { return RESOURCES[k].name + ' ×' + r.items[k]; }).join(', ');
        toast('Забрано: ' + t + (r.left > 0 ? '. Склад заполнен, остаток остался в здании' : ''));
        if (r.xp) window.ZC.addXp(r.xp);
      } else if (r.left > 0) toast('Склад заполнен: товар остался в здании');
    }
    else if (name === 'prod-add') Ext.queueRecipe(Number(parts[1]), parts[2]);
    else if (name === 'prod-remove') Ext.removeQueued(Number(parts[1]), Number(parts[2]));
    else if (name === 'order') Ext.fulfillOrder(parts[1]);
    else if (name === 'sell') Ext.sellRes(parts[1], parts[2] === 'all' ? 'all' : Number(parts[2]));
    else if (name === 'buy') Ext.buyRes(parts[1], Number(parts[2]));
    else if (name === 'quest') Ext.claimQuest(parts[1]);
    else if (name === 'open-building') { openBuilding(Number(parts[1])); return; }
    else if (name === 'daynight') { if (window.ZCExtrasCity) window.ZCExtrasCity.setDayNight(!window.ZCExtrasCity.dayNightOn()); }
    else return;
    if (window.ZC) {
      window.ZC.scheduleSave();
      if (window.ZC.refreshHUD) window.ZC.refreshHUD();
    }
    updateAlert();
    if (bldModal && !bldModal.hidden) renderBuilding();
    if (hubModal && !hubModal.hidden) renderHub();
  }

  function onBodyClick(e) {
    const btn = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!btn || btn.disabled) return;
    handleAction(btn.dataset.act);
  }

  /* ---------------- frame tick: alerts and live refresh ---------------- */

  function updateAlert() {
    if (!hubAlert) return;
    hubAlert.hidden = !Ext.hasAlert();
  }

  function onTick() {
    checkOffline();
    updateAlert();
    const now = performance.now();
    if (hubModal && !hubModal.hidden && now - lastRender > 900) {
      lastRender = now;
      renderHub();
    } else if (bldModal && !bldModal.hidden && now - lastRender > 900) {
      lastRender = now;
      renderBuilding();
    }
  }

  /* ---------------- wiring ---------------- */

  Ext.onTickFrame = function () { /* placeholder for tests */ };
  window.ZCExtrasUI = {
    onTick: onTick,
    openBuilding: openBuilding,
    openHub: openHub,
    closeHub: closeHub,
    closeBuilding: closeBuilding,
    refresh: function () { renderHub(); updateAlert(); },
    getTab: function () { return tab; },
  };

  if (hubBtn) {
    hubBtn.addEventListener('click', toggleHub);
    const c = document.getElementById('icon-hub');
    if (c && Sprites.icons.hub) {
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = false;
      x.clearRect(0, 0, c.width, c.height);
      x.drawImage(Sprites.icons.hub, 0, 0);
    }
  }
  const hubClose = document.getElementById('hub-close');
  if (hubClose) hubClose.addEventListener('click', closeHub);
  if (hubModal) hubModal.addEventListener('click', function (e) { if (e.target === hubModal) closeHub(); });
  const bldClose = document.getElementById('bld-close');
  if (bldClose) bldClose.addEventListener('click', closeBuilding);
  if (bldModal) bldModal.addEventListener('click', function (e) { if (e.target === bldModal) closeBuilding(); });
  const offOk = document.getElementById('offline-ok');
  if (offOk) offOk.addEventListener('click', closeOffline);
  const offClose = document.getElementById('offline-close');
  if (offClose) offClose.addEventListener('click', closeOffline);
  if (offlineModal) offlineModal.addEventListener('click', function (e) { if (e.target === offlineModal) closeOffline(); });
  if (hubBody) hubBody.addEventListener('click', onBodyClick);
  if (bldBody) bldBody.addEventListener('click', onBodyClick);
  buildTabs();
  ['levels-btn', 'level-badge', 'econ-btn', 'life-btn'].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', function () { closeHub(); closeBuilding(); });
  });

  window.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key;
    const modalOpen = (hubModal && !hubModal.hidden) || (bldModal && !bldModal.hidden) || (offlineModal && !offlineModal.hidden);
    if (k === 'g' || k === 'G' || k === 'п' || k === 'П') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (bldModal && !bldModal.hidden) closeBuilding();
      toggleHub();
    } else if (k === 'Escape' && modalOpen) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (offlineModal && !offlineModal.hidden) closeOffline();
      else if (bldModal && !bldModal.hidden) closeBuilding();
      else closeHub();
    } else if (modalOpen && (k === 'l' || k === 'L' || k === 'д' || k === 'Д' || k === 'k' || k === 'K' || k === 'л' || k === 'Л' || k === 'j' || k === 'J' || k === 'о' || k === 'О')) {
      closeHub();
      closeBuilding();
    }
  });

  // Run the expansion tick on the game's own animation clock.
  const Renderer = window.GameRenderer;
  if (Renderer && typeof Renderer.draw === 'function') {
    const baseDraw = Renderer.draw;
    Renderer.draw = function () {
      Ext.frame(performance.now());
      return baseDraw.apply(this, arguments);
    };
  }
})();
