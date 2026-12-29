/* Zalupa City — city expansion core: warehouse, farm, animals, production,
 * market, orders and quests. Loaded before js/game.js; talks to the game
 * through the small window.ZC API that game.js exposes.
 *
 * All expansion data lives in one saved block "exp" (save version 5).
 * Timestamps are used for growth and production, so progress continues while
 * the game is closed and never needs a per-second save.
 */
'use strict';

// Single time source of the expansion. A server clock can replace now() later.
window.ZCTime = {
  now: function () { return Date.now(); },
};

window.ZCExtras = (function () {
  const N = CONFIG.mapSize;
  const T = CONFIG.tileSize;
  const Sprites = window.Sprites;

  let ZC = null;
  let state = null;
  let exp = null;
  let savedAt = 0;
  let lastFrameAt = 0;
  let ui = { seed: null, offlineReport: null, notified: {}, questWarmup: false };
  let mods = {
    incomeMult: 1, popMult: 1, marketMult: 1, harvestBonus: 0, growMult: 1, demand: null,
    ecoGrowMult: 1, ecoRotChance: 0,
    happiness: 50, attractiveness: 0,
    eco: { air: 0, water: 0, noise: 0, green: 0, score: 100 },
    components: {}, eventHappiness: 0,
  };

  const PROD_RECIPES = {};
  RECIPE_ORDER.forEach(function (r) {
    const b = RECIPES[r].building;
    (PROD_RECIPES[b] = PROD_RECIPES[b] || []).push(r);
  });

  /* ---------------- small helpers ---------------- */

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function num(v, d) { return Number.isFinite(v) ? v : d; }
  function fmt(n) { return Math.round(n).toLocaleString('ru-RU'); }

  function fmtTime(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    if (s < 60) return s + ' с';
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ' мин' + (r ? ' ' + r + ' с' : '');
  }

  function toast(msg) { if (ZC) ZC.showToast(msg); }
  function saveSoon() { if (ZC) ZC.scheduleSave(); }
  function recompute() { if (ZCExtras.recomputeMods) ZCExtras.recomputeMods(); }

  function isProdTile(t) { return !!(t && PROD_RECIPES[t]); }
  function prodRecipesFor(t) { return (PROD_RECIPES[t] || []).slice(); }
  function orderTemplate(tid) {
    for (let i = 0; i < ORDERS.templates.length; i++) if (ORDERS.templates[i].id === tid) return ORDERS.templates[i];
    return null;
  }
  function eventTemplate(id) {
    for (let i = 0; i < EVENTS.templates.length; i++) if (EVENTS.templates[i].id === id) return EVENTS.templates[i];
    return null;
  }

  /* ---------------- saved data ---------------- */

  function defaultExp() {
    return {
      v: 1,
      inv: {},
      whLevel: 1,
      fields: {},
      animals: {},
      prod: {},
      orders: { list: [], nextAt: 0 },
      quests: { claimed: {} },
      counters: { harvested: {}, collected: {}, orders: 0, fed: 0, sold: 0, collectedProd: 0 },
      rep: 0,
      events: { active: null, nextCheckAt: 0, lastEndAt: 0 },
      settings: { dayNight: true },
      lastSeen: 0,
    };
  }

  function validCell(k) {
    const c = Number(k);
    return Number.isInteger(c) && c >= 0 && c < N * N ? c : -1;
  }

  // Builds a clean expansion state from any saved value (missing, old or broken).
  function mergeExp(raw) {
    const d = defaultExp();
    if (!raw || typeof raw !== 'object') return d;
    if (raw.inv && typeof raw.inv === 'object') {
      RESOURCE_ORDER.forEach(function (r) {
        const v = Math.floor(Number(raw.inv[r]));
        if (v > 0) d.inv[r] = v;
      });
    }
    const wh = Math.floor(Number(raw.whLevel));
    if (wh >= 1 && wh <= WAREHOUSE.levels.length) d.whLevel = wh;
    if (raw.fields && typeof raw.fields === 'object') {
      Object.keys(raw.fields).forEach(function (k) {
        const c = validCell(k);
        const f = raw.fields[k];
        if (c < 0 || !f || !CROPS[f.crop]) return;
        const plantedAt = Number(f.plantedAt);
        const needMs = Number(f.needMs);
        if (!Number.isFinite(plantedAt) || !Number.isFinite(needMs) || needMs <= 0) return;
        const baseMs = Math.max(1000, num(f.baseMs, needMs));
        d.fields[c] = { crop: f.crop, plantedAt: plantedAt, needMs: Math.max(1000, needMs), baseMs: baseMs };
        if (typeof f.rot === 'boolean') d.fields[c].rot = f.rot;
      });
    }
    if (raw.animals && typeof raw.animals === 'object') {
      Object.keys(raw.animals).forEach(function (k) {
        const c = validCell(k);
        const a = raw.animals[k];
        if (c < 0 || !a) return;
        d.animals[c] = {
          feed: clamp(Math.floor(num(a.feed, 0)), 0, ANIMAL_FEED_CAP),
          cycleEnd: Math.max(0, num(a.cycleEnd, 0)),
          ready: Math.max(0, Math.floor(num(a.ready, 0))),
        };
      });
    }
    if (raw.prod && typeof raw.prod === 'object') {
      Object.keys(raw.prod).forEach(function (k) {
        const c = validCell(k);
        const p = raw.prod[k];
        if (c < 0 || !p) return;
        const queue = [];
        if (Array.isArray(p.queue)) p.queue.forEach(function (it) { const r = it && RECIPES[it.r]; if (r) queue.push({ r: r.id }); });
        let current = null;
        if (p.current && RECIPES[p.current.r]) current = { r: p.current.r, endAt: num(p.current.endAt, 0) };
        const ready = {};
        if (p.ready && typeof p.ready === 'object') {
          Object.keys(p.ready).forEach(function (r) {
            const v = Math.floor(Number(p.ready[r]));
            if (RESOURCES[r] && v > 0) ready[r] = Math.min(PRODUCTION.readyCap, v);
          });
        }
        d.prod[c] = {
          queue: queue.slice(0, PRODUCTION.queueMax),
          current: current,
          ready: ready,
          xpPending: Math.max(0, Math.floor(num(p.xpPending, 0))),
        };
      });
    }
    if (raw.orders && typeof raw.orders === 'object') {
      if (Array.isArray(raw.orders.list)) {
        raw.orders.list.forEach(function (o) {
          if (!o || !orderTemplate(o.tid)) return;
          const need = {};
          Object.keys(o.need || {}).forEach(function (r) {
            const v = Math.floor(Number(o.need[r]));
            if (RESOURCES[r] && v > 0) need[r] = v;
          });
          if (!Object.keys(need).length) return;
          d.orders.list.push({
            oid: String(o.oid || ('o' + d.orders.list.length + '_' + num(o.createdAt, 0))),
            tid: o.tid,
            need: need,
            createdAt: num(o.createdAt, 0),
            expiresAt: num(o.expiresAt, 0),
          });
        });
        d.orders.list = d.orders.list.slice(0, ORDERS.maxActive);
      }
      d.orders.nextAt = Math.max(0, num(raw.orders.nextAt, 0));
    }
    if (raw.quests && raw.quests.claimed && typeof raw.quests.claimed === 'object') {
      QUESTS.forEach(function (q) { if (raw.quests.claimed[q.id]) d.quests.claimed[q.id] = 1; });
    }
    if (raw.counters && typeof raw.counters === 'object') {
      ['harvested', 'collected'].forEach(function (grp) {
        const src = raw.counters[grp];
        if (!src || typeof src !== 'object') return;
        Object.keys(src).forEach(function (r) {
          const v = Math.floor(Number(src[r]));
          if (RESOURCES[r] && v > 0) d.counters[grp][r] = v;
        });
      });
      ['orders', 'fed', 'sold', 'collectedProd'].forEach(function (key) {
        d.counters[key] = Math.max(0, Math.floor(num(raw.counters[key], 0)));
      });
    }
    d.rep = Math.max(0, Math.floor(num(raw.rep, 0)));
    if (raw.events && typeof raw.events === 'object') {
      const a = raw.events.active;
      if (a && eventTemplate(a.id)) {
        d.events.active = { id: a.id, startedAt: num(a.startedAt, 0), endsAt: num(a.endsAt, 0), product: a.product || null };
      }
      d.events.nextCheckAt = Math.max(0, num(raw.events.nextCheckAt, 0));
      d.events.lastEndAt = Math.max(0, num(raw.events.lastEndAt, 0));
    }
    if (raw.settings && typeof raw.settings === 'object' && typeof raw.settings.dayNight === 'boolean') {
      d.settings.dayNight = raw.settings.dayNight;
    }
    d.lastSeen = Math.max(0, num(raw.lastSeen, 0));
    return d;
  }

  // Keeps animal and production state in sync with the tiles of the map.
  function syncTileStates() {
    const tiles = state.tiles;
    Object.keys(exp.fields).forEach(function (k) { if (tiles[k] !== 'field') delete exp.fields[k]; });
    Object.keys(exp.animals).forEach(function (k) { if (!ANIMALS[tiles[k]]) delete exp.animals[k]; });
    Object.keys(exp.prod).forEach(function (k) { if (!isProdTile(tiles[k])) delete exp.prod[k]; });
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (ANIMALS[t]) {
        if (!exp.animals[i]) exp.animals[i] = { feed: 0, cycleEnd: 0, ready: 0 };
      } else if (isProdTile(t)) {
        if (!exp.prod[i]) exp.prod[i] = { queue: [], current: null, ready: {}, xpPending: 0 };
      }
    }
  }

  /* ---------------- inventory and warehouse ---------------- */

  function invCount(res) { return exp.inv[res] || 0; }
  function whCap() { return WAREHOUSE.levels[exp.whLevel - 1].cap; }

  function invUsed() {
    let s = 0;
    for (let i = 0; i < RESOURCE_ORDER.length; i++) {
      const r = RESOURCE_ORDER[i];
      const q = exp.inv[r] || 0;
      if (q) s += q * RESOURCES[r].space;
    }
    return s;
  }

  function invFree() { return Math.max(0, whCap() - invUsed()); }

  function maxFit(res, qty) {
    if (!RESOURCES[res] || !(qty > 0)) return 0;
    return Math.min(qty, Math.floor(invFree() / RESOURCES[res].space));
  }

  // Adds as much as fits into the warehouse. Returns { added, left }.
  function addRes(res, qty) {
    const add = maxFit(res, qty);
    if (add > 0) exp.inv[res] = (exp.inv[res] || 0) + add;
    return { added: add, left: Math.max(0, qty - add) };
  }

  function takeRes(res, qty) {
    const have = exp.inv[res] || 0;
    if (!(qty > 0)) return true;
    if (have < qty) return false;
    if (have === qty) delete exp.inv[res];
    else exp.inv[res] = have - qty;
    return true;
  }

  // A gain with a clear notice when the warehouse is full. Nothing is lost quietly.
  function addResToast(res, qty) {
    const r = addRes(res, qty);
    if (r.left > 0) {
      toast('Склад заполнен: ' + RESOURCES[res].name + ' поместилось ' + r.added + ' из ' + qty + '. Улучшите склад или продайте товар.');
    }
    return r;
  }

  function upgradeInfo() {
    const next = WAREHOUSE.levels[exp.whLevel];
    if (!next) return null;
    return { level: exp.whLevel + 1, cost: next.cost, mats: next.mats || {}, cap: next.cap };
  }

  function upgradeBlockReason() {
    if (!upgradeInfo()) return 'Склад максимального уровня';
    const info = upgradeInfo();
    if (state.money < info.cost) return 'Нужно ' + fmt(info.cost) + ' монет';
    const missing = [];
    Object.keys(info.mats).forEach(function (r) {
      const have = exp.inv[r] || 0;
      if (have < info.mats[r]) missing.push(RESOURCES[r].name + ' ' + (info.mats[r] - have));
    });
    if (missing.length) return 'Не хватает: ' + missing.join(', ');
    return '';
  }

  function upgradeWarehouse() {
    const info = upgradeInfo();
    if (!info) { toast('Склад уже максимального уровня'); return false; }
    const reason = upgradeBlockReason();
    if (reason) { toast(reason); return false; }
    ZC.spendMoney(info.cost);
    Object.keys(info.mats).forEach(function (r) { takeRes(r, info.mats[r]); });
    exp.whLevel = info.level;
    toast('Склад улучшен: ' + info.cap + ' мест (-' + fmt(info.cost) + ')');
    saveSoon();
    return true;
  }

  /* ---------------- farm: fields and crops ---------------- */

  function fieldInfo(cell, now) {
    const f = exp.fields[cell];
    if (!f) return null;
    const c = CROPS[f.crop];
    if (!c) return null;
    now = now || ZCTime.now();
    // Growth speed uses the live multiplier, so bad ecology slows growing crops.
    const gm = mods && mods.growMult > 0 ? mods.growMult : 1;
    const baseMs = Math.max(1000, Number(f.baseMs) || f.needMs);
    const needMs = Math.max(1000, Math.round(baseMs * gm));
    const endAt = f.plantedAt + needMs;
    const leftMs = Math.max(0, endAt - now);
    const ready = leftMs <= 0;
    let rot = false;
    if (ready) {
      // Roll once per harvest: a ripe crop may rot because of bad ecology.
      if (typeof f.rot !== 'boolean') f.rot = Math.random() < ((mods && mods.ecoRotChance) || 0);
      rot = f.rot;
    }
    const progress = clamp((now - f.plantedAt) / needMs, 0, 1);
    const stage = ready ? 3 : Math.min(2, Math.floor(progress * 3));
    return { crop: f.crop, plantedAt: f.plantedAt, needMs: needMs, endAt: endAt, leftMs: leftMs, ready: ready, rot: rot, progress: progress, stage: stage, def: c };
  }

  function plantCrop(cell, crop, silent) {
    const now = ZCTime.now();
    const c = CROPS[crop];
    if (!c || state.tiles[cell] !== 'field') {
      if (!silent) toast('Семена сажают только на подготовленное поле');
      return false;
    }
    const fi = fieldInfo(cell, now);
    if (fi) {
      if (fi.ready) return harvestField(cell, silent) > 0;
      if (!silent) toast(c.name + ' растёт: осталось ' + fmtTime(fi.leftMs));
      return false;
    }
    if (c.level > ZC.getLevel()) {
      if (!silent) toast(c.name + ' откроется на уровне ' + c.level);
      return false;
    }
    if (state.money < c.seedCost) {
      if (!silent) toast('Недостаточно денег на семена: нужно ' + c.seedCost);
      return false;
    }
    if (!ZC.spendMoney(c.seedCost)) return false;
    const gm = mods.growMult && mods.growMult > 0 ? mods.growMult : 1;
    exp.fields[cell] = { crop: crop, plantedAt: now, baseMs: c.growMs, needMs: Math.max(1000, Math.round(c.growMs * gm)) };
    if (!silent) toast('Посажено: ' + c.name + ' (−' + c.seedCost + '). Созреет через ' + fmtTime(exp.fields[cell].needMs));
    saveSoon();
    return true;
  }

  // Moves a ready harvest into the warehouse. Returns null if not ready.
  // A rotten harvest (bad ecology) clears the field and gives nothing.
  function harvestCore(cell, now) {
    const fi = fieldInfo(cell, now);
    if (!fi || !fi.ready) return null;
    const c = fi.def;
    if (fi.rot) {
      delete exp.fields[cell];
      return { added: 0, left: 0, res: fi.crop, xp: 0, crop: fi.crop, rotten: true, name: c.name };
    }
    const qty = c.yield + (mods.harvestBonus || 0);
    const r = addRes(fi.crop, qty);
    if (r.added <= 0) return { added: 0, left: qty, full: true, res: fi.crop, xp: 0 };
    delete exp.fields[cell];
    exp.counters.harvested[fi.crop] = (exp.counters.harvested[fi.crop] || 0) + r.added;
    return { added: r.added, left: r.left, res: fi.crop, xp: c.xp, crop: fi.crop };
  }

  function harvestField(cell, silent) {
    const now = ZCTime.now();
    const fi = fieldInfo(cell, now);
    if (!fi) {
      if (!silent) toast('Поле пустое. Выберите семена и нажмите на поле, чтобы посадить');
      return 0;
    }
    if (!fi.ready) {
      if (!silent) toast(fi.def.name + ' растёт: осталось ' + fmtTime(fi.leftMs));
      return 0;
    }
    const r = harvestCore(cell, now);
    if (r && r.rotten) {
      if (!silent) toast('Урожай сгнил: ' + fi.def.name + '. Плохая экология. Помогают деревья, парки, поля и очистные сооружения');
      saveSoon();
      return 0;
    }
    if (!r || r.full) {
      toast('Склад заполнен: урожай ' + fi.def.name + ' не помещается. Продайте товар или улучшите склад.');
      return 0;
    }
    if (r.left > 0) toast('Склад почти заполнен: ' + fi.def.name + ' поместилось ' + r.added + ' из ' + (r.added + r.left));
    else if (!silent) toast('Собрано: ' + fi.def.name + ' ×' + r.added);
    if (r.xp) ZC.addXp(r.xp);
    saveSoon();
    return r.added;
  }

  function harvestAll() {
    const now = ZCTime.now();
    let total = 0, xp = 0, left = 0, count = 0, rotten = 0;
    const by = {};
    Object.keys(exp.fields).forEach(function (k) {
      const r = harvestCore(Number(k), now);
      if (!r) return;
      if (r.rotten) { rotten++; return; }
      if (r.added > 0) { total += r.added; xp += r.xp; count++; by[r.res] = (by[r.res] || 0) + r.added; }
      left += r.left;
    });
    if (!count) {
      if (rotten > 0) toast('Урожай сгнил: полей — ' + rotten + '. Плохая экология. Помогают деревья, парки, поля и очистные сооружения' + (left > 0 ? '. Склад заполнен: часть урожая не помещается' : ''));
      else toast(left > 0 ? 'Склад заполнен: урожай не помещается' : 'Нет готового урожая');
      if (rotten > 0) saveSoon();
      return 0;
    }
    const names = Object.keys(by).map(function (r) { return RESOURCES[r].name + ' ×' + by[r]; }).join(', ');
    toast('Собрано (' + count + '): ' + names + (left > 0 ? '. Склад заполнился, часть урожая осталась на полях' : '') + (rotten > 0 ? '. Сгнило полей: ' + rotten : ''));
    if (xp) ZC.addXp(xp);
    saveSoon();
    return total;
  }

  /* ---------------- animals ---------------- */

  // Lazy simulation of one animal building up to "now": feed is eaten when a
  // cycle starts, the product is ready when the cycle ends. Offline time is
  // chained through cycleEnd, so no per-second updates are needed.
  function simulateAnimal(cell, now) {
    const t = state.tiles[cell];
    const def = ANIMALS[t];
    const a = exp.animals[cell];
    if (!def || !a) return;
    now = now || ZCTime.now();
    let guard = 0;
    let cursor = now;
    while (guard++ < 2000) {
      if (a.cycleEnd) {
        if (a.cycleEnd > now) break;
        a.ready = Math.min(def.readyCap, a.ready + def.yield);
        cursor = a.cycleEnd;
        a.cycleEnd = 0;
      }
      if (a.feed < def.feed || a.ready + def.yield > def.readyCap) break;
      a.feed -= def.feed;
      a.cycleEnd = cursor + def.cycleMs;
      if (a.cycleEnd > now) break;
    }
  }

  function tickAnimals(now) {
    if (!exp) return;
    Object.keys(exp.animals).forEach(function (k) {
      const a = exp.animals[k];
      if (a && a.cycleEnd && a.cycleEnd <= now) simulateAnimal(Number(k), now);
    });
  }

  function feedBuilding(cell, silent) {
    const t = state.tiles[cell];
    const def = ANIMALS[t];
    const a = exp.animals[cell];
    if (!def || !a) return 0;
    const now = ZCTime.now();
    simulateAnimal(cell, now);
    if (a.cycleEnd && a.cycleEnd <= now) simulateAnimal(cell, now);
    const need = ANIMAL_FEED_CAP - a.feed;
    if (need <= 0) {
      if (!silent) toast(def.name + ': корм уже есть (' + a.feed + '/' + ANIMAL_FEED_CAP + ')');
      return 0;
    }
    const have = exp.inv.feed || 0;
    if (have <= 0) {
      if (!silent) toast('Нет корма. Купите корм на рынке или сделайте его на мельнице из кукурузы.');
      return 0;
    }
    const give = Math.min(need, have);
    takeRes('feed', give);
    a.feed += give;
    simulateAnimal(cell, now);
    exp.counters.fed = (exp.counters.fed || 0) + 1;
    if (!silent) toast(def.name + ': корм ' + give + ' (запас ' + a.feed + '/' + ANIMAL_FEED_CAP + ')');
    saveSoon();
    return give;
  }

  function feedAll() {
    const now = ZCTime.now();
    let total = 0, buildings = 0, full = 0, capped = 0;
    const cells = Object.keys(exp.animals).map(Number);
    cells.forEach(function (cell) {
      const def = ANIMALS[state.tiles[cell]];
      const a = exp.animals[cell];
      if (!def || !a) return;
      simulateAnimal(cell, now);
      if (a.feed >= ANIMAL_FEED_CAP) { capped++; return; }
      if ((exp.inv.feed || 0) <= 0) { full++; return; }
      const give = feedBuilding(cell, true);
      if (give > 0) { total += give; buildings++; }
    });
    if (buildings > 0) toast('Покормлено зданий: ' + buildings + ', корма: ' + total + (capped ? '. Сытых: ' + capped : '') + (full ? '. Не хватило корма: ' + full : ''));
    else if (capped > 0) toast('Все животные уже сыты');
    else toast('Нет корма. Купите корм на рынке или сделайте его на мельнице из кукурузы.');
    return total;
  }

  // Returns { res, added, left, xp }. Ready products never disappear: what does
  // not fit stays in the building.
  function collectAnimal(cell, silent) {
    const t = state.tiles[cell];
    const def = ANIMALS[t];
    const a = exp.animals[cell];
    if (!def || !a) return { res: null, added: 0, left: 0 };
    const now = ZCTime.now();
    simulateAnimal(cell, now);
    if (a.ready <= 0) {
      if (!silent) toast(def.name + ': продукции пока нет');
      return { res: def.product, added: 0, left: 0 };
    }
    const r = addRes(def.product, a.ready);
    if (r.added > 0) {
      a.ready -= r.added;
      exp.counters.collected[def.product] = (exp.counters.collected[def.product] || 0) + r.added;
    }
    return { res: def.product, added: r.added, left: r.left };
  }

  function collectAllAnimals() {
    let total = 0, left = 0, count = 0;
    const by = {};
    Object.keys(exp.animals).forEach(function (k) {
      const r = collectAnimal(Number(k), true);
      if (r.added > 0) { total += r.added; count++; by[r.res] = (by[r.res] || 0) + r.added; }
      left += r.left;
    });
    if (!count) {
      toast(left > 0 ? 'Склад заполнен: продукция не помещается' : 'Готовой продукции животных нет');
      return 0;
    }
    const names = Object.keys(by).map(function (r) { return RESOURCES[r].name + ' ×' + by[r]; }).join(', ');
    toast('Собрано (' + count + '): ' + names + (left > 0 ? '. Склад заполнился, остаток остался в зданиях' : ''));
    saveSoon();
    return total;
  }

  /* ---------------- production ---------------- */

  function haveInputs(rec) {
    return Object.keys(rec.in).every(function (r) { return (exp.inv[r] || 0) >= rec.in[r]; });
  }

  function takeInputs(rec) {
    if (!haveInputs(rec)) return false;
    Object.keys(rec.in).forEach(function (r) { takeRes(r, rec.in[r]); });
    return true;
  }

  function pendingNeed(p) {
    const need = {};
    p.queue.forEach(function (it) {
      const rec = RECIPES[it.r];
      if (!rec) return;
      Object.keys(rec.in).forEach(function (r) { need[r] = (need[r] || 0) + rec.in[r]; });
    });
    return need;
  }

  function prodReadyTotal(p) {
    if (!p) return 0;
    let n = 0;
    Object.keys(p.ready).forEach(function (r) { n += p.ready[r] || 0; });
    return n;
  }

  // Lazy production queue: timestamps chain the operations, including offline.
  function tickProd(cell, now) {
    const p = exp.prod[cell];
    if (!p || !isProdTile(state.tiles[cell])) return;
    now = now || ZCTime.now();
    let guard = 0;
    let cursor = null;
    while (guard++ < 500) {
      if (p.current) {
        if (p.current.endAt > now) break;
        const rec = RECIPES[p.current.r];
        if (!rec) { p.current = null; continue; }
        const cur = p.ready[rec.outRes] || 0;
        if (cur + rec.outQty > PRODUCTION.readyCap) break; // storage of the building is full
        p.ready[rec.outRes] = cur + rec.outQty;
        p.xpPending = (p.xpPending || 0) + (rec.xp || 0);
        cursor = p.current.endAt;
        p.current = null;
      }
      if (!p.queue.length) break;
      const next = p.queue[0];
      const rec = RECIPES[next.r];
      if (!rec) { p.queue.shift(); continue; }
      if ((p.ready[rec.outRes] || 0) + rec.outQty > PRODUCTION.readyCap) break;
      if (!takeInputs(rec)) break; // waits for resources, stays in the queue
      p.queue.shift();
      const startAt = cursor == null ? now : cursor;
      p.current = { r: rec.id, endAt: startAt + rec.timeMs };
      cursor = null;
      if (p.current.endAt > now) break;
    }
  }

  function tickProds(now) {
    if (!exp) return;
    Object.keys(exp.prod).forEach(function (k) { tickProd(Number(k), now); });
  }

  function queueRecipe(cell, rid) {
    const t = state.tiles[cell];
    const rec = RECIPES[rid];
    const p = exp.prod[cell];
    if (!rec || !p || rec.building !== t) return false;
    const now = ZCTime.now();
    tickProd(cell, now);
    if (p.queue.length >= PRODUCTION.queueMax) {
      toast('Очередь заполнена: максимум ' + PRODUCTION.queueMax + ' операций');
      return false;
    }
    // Resources must cover this operation and every operation already waiting.
    // The running operation has already spent its resources.
    const need = pendingNeed(p);
    Object.keys(rec.in).forEach(function (r) { need[r] = (need[r] || 0) + rec.in[r]; });
    const missing = [];
    Object.keys(need).forEach(function (r) {
      const have = exp.inv[r] || 0;
      if (have < need[r]) missing.push(RESOURCES[r].name + ': нужно ' + need[r] + ', есть ' + have);
    });
    if (missing.length) {
      toast('Недостаточно ресурсов — ' + missing.join('; '));
      return false;
    }
    p.queue.push({ r: rid });
    tickProd(cell, now);
    toast(rec.name + ': в очереди');
    saveSoon();
    return true;
  }

  function removeQueued(cell, index) {
    const p = exp.prod[cell];
    if (!p || index < 0 || index >= p.queue.length) return;
    p.queue.splice(index, 1);
    saveSoon();
  }

  function collectProd(cell, silent) {
    const p = exp.prod[cell];
    const out = { added: 0, left: 0, items: {}, xp: 0 };
    if (!p || !isProdTile(state.tiles[cell])) return out;
    tickProd(cell, ZCTime.now());
    Object.keys(p.ready).forEach(function (r) {
      const q = p.ready[r] || 0;
      if (q <= 0) return;
      const res = addRes(r, q);
      if (res.added > 0) {
        p.ready[r] = q - res.added;
        if (p.ready[r] <= 0) delete p.ready[r];
        out.items[r] = res.added;
        out.added += res.added;
        exp.counters.collected[r] = (exp.counters.collected[r] || 0) + res.added;
      }
      out.left += res.left;
    });
    if (out.added > 0) {
      exp.counters.collectedProd = (exp.counters.collectedProd || 0) + 1;
      out.xp = p.xpPending || 0;
      p.xpPending = 0;
    } else if (out.left > 0 && !silent) {
      toast('Склад заполнен: товар остался в здании. Продайте товар или улучшите склад.');
    }
    return out;
  }

  function collectAllProd() {
    let total = 0, left = 0, xp = 0, batches = 0;
    const by = {};
    Object.keys(exp.prod).forEach(function (k) {
      const r = collectProd(Number(k), true);
      if (r.added > 0) {
        total += r.added;
        batches++;
        xp += r.xp;
        Object.keys(r.items).forEach(function (res) { by[res] = (by[res] || 0) + r.items[res]; });
      }
      left += r.left;
    });
    if (!batches) {
      toast(left > 0 ? 'Склад заполнен: товар не помещается' : 'Готового товара на производстве нет');
      return 0;
    }
    const names = Object.keys(by).map(function (r) { return RESOURCES[r].name + ' ×' + by[r]; }).join(', ');
    toast('Забрано (' + batches + '): ' + names + (left > 0 ? '. Склад заполнился, остаток остался в цехах' : ''));
    if (xp) ZC.addXp(xp);
    saveSoon();
    return total;
  }

  /* ---------------- orders ---------------- */

  function eligibleOrderTemplates(level) {
    return ORDERS.templates.filter(function (t) { return t.level <= level; });
  }

  function makeOrder(tpl, now) {
    const need = {};
    Object.keys(tpl.need).forEach(function (r) { need[r] = tpl.need[r]; });
    return {
      oid: 'o' + now.toString(36) + '_' + Math.floor(Math.random() * 1e6).toString(36),
      tid: tpl.id,
      need: need,
      createdAt: now,
      expiresAt: now + ORDERS.durationMs,
    };
  }

  function addRandomOrder(now) {
    const level = ZC.getLevel();
    const active = {};
    exp.orders.list.forEach(function (o) { active[o.tid] = 1; });
    const pool = eligibleOrderTemplates(level).filter(function (t) { return !active[t.id]; });
    if (!pool.length) return null;
    const tpl = pool[Math.floor(Math.random() * pool.length)];
    const o = makeOrder(tpl, now);
    exp.orders.list.push(o);
    return o;
  }

  function tickOrders(now, silent) {
    const list = exp.orders.list;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].expiresAt <= now) list.splice(i, 1);
    }
    if (exp.orders.nextAt === 0) {
      // First run of the expansion: give a couple of orders that fit the level.
      for (let i = 0; i < ORDERS.initial && list.length < ORDERS.maxActive; i++) addRandomOrder(now);
      exp.orders.nextAt = now + ORDERS.newEveryMs;
      return;
    }
    if (now >= exp.orders.nextAt) {
      exp.orders.nextAt = now + ORDERS.newEveryMs;
      if (list.length < ORDERS.maxActive) {
        const o = addRandomOrder(now);
        if (o && !silent) {
          const tpl = orderTemplate(o.tid);
          toast('Новый заказ: ' + tpl.title);
        }
      }
    }
  }

  function canFulfill(order) {
    if (!order || order.expiresAt <= ZCTime.now()) return false;
    return Object.keys(order.need).every(function (r) { return (exp.inv[r] || 0) >= order.need[r]; });
  }

  function orderReward(order) {
    const tpl = orderTemplate(order.tid);
    if (!tpl) return null;
    let money = tpl.money;
    if (mods.demand && mods.demand.mult > 1 && order.need[mods.demand.product]) {
      money = Math.round(money * mods.demand.mult);
    }
    return { money: money, xp: tpl.xp || 0, rep: tpl.rep || 0, mat: tpl.mat || null, matQty: tpl.matQty || 2, title: tpl.title };
  }

  // Material reward that does not fit is converted to coins, so nothing is lost.
  function grantResReward(res, qty) {
    const r = addRes(res, qty);
    let extra = '';
    if (r.added > 0) extra += ', ' + RESOURCES[res].name + ' ×' + r.added;
    if (r.left > 0) {
      const coins = r.left * RESOURCES[res].sell;
      ZC.addMoney(coins);
      extra += ' (+' + fmt(coins) + ' монет вместо ' + r.left + ' ' + RESOURCES[res].name + ': склад заполнен)';
    }
    return extra;
  }

  function fulfillOrder(oid) {
    const list = exp.orders.list;
    let index = -1;
    for (let i = 0; i < list.length; i++) if (list[i].oid === oid) { index = i; break; }
    if (index < 0) return false;
    const order = list[index];
    const now = ZCTime.now();
    if (order.expiresAt <= now) {
      list.splice(index, 1);
      toast('Заказ уже истёк');
      saveSoon();
      return false;
    }
    if (!canFulfill(order)) {
      const miss = Object.keys(order.need)
        .filter(function (r) { return (exp.inv[r] || 0) < order.need[r]; })
        .map(function (r) { return RESOURCES[r].name + ': нужно ' + order.need[r] + ', есть ' + (exp.inv[r] || 0); });
      toast('Не хватает: ' + miss.join('; '));
      return false;
    }
    const rw = orderReward(order);
    Object.keys(order.need).forEach(function (r) { takeRes(r, order.need[r]); });
    list.splice(index, 1);
    exp.counters.orders = (exp.counters.orders || 0) + 1;
    let extra = '';
    if (rw.mat) extra += grantResReward(rw.mat, rw.matQty);
    if (rw.rep) exp.rep += rw.rep;
    ZC.addMoney(rw.money);
    if (rw.xp) ZC.addXp(rw.xp);
    toast('Заказ выполнен: +' + fmt(rw.money) + ' монет, +' + rw.xp + ' XP' + (rw.rep ? ', +' + rw.rep + ' репутации' : '') + extra);
    recompute();
    saveSoon();
    return true;
  }

  /* ---------------- market ---------------- */

  function sellPrice(res) {
    const r = RESOURCES[res];
    if (!r) return 0;
    return Math.max(1, Math.round(r.sell * (MARKET.sellMult || 1) * (mods.marketMult || 1)));
  }

  function sellRes(res, qty) {
    const have = exp.inv[res] || 0;
    const n = qty === 'all' ? have : Math.min(have, Math.floor(qty));
    if (n <= 0) { toast('Нет товара для продажи'); return 0; }
    takeRes(res, n);
    const money = sellPrice(res) * n;
    exp.counters.sold = (exp.counters.sold || 0) + n;
    ZC.addMoney(money);
    toast('Продано: ' + RESOURCES[res].name + ' ×' + n + ' (+' + fmt(money) + ' монет)');
    saveSoon();
    return money;
  }

  function buyCost(res, qty) {
    const r = RESOURCES[res];
    if (!r || !r.buy) return 0;
    return Math.ceil(r.buy * (MARKET.buyMult || 1)) * qty;
  }

  function buyRes(res, qty) {
    const r = RESOURCES[res];
    if (!r || !r.buy) return false;
    const fit = maxFit(res, qty);
    if (fit <= 0) { toast('Склад заполнен: ' + r.name + ' не помещается'); return false; }
    const n = fit;
    const pay = buyCost(res, n);
    if (state.money < pay) { toast('Недостаточно денег: нужно ' + fmt(pay) + ' монет'); return false; }
    ZC.spendMoney(pay);
    addRes(res, n);
    toast('Куплено: ' + r.name + ' ×' + n + ' (−' + fmt(pay) + ' монет)' + (fit < qty ? '. Склад заполнился, куплено меньше' : ''));
    saveSoon();
    return true;
  }

  /* ---------------- quests ---------------- */

  function countTiles(key) {
    let c = 0;
    const tiles = state.tiles;
    for (let i = 0; i < tiles.length; i++) if (tiles[i] === key) c++;
    return c;
  }

  function questProgress(q) {
    switch (q.type) {
      case 'owned': return countTiles(q.key);
      case 'stat': return (ZC.getStats() && ZC.getStats()[q.key]) || 0;
      case 'harvested': return exp.counters.harvested[q.key] || 0;
      case 'collected': return exp.counters.collected[q.key] || 0;
      case 'collectedProd': return exp.counters.collectedProd || 0;
      case 'orders': return exp.counters.orders || 0;
      case 'whLevel': return exp.whLevel;
      case 'sold': return exp.counters.sold || 0;
      case 'fed': return exp.counters.fed || 0;
      default: return 0;
    }
  }

  // Up to 4 unclaimed quests that fit the city level, in config order.
  function visibleQuests() {
    const level = ZC.getLevel();
    const out = [];
    for (let i = 0; i < QUESTS.length && out.length < 4; i++) {
      const q = QUESTS[i];
      if (q.level > level || exp.quests.claimed[q.id]) continue;
      const progress = Math.min(q.goal, questProgress(q));
      out.push({ q: q, progress: progress, done: progress >= q.goal });
    }
    return out;
  }

  function claimQuest(id) {
    let q = null;
    for (let i = 0; i < QUESTS.length; i++) if (QUESTS[i].id === id) q = QUESTS[i];
    if (!q) return false;
    if (exp.quests.claimed[id]) { toast('Награда уже получена'); return false; }
    if (q.level > ZC.getLevel()) return false;
    if (questProgress(q) < q.goal) { toast('Задание ещё не выполнено'); return false; }
    exp.quests.claimed[id] = 1;
    const rw = q.reward || {};
    let extra = '';
    if (rw.money) ZC.addMoney(rw.money);
    if (rw.rep) exp.rep += rw.rep;
    if (rw.res) {
      Object.keys(rw.res).forEach(function (r) { extra += grantResReward(r, rw.res[r]); });
    }
    if (rw.xp) ZC.addXp(rw.xp);
    toast('Награда за задание «' + q.title + '»: +' + fmt(rw.money || 0) + ' монет, +' + (rw.xp || 0) + ' XP' + (rw.rep ? ', +' + rw.rep + ' репутации' : '') + extra);
    recompute();
    saveSoon();
    return true;
  }

  function notifyQuests() {
    if (!ZC) return;
    const list = visibleQuests();
    if (ui.questWarmup) {
      list.forEach(function (v) { if (v.done) ui.notified[v.q.id] = 1; });
      ui.questWarmup = false;
      return;
    }
    list.forEach(function (v) {
      if (v.done && !ui.notified[v.q.id]) {
        ui.notified[v.q.id] = 1;
        toast('Задание выполнено: ' + v.q.title + '. Награда ждёт в разделе «Город» → «Задания»');
      }
    });
  }

  /* ---------------- map tools: seeds and harvest ---------------- */

  function isSeedTool(id) { return typeof id === 'string' && id.indexOf('seed_') === 0 && !!CROPS[id.slice(5)]; }
  function seedCrop(id) { return id.slice(5); }
  function isTool(id) { return id === 'harvest' || isSeedTool(id); }

  function addSpecialCard(id, addCard) {
    if (id === 'harvest') {
      addCard('harvest', 'Сбор урожая', 'тяните', Sprites.icons.harvest, null);
      return;
    }
    if (isSeedTool(id)) {
      const crop = seedCrop(id);
      const c = CROPS[crop];
      if (!c) return;
      addCard(id, c.name, '', Sprites.crops[crop][3], c.seedCost, c.level > ZC.getLevel() ? c.level : 0);
    }
  }

  function hintFor(selected, category) {
    if (selected === 'harvest') return 'Сбор урожая: нажмите на готовое поле или проведите пальцем по полям';
    if (isSeedTool(selected)) {
      const c = CROPS[seedCrop(selected)];
      return c.name + ': нажмите или проведите по полю, чтобы посадить (семена ' + c.seedCost + '). Созревает ' + c.time;
    }
    if (!selected && category === 'agro') return 'Поле, семена, животные и сбор урожая. Животных кормят кормом';
    if (!selected && category === 'prod') return 'Постройте цех, затем нажмите на него, чтобы запустить производство';
    return '';
  }

  function onMapTap(gx, gy, cell, current, open, selected) {
    if (!exp) return false;
    if (isSeedTool(selected)) {
      if (!open) { toast('Закрытая территория: сначала купите участок'); return true; }
      if (current !== 'field') { toast('Семена сажают только на поле. Постройте поле во вкладке «Ферма»'); return true; }
      ui.seed = selected;
      const fi = fieldInfo(cell, ZCTime.now());
      if (fi && fi.ready) harvestField(cell, false);
      else if (fi) harvestField(cell, false); // shows "растёт: осталось ..."
      else plantCrop(cell, seedCrop(selected), false);
      return true;
    }
    if (selected === 'harvest') {
      if (!open) { toast('Закрытая территория'); return true; }
      if (current !== 'field') { toast('Урожай собирают с полей'); return true; }
      harvestField(cell, false);
      return true;
    }
    if (!selected && current) {
      if (current === 'field') {
        const fi = fieldInfo(cell, ZCTime.now());
        if (fi) { harvestField(cell, false); return true; }
        let crop = ui.seed && isSeedTool(ui.seed) ? seedCrop(ui.seed) : 'wheat';
        if (CROPS[crop].level > ZC.getLevel()) crop = 'wheat';
        plantCrop(cell, crop, false);
        return true;
      }
      if (ANIMALS[current] || isProdTile(current)) {
        if (window.ZCExtrasUI && ZCExtrasUI.openBuilding) ZCExtrasUI.openBuilding(cell);
        return true;
      }
    }
    return false;
  }

  function onDragCell(gx, gy) {
    if (!exp || !ZC) return;
    const cell = gy * N + gx;
    if (state.tiles[cell] !== 'field') return;
    const sel = ZC.getSelected();
    const now = ZCTime.now();
    const fi = fieldInfo(cell, now);
    if (isSeedTool(sel)) {
      if (fi && fi.ready) harvestField(cell, true);
      else if (!fi) plantCrop(cell, seedCrop(sel), true);
    } else if (sel === 'harvest') {
      if (fi && fi.ready) harvestField(cell, true);
    }
  }

  function onPointerDown() {
    const sel = ZC && ZC.getSelected();
    if (isSeedTool(sel)) { ui.seed = sel; return true; }
    return sel === 'harvest';
  }

  function onTilePlaced(cell, id) {
    if (!exp) return;
    if (ANIMALS[id]) exp.animals[cell] = { feed: 0, cycleEnd: 0, ready: 0 };
    else if (isProdTile(id)) exp.prod[cell] = { queue: [], current: null, ready: {}, xpPending: 0 };
  }

  function onTileRemoved(cell, current) {
    if (!exp) return;
    if (current === 'field') delete exp.fields[cell];
    if (ANIMALS[current]) delete exp.animals[cell];
    if (isProdTile(current)) delete exp.prod[cell];
  }

  /* ---------------- status for UI ---------------- */

  function statusSummary() {
    const now = ZCTime.now();
    const tiles = state.tiles;
    let readyFields = 0, growingFields = 0, emptyFields = 0, rottenFields = 0;
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i] !== 'field') continue;
      const fi = fieldInfo(i, now);
      if (!fi) emptyFields++;
      else if (fi.ready && fi.rot) rottenFields++;
      else if (fi.ready) readyFields++;
      else growingFields++;
    }
    let animalReady = 0, animalHungry = 0, animalBusy = 0, animalCount = 0;
    Object.keys(exp.animals).forEach(function (k) {
      const a = exp.animals[k];
      const def = ANIMALS[tiles[k]];
      if (!def || !a) return;
      animalCount++;
      if (a.ready > 0) animalReady += a.ready;
      if (a.feed < def.feed && !a.cycleEnd) animalHungry++;
      if (a.cycleEnd) animalBusy++;
    });
    let prodReady = 0, prodBusy = 0, prodCount = 0;
    Object.keys(exp.prod).forEach(function (k) {
      const p = exp.prod[k];
      if (!p) return;
      prodCount++;
      prodReady += prodReadyTotal(p);
      if (p.current) prodBusy++;
    });
    let ordersReady = 0;
    exp.orders.list.forEach(function (o) { if (canFulfill(o)) ordersReady++; });
    let questsDone = 0;
    visibleQuests().forEach(function (v) { if (v.done) questsDone++; });
    return {
      readyFields: readyFields, growingFields: growingFields, emptyFields: emptyFields, rottenFields: rottenFields,
      animalReady: animalReady, animalHungry: animalHungry, animalBusy: animalBusy, animalCount: animalCount,
      prodReady: prodReady, prodBusy: prodBusy, prodCount: prodCount,
      ordersReady: ordersReady, ordersCount: exp.orders.list.length, questsDone: questsDone,
    };
  }

  function hasAlert() {
    const s = statusSummary();
    const evOn = !!(exp && exp.events && exp.events.active);
    return s.readyFields > 0 || s.rottenFields > 0 || s.animalReady > 0 || s.prodReady > 0 || s.ordersReady > 0 || s.questsDone > 0 || evOn;
  }

  /* ---------------- lifecycle ---------------- */

  function onLoad(rawSave) {
    ZC = window.ZC;
    state = ZC.getState();
    exp = mergeExp(rawSave && rawSave.exp);
    savedAt = exp.lastSeen || 0;
    ui.seed = null;
    ui.notified = {};
    ui.offlineReport = null;
    syncTileStates();
  }

  function onChanged() {
    if (!exp || !state) return;
    syncTileStates();
    recompute();
  }

  function frame(now) {
    if (!exp) return;
    if (now - lastFrameAt < 400) return;
    lastFrameAt = now;
    tick();
    if (window.ZCExtrasUI && ZCExtrasUI.onTick) ZCExtrasUI.onTick();
  }

  function tick() {
    if (!exp || !state) return;
    const now = ZCTime.now();
    tickOrders(now, false);
    if (ZCExtrasCity && ZCExtrasCity.tick) ZCExtrasCity.tick(now);
    tickAnimals(now);
    tickProds(now);
    notifyQuests();
  }

  // Called once after the first computeStats of the game. Applies offline progress.
  function onReady() {
    const now = ZCTime.now();
    const elapsedRaw = savedAt ? Math.max(0, now - savedAt) : 0;
    const elapsed = Math.min(elapsedRaw, OFFLINE.maxMs);
    const report = {
      elapsed: elapsed, elapsedRaw: elapsedRaw,
      income: 0, upkeep: 0, net: 0, ticks: 0,
      cropsReady: {}, animalsReady: {}, prodReady: {},
      eventsEnded: [], eventRewards: [], orders: 0, residents: 0,
    };

    // timers: animals and production catch up through their timestamps
    Object.keys(exp.animals).forEach(function (k) { simulateAnimal(Number(k), now); });
    Object.keys(exp.prod).forEach(function (k) { tickProd(Number(k), now); });

    // orders: expire old ones, create initial orders on the first run
    const beforeOrders = exp.orders.list.length;
    tickOrders(now, true);
    report.orders = Math.max(0, exp.orders.list.length - beforeOrders);

    // events that ended while the game was closed
    if (ZCExtrasCity && ZCExtrasCity.offline) ZCExtrasCity.offline(now, report);

    // city income for the time away (capped by OFFLINE.maxMs)
    if (elapsed >= CONFIG.incomeIntervalMs) {
      const st = ZC.getStats();
      const ticks = Math.floor(elapsed / CONFIG.incomeIntervalMs);
      report.ticks = ticks;
      report.income = (st.income || 0) * ticks;
      report.upkeep = (st.upkeep || 0) * ticks;
      report.net = (st.net || 0) * ticks;
      if (report.net) ZC.addMoney(report.net);
    }

    // what is waiting now
    Object.keys(exp.fields).forEach(function (k) {
      const fi = fieldInfo(Number(k), now);
      if (fi && fi.ready) report.cropsReady[fi.crop] = (report.cropsReady[fi.crop] || 0) + 1;
    });
    Object.keys(exp.animals).forEach(function (k) {
      const a = exp.animals[k];
      const d = ANIMALS[state.tiles[k]];
      if (a && d && a.ready > 0) report.animalsReady[d.product] = (report.animalsReady[d.product] || 0) + a.ready;
    });
    Object.keys(exp.prod).forEach(function (k) {
      const p = exp.prod[k];
      if (!p) return;
      Object.keys(p.ready).forEach(function (r) { report.prodReady[r] = (report.prodReady[r] || 0) + p.ready[r]; });
    });
    report.residents = (ZC.getStats() && ZC.getStats().pop) || 0;

    ui.offlineReport = elapsedRaw >= OFFLINE.minShowMs ? report : null;
    ui.questWarmup = true;
    exp.lastSeen = now;
    if (elapsedRaw >= 1000 && ZC.saveNow) ZC.saveNow();
  }

  function save() {
    if (!exp) return null;
    exp.lastSeen = ZCTime.now();
    return exp;
  }

  function popMult() { return mods && Number.isFinite(mods.popMult) ? mods.popMult : 1; }
  function incomeMult() { return mods && Number.isFinite(mods.incomeMult) ? mods.incomeMult : 1; }

  return {
    // lifecycle and hooks
    onLoad: onLoad, onChanged: onChanged, onReady: onReady, frame: frame, tick: tick, save: save,
    onMapTap: onMapTap, onDragCell: onDragCell, onPointerDown: onPointerDown,
    onTilePlaced: onTilePlaced, onTileRemoved: onTileRemoved,
    isTool: isTool, addSpecialCard: addSpecialCard, hintFor: hintFor,
    popMult: popMult, incomeMult: incomeMult,
    // data
    getExp: function () { return exp; },
    getMods: function () { return mods; },
    getUi: function () { return ui; },
    getTime: function () { return savedAt; },
    // inventory
    invCount: invCount, invUsed: invUsed, invCap: whCap, invFree: invFree, maxFit: maxFit,
    addRes: addRes, takeRes: takeRes, addResToast: addResToast,
    upgradeInfo: upgradeInfo, upgradeBlockReason: upgradeBlockReason, upgradeWarehouse: upgradeWarehouse,
    // farm
    fieldInfo: fieldInfo, plantCrop: plantCrop, harvestField: harvestField, harvestAll: harvestAll,
    isSeedTool: isSeedTool, seedCrop: seedCrop,
    // animals
    simulateAnimal: simulateAnimal, feedBuilding: feedBuilding, feedAll: feedAll,
    collectAnimal: collectAnimal, collectAllAnimals: collectAllAnimals,
    // production
    isProdTile: isProdTile, prodRecipesFor: prodRecipesFor, tickProd: tickProd, prodReadyTotal: prodReadyTotal,
    haveInputs: haveInputs, queueRecipe: queueRecipe, removeQueued: removeQueued,
    collectProd: collectProd, collectAllProd: collectAllProd,
    // trade, orders, quests
    orderTemplate: orderTemplate, eventTemplate: eventTemplate,
    canFulfill: canFulfill, orderReward: orderReward, fulfillOrder: fulfillOrder,
    sellPrice: sellPrice, sellRes: sellRes, buyCost: buyCost, buyRes: buyRes,
    visibleQuests: visibleQuests, questProgress: questProgress, claimQuest: claimQuest,
    // status
    statusSummary: statusSummary, hasAlert: hasAlert,
    fmt: fmt, fmtTime: fmtTime,
  };
})();
