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

edit('js/config.js', [
  [`  sawmill: { id: 'sawmill', name: 'Лесопилка', cost: 620, income: 6, upkeep: 5, pop: 0, jobs: 5, level: 4, xp: 30, desc: 'Лесопилка: древесина → доски. Нажмите на здание, чтобы управлять' },`,
   `  forest: { id: 'forest', name: 'Делянка', cost: 420, income: 0, upkeep: 3, pop: 0, jobs: 3, level: 4, xp: 26, desc: 'Делянка: сама заготавливает древесину. 3 рабочих места, -3 на содержание. Нажмите на здание, чтобы управлять' },
  sawmill: { id: 'sawmill', name: 'Лесопилка', cost: 620, income: 6, upkeep: 5, pop: 0, jobs: 5, level: 4, xp: 30, desc: 'Лесопилка: древесина → доски. Древесину делают на делянке или покупают на рынке. Нажмите на здание, чтобы управлять' },`],
  [`  { id: 'prod', name: 'Цеха', buildings: ['mill', 'bakery', 'dairy', 'sawmill', 'textile'] },`,
   `  { id: 'prod', name: 'Цеха', buildings: ['mill', 'bakery', 'dairy', 'forest', 'sawmill', 'textile'] },`],
  [`  'coop', 'cowshed', 'pigsty', 'sheepfold', 'mill', 'bakery', 'dairy', 'sawmill', 'textile', 'treatment',`,
   `  'coop', 'cowshed', 'pigsty', 'sheepfold', 'mill', 'bakery', 'dairy', 'forest', 'sawmill', 'textile', 'treatment',`],
  [`    reward: { money: 1200, buildings: ['apartment', 'factory', 'police', 'pigsty', 'sheepfold', 'dairy', 'sawmill'] },`,
   `    reward: { money: 1200, buildings: ['apartment', 'factory', 'police', 'pigsty', 'sheepfold', 'dairy', 'forest', 'sawmill'] },`],
]);

edit('js/config-exp.js', [
  [`  boards: { id: 'boards', name: 'Доски',  building: 'sawmill', in: { wood: 2 },  out: { boards: 1 }, outRes: 'boards', outQty: 1, timeMs: 30000, xp: 3 },`,
   `  wood:   { id: 'wood',   name: 'Древесина', building: 'forest', in: {},        out: { wood: 1 },   outRes: 'wood',   outQty: 1, timeMs: 30000, xp: 2 },
  boards: { id: 'boards', name: 'Доски',  building: 'sawmill', in: { wood: 2 },  out: { boards: 1 }, outRes: 'boards', outQty: 1, timeMs: 30000, xp: 3 },`],
  [`const RECIPE_ORDER = ['flour', 'feed', 'bread', 'cheese', 'boards', 'cloth'];`,
   `const RECIPE_ORDER = ['flour', 'feed', 'bread', 'cheese', 'wood', 'boards', 'cloth'];`],
  [`  checkMs: 75000,
  chance: 0.4,
  minGapMs: 150000,
  firstDelayMs: 60000,`,
   `  checkMs: 60000,
  chance: 0.5,
  minGapMs: 120000,
  firstDelayMs: 40000,`],
  [`    { id: 'breakdown', name: 'Поломка электростанции', desc: 'Электростанция сломалась: доход города ниже на 15%, пока идёт ремонт.', durationMs: 180000, level: 6, require: { tile: 'powerplant' }, effect: { incomeMult: 0.85 } },
  ],`,
   `    { id: 'breakdown', name: 'Поломка электростанции', desc: 'Электростанция сломалась: доход города ниже на 15%, пока идёт ремонт.', durationMs: 180000, level: 6, require: { tile: 'powerplant' }, effect: { incomeMult: 0.85 } },
    { id: 'fire', name: 'Пожар', desc: 'В городе пожар: доход города ниже на 15%, счастье −10. Пожарная станция тушит пожар в два раза быстрее.', durationMs: 180000, level: 4, shorten: { tile: 'fire', mult: 0.5 }, effect: { happiness: -10, incomeMult: 0.85 } },
    { id: 'hurricane', name: 'Ураган', desc: 'Ураган прошёл по городу: доход города ниже на 10%, цены на рынке ниже на 15%, счастье −8.', durationMs: 180000, level: 5, effect: { happiness: -8, incomeMult: 0.9, marketMult: 0.85 } },
  ],`],
  [`  green: { tree: 3, park: 14, field: 0.4 },`,
   `  green: { tree: 3, park: 14, field: 0.4, forest: 1 },`],
]);

edit('js/extras-city.js', [
  [`    const active = { id: tpl.id, startedAt: now, endsAt: now + tpl.durationMs, product: product || null };`,
   `    let dur = tpl.durationMs;
    if (tpl.shorten && tpl.shorten.tile && hasTile(zc.getState().tiles, tpl.shorten.tile)) dur = Math.round(dur * (tpl.shorten.mult || 0.5));
    const active = { id: tpl.id, startedAt: now, endsAt: now + dur, product: product || null };`],
]);

edit('js/extras-ui.js', [
  [`  function needText(rid) {
    const rec = RECIPES[rid];
    return Object.keys(rec.in).map(function (r) { return RESOURCES[r].name + ' ' + rec.in[r]; }).join(', ');
  }`,
   `  function needText(rid) {
    const rec = RECIPES[rid];
    const s = Object.keys(rec.in).map(function (r) { return RESOURCES[r].name + ' ' + rec.in[r]; }).join(', ');
    return s || 'без сырья';
  }`],
  [`      '<div class="hx-sub">Продавайте выращенное и произведённое. Древесину, корм, камень и металл можно купить для производства и улучшений.' +`,
   `      '<div class="hx-sub">Продавайте выращенное и произведённое. Древесину, корм, камень и металл можно купить для производства и улучшений. Древесину также даёт делянка.' +`],
]);

edit('js/extras-core.js', [
  [`    return s.readyFields > 0 || s.animalReady > 0 || s.prodReady > 0 || s.ordersReady > 0 || s.questsDone > 0;`,
   `    const evOn = !!(exp && exp.events && exp.events.active);
    return s.readyFields > 0 || s.animalReady > 0 || s.prodReady > 0 || s.ordersReady > 0 || s.questsDone > 0 || evOn;`],
]);

edit('js/extras-sprites.js', [
  [`  // Sawmill: wooden shed, logs and a saw blade.
  S.buildings.sawmill = make(32, 32, function (x) {`,
   `  // Logging camp (делянка): pines, a stump and a pile of logs.
  S.buildings.forest = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 3, 22, 26, 8, OUT);
    R(x, 4, 23, 24, 6, '#7a9a62');
    R(x, 4, 23, 24, 2, '#8fb073');
    function pine(cx, base) {
      R(x, cx - 1, base - 4, 2, 5, '#5a3c26');
      R(x, cx - 7, base - 7, 14, 3, OUT);
      R(x, cx - 6, base - 7, 12, 3, '#2f6b3a');
      R(x, cx - 5, base - 11, 10, 4, OUT);
      R(x, cx - 4, base - 11, 8, 4, '#3a7d46');
      R(x, cx - 3, base - 15, 6, 4, OUT);
      R(x, cx - 2, base - 15, 4, 4, '#468c50');
      R(x, cx - 1, base - 18, 2, 3, '#468c50');
    }
    pine(9, 24);
    pine(23, 24);
    R(x, 5, 26, 6, 4, OUT);
    R(x, 6, 27, 4, 2, '#c99a5e');
    R(x, 6, 27, 4, 1, '#e3c14b');
    R(x, 15, 25, 12, 5, OUT);
    R(x, 16, 26, 10, 3, '#a87c46');
    R(x, 16, 26, 10, 1, '#c99a5e');
    E(x, 17, 28, 2, 2, '#c99a5e');
    E(x, 17, 28, 1, 1, '#e3c14b');
    E(x, 25, 28, 2, 2, '#c99a5e');
    E(x, 25, 28, 1, 1, '#e3c14b');
  });

  // Sawmill: wooden shed, logs and a saw blade.
  S.buildings.sawmill = make(32, 32, function (x) {`],
]);

console.log('patch applied');
