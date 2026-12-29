/* Zalupa City — city expansion: ecology, happiness, random events and the
 * day and night cycle. Loaded after js/extras-core.js; extends window.ZCExtras.
 */
'use strict';

(function () {
  const Ext = window.ZCExtras;
  if (!Ext) return;
  window.ZCExtrasCity = Ext;
  const N = CONFIG.mapSize;
  const T = CONFIG.tileSize;
  const Sprites = window.Sprites;
  const fmt = Ext.fmt;
  const mods = Ext.getMods();

  let reducedMotion = false;
  try {
    reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.addEventListener) mq.addEventListener('change', function (ev) { reducedMotion = !!ev.matches; });
  } catch (err) {
    // no matchMedia support: animations stay on
  }

  let timeOffset = 0; // debug and test helper: shifts the day/night clock only
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function nowMs() { return (window.ZCTime ? ZCTime.now() : Date.now()) + timeOffset; }
  function setTimeOffset(ms) { timeOffset = Number(ms) || 0; }

  function dayNightOn() {
    const exp = Ext.getExp();
    return !exp || !exp.settings || exp.settings.dayNight !== false;
  }

  function setDayNight(on) {
    const exp = Ext.getExp();
    if (!exp) return;
    exp.settings.dayNight = !!on;
    if (window.ZC) ZC.scheduleSave();
  }

  /* ---------------- day and night ---------------- */

  function dayInfo(now) {
    const dn = DAY_NIGHT;
    const phase = (((now % dn.cycleMs) + dn.cycleMs) % dn.cycleMs) / dn.cycleMs;
    const t = dn.transition;
    let night = 0, warm = 0, label = 'День';
    if (phase < 0.42) {
      night = 0; warm = 0; label = 'День';
    } else if (phase < 0.42 + t) {
      const p = (phase - 0.42) / t;
      night = p; warm = 1 - Math.abs(p * 2 - 1); label = 'Вечер';
    } else if (phase < 0.88) {
      night = 1; label = 'Ночь';
    } else {
      const p = (phase - 0.88) / Math.max(0.0001, 1 - 0.88);
      night = 1 - p; warm = 1 - Math.abs(p * 2 - 1); label = 'Утро';
    }
    return { phase: phase, night: clamp(night, 0, 1), warm: clamp(warm, 0, 1), label: label };
  }

  /* ---------------- ecology and happiness ---------------- */

  function shareNear(houses, near, radius) {
    const n = houses.length / 2;
    if (!n || near.length < 2) return 0;
    let hit = 0;
    for (let h = 0; h < n; h++) {
      const hx = houses[h * 2], hy = houses[h * 2 + 1];
      for (let k = 0; k < near.length; k += 2) {
        if (Math.abs(hx - near[k]) <= radius && Math.abs(hy - near[k + 1]) <= radius) { hit++; break; }
      }
    }
    return hit / n;
  }

  function activeEvent() {
    const exp = Ext.getExp();
    if (!exp || !exp.events || !exp.events.active) return null;
    const tpl = Ext.eventTemplate(exp.events.active.id);
    if (!tpl) return null;
    return { active: exp.events.active, tpl: tpl };
  }

  // Aggregate model: one pass over the map rebuilds all modifiers.
  function recomputeMods() {
    const exp = Ext.getExp();
    const zc = window.ZC;
    if (!exp || !zc) return;
    const tiles = zc.getState().tiles;
    const eco = { air: 0, water: 0, noise: 0, green: 0, score: 100 };
    const comp = { housing: 0, jobs: 0, health: 0, fun: 0, services: 0, eco: 0 };
    let emAir = 0, emWater = 0, emNoise = 0, clAir = 0, clWater = 0, clNoise = 0;
    let greenPts = 0, pop = 0, jobs = 0;
    const houses = [], hosp = [], fun = [], serv = [];
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (!t) continue;
      const x = i % N;
      const y = (i - x) / N;
      const e = ECOLOGY.emissions[t];
      if (e) { emAir += e.air || 0; emWater += e.water || 0; emNoise += e.noise || 0; }
      const c = ECOLOGY.cleaning[t];
      if (c) { clAir += c.air || 0; clWater += c.water || 0; clNoise += c.noise || 0; }
      const g = ECOLOGY.green[t];
      if (g) greenPts += g;
      const b = BUILDINGS[t];
      if (b) { pop += b.pop || 0; jobs += b.jobs || 0; }
      if (t === 'house' || t === 'apartment') houses.push(x, y);
      else if (t === 'hospital') hosp.push(x, y);
      else if (t === 'park' || t === 'cafe') fun.push(x, y);
      else if (t === 'shop' || t === 'school' || t === 'police' || t === 'fire') serv.push(x, y);
    }
    const green = clamp(Math.round(greenPts * ECOLOGY.greenScale), 0, 100);
    const div = 1 + Math.min(greenPts, 120) * ECOLOGY.greenDivisor;
    eco.green = green;
    eco.air = clamp(Math.round(Math.max(0, emAir - clAir) * ECOLOGY.scale.air / div), 0, 100);
    eco.water = clamp(Math.round(Math.max(0, emWater - clWater) * ECOLOGY.scale.water / div), 0, 100);
    eco.noise = clamp(Math.round(Math.max(0, emNoise - clNoise) * ECOLOGY.scale.noise / div), 0, 100);
    eco.score = clamp(Math.round(
      HAPPINESS.ecoScoreBase - eco.air * ECOLOGY.score.air - eco.water * ECOLOGY.score.water -
      eco.noise * ECOLOGY.score.noise + eco.green * ECOLOGY.score.green
    ), 0, 100);

    const W = HAPPINESS.weights;
    if (pop > 0) {
      comp.housing = W.housing;
      comp.jobs = W.jobs * (jobs > 0 ? Math.min(1, jobs / pop) : 0);
      comp.health = W.health * shareNear(houses, hosp, HAPPINESS.radii.health);
      comp.fun = W.fun * shareNear(houses, fun, HAPPINESS.radii.fun);
      comp.services = W.services * shareNear(houses, serv, HAPPINESS.radii.services);
    }
    comp.eco = W.eco * eco.score / 100;
    let happiness = comp.housing + comp.jobs + comp.health + comp.fun + comp.services + comp.eco;

    let evIncome = 1, market = 1, harvestBonus = 0, grow = 1, demand = null, evHappy = 0;
    const ae = activeEvent();
    if (ae) {
      const ef = ae.tpl.effect || {};
      if (ef.happiness) evHappy += ef.happiness;
      if (ef.incomeMult) evIncome *= ef.incomeMult;
      if (ef.marketMult) market *= ef.marketMult;
      if (ef.harvestBonus) harvestBonus += ef.harvestBonus;
      if (ef.growMult) grow *= ef.growMult;
      if (ef.demandMult) demand = { product: ae.active.product, mult: ef.demandMult };
    }
    happiness = clamp(Math.round(happiness + evHappy), 0, 100);
    const attractiveness = clamp(Math.round(happiness * 0.7 + green * 0.3 + (exp.rep || 0) * 2), 0, 100);

    mods.eco = eco;
    mods.components = comp;
    mods.eventHappiness = evHappy;
    mods.happiness = happiness;
    mods.attractiveness = attractiveness;
    mods.eventIncomeMult = evIncome;
    mods.marketMult = market;
    mods.harvestBonus = harvestBonus;
    // Bad ecology slows crops and may rot the harvest.
    const CE = ECOLOGY.crops;
    const badEco = CE ? clamp((CE.goodScore - eco.score) / CE.goodScore, 0, 1) : 0;
    const ecoGrow = 1 + badEco * (CE ? CE.slowMax : 0);
    mods.growMult = grow * ecoGrow;
    mods.ecoGrowMult = ecoGrow;
    mods.ecoRotChance = badEco * (CE ? CE.rotMax : 0);
    mods.demand = demand;
    mods.incomeMult = clamp((1 + (happiness - 50) * HAPPINESS.incomePerPoint) * evIncome, 0.5, 1.6);
    mods.popMult = clamp(1 + (happiness - 50) * HAPPINESS.popPerPoint, 0.7, 1.3);
  }
  Ext.recomputeMods = recomputeMods;

  /* ---------------- random events ---------------- */

  function descText(tpl, active) {
    if (tpl.id === 'demand' && active.product && RESOURCES[active.product]) {
      return tpl.desc.replace('{product}', RESOURCES[active.product].name.toLowerCase());
    }
    return tpl.desc;
  }

  function hasTile(tiles, type) {
    for (let i = 0; i < tiles.length; i++) if (tiles[i] === type) return true;
    return false;
  }

  function canStartEvent(tpl, level, tiles) {
    if (tpl.level > level) return false;
    if (tpl.require && tpl.require.tile && !hasTile(tiles, tpl.require.tile)) return false;
    return true;
  }

  function pickDemandProduct(level) {
    const pool = EVENTS.demandProducts.filter(function (p) { return (EVENTS.demandLevels[p] || 1) <= level; });
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : 'wheat';
  }

  function startActive(now, tpl, product, silent) {
    const exp = Ext.getExp();
    const zc = window.ZC;
    let dur = tpl.durationMs;
    if (tpl.shorten && tpl.shorten.tile && hasTile(zc.getState().tiles, tpl.shorten.tile)) dur = Math.round(dur * (tpl.shorten.mult || 0.5));
    const active = { id: tpl.id, startedAt: now, endsAt: now + dur, product: product || null };
    if (tpl.effect && tpl.effect.demandMult && !active.product) active.product = pickDemandProduct(zc.getLevel());
    exp.events.active = active;
    recomputeMods();
    if (!silent) {
      zc.showToast('Событие: ' + tpl.name + '. ' + descText(tpl, active));
      zc.scheduleSave();
    }
    return active;
  }

  function startEvent(now, silent) {
    const zc = window.ZC;
    const level = zc.getLevel();
    const tiles = zc.getState().tiles;
    const pool = EVENTS.templates.filter(function (t) { return canStartEvent(t, level, tiles); });
    if (!pool.length) return null;
    const tpl = pool[Math.floor(Math.random() * pool.length)];
    return startActive(now, tpl, null, silent);
  }

  function finishEvent(active, now, report) {
    const exp = Ext.getExp();
    const zc = window.ZC;
    const tpl = Ext.eventTemplate(active.id);
    exp.events.lastEndAt = active.endsAt || now;
    exp.events.active = null;
    if (tpl && tpl.reward) {
      if (tpl.reward.money) zc.addMoney(tpl.reward.money);
      if (tpl.reward.xp) zc.addXp(tpl.reward.xp);
      if (report) report.eventRewards.push({ name: tpl.name, money: tpl.reward.money || 0, xp: tpl.reward.xp || 0 });
    }
    if (report) report.eventsEnded.push(tpl ? tpl.name : active.id);
    return tpl;
  }

  // Event timers while the game is running. At most one event is active.
  function tick(now) {
    const exp = Ext.getExp();
    const zc = window.ZC;
    if (!exp || !zc) return;
    const ev = exp.events;
    let changed = false;
    if (ev.active && now >= ev.active.endsAt) {
      const tpl = finishEvent(ev.active, now, null);
      let reward = '';
      if (tpl && tpl.reward) {
        const parts = [];
        if (tpl.reward.money) parts.push('+' + fmt(tpl.reward.money) + ' монет');
        if (tpl.reward.xp) parts.push('+' + tpl.reward.xp + ' XP');
        if (parts.length) reward = ' (' + parts.join(', ') + ')';
      }
      zc.showToast('Событие завершилось: ' + (tpl ? tpl.name : '') + reward);
      changed = true;
    }
    if (!ev.active) {
      if (!ev.nextCheckAt) ev.nextCheckAt = now + EVENTS.firstDelayMs;
      if (!ev.lastEndAt) ev.lastEndAt = now - EVENTS.minGapMs;
      if (now >= ev.nextCheckAt) {
        ev.nextCheckAt = now + Math.round(EVENTS.checkMs * (0.75 + Math.random() * 0.5));
        const gapOk = now - ev.lastEndAt >= EVENTS.minGapMs;
        if (gapOk && Math.random() < EVENTS.chance) {
          if (startEvent(now, false)) changed = true;
        }
      }
    }
    if (changed) {
      recomputeMods();
      if (typeof zc.recalc === 'function') zc.recalc();
      else zc.scheduleSave();
    }
  }

  // Events that ended while the game was closed; no new events start offline.
  function offline(now, report) {
    const exp = Ext.getExp();
    const ev = exp.events;
    if (ev.active && now >= ev.active.endsAt) {
      finishEvent(ev.active, now, report);
    }
    if (!ev.nextCheckAt || ev.nextCheckAt < now) ev.nextCheckAt = now + EVENTS.firstDelayMs;
    if (!ev.lastEndAt) ev.lastEndAt = now - EVENTS.minGapMs;
    if (ev.active && ev.active.endsAt > now + EVENTS.templates.length * 3600000) {
      // broken timestamp: drop the event instead of freezing it forever
      ev.active = null;
    }
    recomputeMods();
  }

  /* ---------------- drawing on the map ---------------- */

  const ANIMAL_SPOTS = {
    chicken: [[4, 18], [15, 21], [21, 14]],
    cow: [[3, 15], [15, 16]],
    pig: [[4, 17], [16, 18]],
    sheep: [[3, 16], [16, 17]],
  };

  // Lit windows of every building at night (pixel offsets inside a 32x32 tile).
  const LIGHT_WINDOWS = {
    house: [[9, 16, 4, 4], [19, 16, 4, 4]],
    apartment: [[7, 15, 5, 4], [14, 15, 5, 4], [21, 15, 5, 4], [7, 20, 5, 4], [14, 20, 5, 4], [21, 20, 5, 4]],
    shop: [[8, 18, 5, 4], [18, 18, 5, 4]],
    cafe: [[8, 18, 5, 4], [18, 18, 5, 4]],
    school: [[8, 18, 5, 4], [18, 18, 5, 4]],
    hospital: [[8, 18, 5, 4], [18, 18, 5, 4]],
    factory: [[16, 20, 3, 3], [22, 20, 3, 3]],
    bakery: [[7, 20, 4, 4], [20, 20, 4, 4]],
    dairy: [[8, 17, 3, 3], [14, 17, 3, 3]],
    textile: [[7, 18, 3, 3], [15, 18, 3, 3], [23, 18, 3, 3]],
    mill: [[15, 16, 3, 3]],
    sawmill: [[10, 22, 3, 3]],
    treatment: [[7, 12, 3, 3]],
    police: [[6, 16, 3, 3], [12, 16, 3, 3], [18, 16, 3, 3], [24, 16, 3, 3]],
    fire: [[7, 18, 6, 3], [19, 18, 6, 3]],
    coop: [[8, 15, 2, 2]],
    cowshed: [[22, 21, 4, 3]],
    sheepfold: [[8, 15, 2, 2]],
    powerplant: [[10, 20, 4, 3], [18, 20, 4, 3]],
  };

  function drawBar(ctx, x, y, w, p, col) {
    p = clamp(p, 0, 1);
    ctx.fillStyle = 'rgba(20, 14, 9, 0.85)';
    ctx.fillRect(x - 1, y - 1, w + 2, 5);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, Math.max(1, Math.round(w * p)), 3);
  }

  function drawMark(ctx, x, y, col) {
    ctx.fillStyle = '#140f0b';
    ctx.fillRect(x - 1, y - 1, 7, 7);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, 5, 5);
    ctx.fillStyle = '#fff8d8';
    ctx.fillRect(x + 1, y + 1, 1, 1);
  }

  function drawLights(ctx, t, x, y, night, cell, now) {
    const w = LIGHT_WINDOWS[t];
    if (!w) return;
    const flick = reducedMotion ? 1 : (0.85 + 0.15 * Math.sin((now + cell * 97) / 700));
    const a = clamp(night * 0.9 * flick, 0, 0.92).toFixed(2);
    ctx.fillStyle = 'rgba(255, 214, 110, ' + a + ')';
    for (let i = 0; i < w.length; i++) ctx.fillRect(x + w[i][0], y + w[i][1], w[i][2], w[i][3]);
  }

  // Called inside the world transform: crops, animals, work bars and night lights.
  function drawWorld(ctx, time, gx0, gy0, gx1, gy1) {
    const exp = Ext.getExp();
    const zc = window.ZC;
    if (!exp || !zc) return;
    const tiles = zc.getState().tiles;
    const now = nowMs();
    const night = dayNightOn() ? dayInfo(now).night : 0;
    const crops = Sprites.crops || {};
    const animals = Sprites.animals || {};

    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const cell = gy * N + gx;
        const t = tiles[cell];
        if (!t) continue;
        const x = gx * T, y = gy * T;

        if (t === 'field') {
          const fi = Ext.fieldInfo(cell, now);
          if (fi) {
            const arr = crops[fi.crop];
            if (arr && arr[fi.stage]) {
              const bob = fi.ready && !fi.rot && !reducedMotion ? Math.round(Math.sin((time + cell * 37) / 260)) : 0;
              ctx.drawImage(arr[fi.stage], x, y + bob);
            }
            if (fi.ready && fi.rot) {
              // rotten harvest: brown wilted crop and a dark mark
              ctx.fillStyle = 'rgba(74, 48, 24, 0.55)';
              ctx.fillRect(x, y, T, T);
              drawMark(ctx, x + 25, y + 3, '#8a6a3a');
            } else if (fi.ready) {
              const sy = y + 2 + (reducedMotion ? 0 : Math.round(Math.sin((time + cell * 53) / 240)));
              ctx.fillStyle = '#fff3a8';
              ctx.fillRect(x + 26, sy, 3, 3);
              ctx.fillStyle = '#fffdf0';
              ctx.fillRect(x + 27, sy + 1, 1, 1);
            }
          }
        } else if (ANIMALS[t]) {
          const def = ANIMALS[t];
          const a = exp.animals[cell];
          const sp = animals[def.animal];
          if (a && sp) {
            const spots = ANIMAL_SPOTS[def.animal] || [[5, 16], [16, 17]];
            const n = Math.min(def.count, spots.length);
            for (let k = 0; k < n; k++) {
              const bob = reducedMotion ? 0 : Math.round(Math.sin((time + cell * 29 + k * 90) / 320));
              const step = reducedMotion ? 0 : (Math.sin((time + cell * 17 + k * 41) / 900) > 0.5 ? 1 : 0);
              ctx.drawImage(sp, x + spots[k][0] + step, y + spots[k][1] + bob);
            }
            if (a.cycleEnd) {
              const left = Math.max(0, a.cycleEnd - now);
              drawBar(ctx, x + 5, y + 28, 22, 1 - left / def.cycleMs, '#8fe08f');
            } else if (a.feed < def.feed && a.ready + def.yield <= def.readyCap) {
              drawMark(ctx, x + 25, y + 3, '#ff8a6a');
            }
            if (a.ready > 0) drawMark(ctx, x + 3, y + 3, '#ffe27a');
          }
        } else if (Ext.isProdTile(t)) {
          const p = exp.prod[cell];
          if (p) {
            if (p.current && RECIPES[p.current.r]) {
              const rec = RECIPES[p.current.r];
              const left = Math.max(0, p.current.endAt - now);
              drawBar(ctx, x + 5, y + 28, 22, 1 - left / rec.timeMs, '#8fd3ff');
            }
            if (Ext.prodReadyTotal(p) > 0) drawMark(ctx, x + 25, y + 3, '#ffe27a');
            else if (!p.current && p.queue.length) drawMark(ctx, x + 25, y + 3, '#ff8a6a');
          }
        }

        if (night > 0.15) drawLights(ctx, t, x, y, night, cell, now);
      }
    }
  }

  // Full-screen day and night tint, drawn after the world transform is restored.
  function drawScreen(ctx, view) {
    const exp = Ext.getExp();
    if (!exp || !dayNightOn()) return;
    const di = dayInfo(nowMs());
    if (di.night > 0.01) {
      ctx.fillStyle = 'rgba(10, 18, 52, ' + (DAY_NIGHT.nightAlpha * di.night).toFixed(3) + ')';
      ctx.fillRect(0, 0, view.w, view.h);
    }
    if (di.warm > 0.01) {
      ctx.fillStyle = 'rgba(255, 130, 50, ' + (DAY_NIGHT.duskAlpha * di.warm).toFixed(3) + ')';
      ctx.fillRect(0, 0, view.w, view.h);
    }
  }

  // Debug / test helper: starts an event by id immediately.
  function startEventById(id, product) {
    const tpl = Ext.eventTemplate(id);
    const exp = Ext.getExp();
    if (!tpl || !exp) return null;
    return startActive(nowMs(), tpl, product || null, true);
  }

  Ext.tick = tick;
  Ext.offline = offline;
  Ext.eventDesc = descText;
  Ext.drawWorld = drawWorld;
  Ext.drawScreen = drawScreen;
  Ext.dayInfo = dayInfo;
  Ext.dayNightOn = dayNightOn;
  Ext.setDayNight = setDayNight;
  Ext.startEventById = startEventById;
  Ext.setTimeOffset = setTimeOffset;
  Ext.isReducedMotion = function () { return reducedMotion; };
})();
