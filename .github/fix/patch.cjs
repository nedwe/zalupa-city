'use strict';
const fs = require('fs');
function edit(file, pairs) {
  let s = fs.readFileSync(file, 'utf8');
  for (const [a, b] of pairs) {
    if (!s.includes(a)) throw new Error('not found in ' + file + ': ' + a.slice(0, 70));
    s = s.replace(a, () => b);
  }
  fs.writeFileSync(file, s);
}

edit('js/config-exp.js', [
  [`  // ecoScore = 100 - air*.. - water*.. - noise*.. + green*..
  score: { air: 0.5, water: 0.4, noise: 0.4, green: 0.25 },
};`,
   `  // ecoScore = 100 - air*.. - water*.. - noise*.. + green*..
  score: { air: 0.5, water: 0.4, noise: 0.4, green: 0.25 },
  // Bad ecology hurts crops. goodScore: at or above this score crops grow as usual.
  // slowMax: growth time increase at eco score 0 (+60%). rotMax: chance that a
  // ripe harvest is rotten at eco score 0 (35%).
  crops: { goodScore: 60, slowMax: 0.6, rotMax: 0.35 },
};`],
]);

edit('js/extras-city.js', [
  [`    mods.eventIncomeMult = evIncome;
    mods.marketMult = market;
    mods.harvestBonus = harvestBonus;
    mods.growMult = grow;
    mods.demand = demand;`,
   `    mods.eventIncomeMult = evIncome;
    mods.marketMult = market;
    mods.harvestBonus = harvestBonus;
    // Bad ecology slows crops and may rot the harvest.
    const CE = ECOLOGY.crops;
    const badEco = CE ? clamp((CE.goodScore - eco.score) / CE.goodScore, 0, 1) : 0;
    const ecoGrow = 1 + badEco * (CE ? CE.slowMax : 0);
    mods.growMult = grow * ecoGrow;
    mods.ecoGrowMult = ecoGrow;
    mods.ecoRotChance = badEco * (CE ? CE.rotMax : 0);
    mods.demand = demand;`],
  [`            const arr = crops[fi.crop];
            if (arr && arr[fi.stage]) {
              const bob = fi.ready && !reducedMotion ? Math.round(Math.sin((time + cell * 37) / 260)) : 0;
              ctx.drawImage(arr[fi.stage], x, y + bob);
            }
            if (fi.ready) {
              const sy = y + 2 + (reducedMotion ? 0 : Math.round(Math.sin((time + cell * 53) / 240)));
              ctx.fillStyle = '#fff3a8';
              ctx.fillRect(x + 26, sy, 3, 3);
              ctx.fillStyle = '#fffdf0';
              ctx.fillRect(x + 27, sy + 1, 1, 1);
            }`,
   `            const arr = crops[fi.crop];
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
            }`],
]);

edit('js/extras-core.js', [
  [`    incomeMult: 1, popMult: 1, marketMult: 1, harvestBonus: 0, growMult: 1, demand: null,
    happiness: 50, attractiveness: 0,`,
   `    incomeMult: 1, popMult: 1, marketMult: 1, harvestBonus: 0, growMult: 1, demand: null,
    ecoGrowMult: 1, ecoRotChance: 0,
    happiness: 50, attractiveness: 0,`],
  [`        d.fields[c] = { crop: f.crop, plantedAt: plantedAt, needMs: Math.max(1000, needMs) };`,
   `        const baseMs = Math.max(1000, num(f.baseMs, needMs));
        d.fields[c] = { crop: f.crop, plantedAt: plantedAt, needMs: Math.max(1000, needMs), baseMs: baseMs };
        if (typeof f.rot === 'boolean') d.fields[c].rot = f.rot;`],
  [`  function fieldInfo(cell, now) {
    const f = exp.fields[cell];
    if (!f) return null;
    const c = CROPS[f.crop];
    if (!c) return null;
    now = now || ZCTime.now();
    const endAt = f.plantedAt + f.needMs;
    const leftMs = Math.max(0, endAt - now);
    const ready = leftMs <= 0;
    const progress = clamp((now - f.plantedAt) / f.needMs, 0, 1);
    const stage = ready ? 3 : Math.min(2, Math.floor(progress * 3));
    return { crop: f.crop, plantedAt: f.plantedAt, needMs: f.needMs, endAt: endAt, leftMs: leftMs, ready: ready, progress: progress, stage: stage, def: c };
  }`,
   `  function fieldInfo(cell, now) {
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
  }`],
  [`    const gm = mods.growMult && mods.growMult > 0 ? mods.growMult : 1;
    exp.fields[cell] = { crop: crop, plantedAt: now, needMs: Math.max(1000, Math.round(c.growMs * gm)) };`,
   `    const gm = mods.growMult && mods.growMult > 0 ? mods.growMult : 1;
    exp.fields[cell] = { crop: crop, plantedAt: now, baseMs: c.growMs, needMs: Math.max(1000, Math.round(c.growMs * gm)) };`],
  [`  // Moves a ready harvest into the warehouse. Returns null if not ready.
  function harvestCore(cell, now) {
    const fi = fieldInfo(cell, now);
    if (!fi || !fi.ready) return null;
    const c = fi.def;
    const qty = c.yield + (mods.harvestBonus || 0);`,
   `  // Moves a ready harvest into the warehouse. Returns null if not ready.
  // A rotten harvest (bad ecology) clears the field and gives nothing.
  function harvestCore(cell, now) {
    const fi = fieldInfo(cell, now);
    if (!fi || !fi.ready) return null;
    const c = fi.def;
    if (fi.rot) {
      delete exp.fields[cell];
      return { added: 0, left: 0, res: fi.crop, xp: 0, crop: fi.crop, rotten: true, name: c.name };
    }
    const qty = c.yield + (mods.harvestBonus || 0);`],
  [`    const r = harvestCore(cell, now);
    if (!r || r.full) {
      toast('Склад заполнен: урожай ' + fi.def.name + ' не помещается. Продайте товар или улучшите склад.');
      return 0;
    }`,
   `    const r = harvestCore(cell, now);
    if (r && r.rotten) {
      if (!silent) toast('Урожай сгнил: ' + fi.def.name + '. Плохая экология. Помогают деревья, парки, поля и очистные сооружения');
      saveSoon();
      return 0;
    }
    if (!r || r.full) {
      toast('Склад заполнен: урожай ' + fi.def.name + ' не помещается. Продайте товар или улучшите склад.');
      return 0;
    }`],
  [`  function harvestAll() {
    const now = ZCTime.now();
    let total = 0, xp = 0, left = 0, count = 0;
    const by = {};
    Object.keys(exp.fields).forEach(function (k) {
      const r = harvestCore(Number(k), now);
      if (!r) return;
      if (r.added > 0) { total += r.added; xp += r.xp; count++; by[r.res] = (by[r.res] || 0) + r.added; }
      left += r.left;
    });
    if (!count) {
      toast(left > 0 ? 'Склад заполнен: урожай не помещается' : 'Нет готового урожая');
      return 0;
    }
    const names = Object.keys(by).map(function (r) { return RESOURCES[r].name + ' ×' + by[r]; }).join(', ');
    toast('Собрано (' + count + '): ' + names + (left > 0 ? '. Склад заполнился, часть урожая осталась на полях' : ''));
    if (xp) ZC.addXp(xp);
    saveSoon();
    return total;
  }`,
   `  function harvestAll() {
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
  }`],
  [`    let readyFields = 0, growingFields = 0, emptyFields = 0;
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i] !== 'field') continue;
      const fi = fieldInfo(i, now);
      if (!fi) emptyFields++;
      else if (fi.ready) readyFields++;
      else growingFields++;
    }`,
   `    let readyFields = 0, growingFields = 0, emptyFields = 0, rottenFields = 0;
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i] !== 'field') continue;
      const fi = fieldInfo(i, now);
      if (!fi) emptyFields++;
      else if (fi.ready && fi.rot) rottenFields++;
      else if (fi.ready) readyFields++;
      else growingFields++;
    }`],
  [`      readyFields: readyFields, growingFields: growingFields, emptyFields: emptyFields,
      animalReady: animalReady,`,
   `      readyFields: readyFields, growingFields: growingFields, emptyFields: emptyFields, rottenFields: rottenFields,
      animalReady: animalReady,`],
  [`    return s.readyFields > 0 || s.animalReady > 0 || s.prodReady > 0 || s.ordersReady > 0 || s.questsDone > 0 || evOn;`,
   `    return s.readyFields > 0 || s.rottenFields > 0 || s.animalReady > 0 || s.prodReady > 0 || s.ordersReady > 0 || s.questsDone > 0 || evOn;`],
]);

edit('js/extras-ui.js', [
  [`    h += '<div class="hx-card">' +
      '<div class="hx-head"><span class="hx-name">Поля и урожай</span><span class="hx-pill">готово: ' + st.readyFields + '</span></div>' +
      '<div class="hx-sub">Растёт: ' + st.growingFields + ' · готово к сбору: ' + st.readyFields + ' · пустых: ' + st.emptyFields + '. Выберите семена во вкладке «Ферма» внизу и нажмите на поле или проведите пальцем по нескольким полям.</div>' +
      '<div class="hx-actions">' +
        '<button type="button" class="hx-btn small" data-act="build-tool:field">Построить поле (15)</button>' +
        '<button type="button" class="hx-btn small gold" data-act="harvest-all"' + (st.readyFields ? '' : ' disabled') + '>Собрать всё готовое</button>' +
      '</div></div>';`,
   `    const modsF = Ext.getMods();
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
      '</div></div>';`],
  [`Заводы, электростанция, цеха, животноводство и дороги загрязняют город. Деревья, парки, поля и очистные сооружения улучшают экологию. Строить промышленность рядом с жильём не запрещено — просто следите за последствиями.</div></div>';`,
   `Заводы, электростанция, цеха, животноводство и дороги загрязняют город. Деревья, парки, поля, делянка и очистные сооружения улучшают экологию. Строить промышленность рядом с жильём не запрещено — просто следите за последствиями. Если экология плохая (ниже 60 баллов), урожай растёт медленнее и может сгнить: чем хуже экология, тем сильнее.</div></div>';`],
]);

console.log('patch applied');
