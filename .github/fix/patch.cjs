/* Temporary patcher: job balance, workforce share, police and fire stations. */
const fs = require('fs');

function edit(path, fn) {
  const s = fs.readFileSync(path, 'utf8');
  const out = fn(s);
  if (out === s) throw new Error('no change in ' + path);
  fs.writeFileSync(path, out);
  console.log('patched', path);
}

function must(s, a, b) {
  if (!s.includes(a)) throw new Error('missing snippet: ' + a.slice(0, 80));
  return s.replace(a, b);
}

function jobWord(n) {
  const k = n % 10, m = n % 100;
  if (k === 1 && m !== 11) return n + ' рабочее место';
  if (k >= 2 && k <= 4 && (m < 12 || m > 14)) return n + ' рабочих места';
  return n + ' рабочих мест';
}

edit('js/config.js', function (s) {
  s = must(s, "  housingTaxNeedsWorkers: true,\n};",
    "  housingTaxNeedsWorkers: true,\n  // Share of residents who look for a job. Children and pensioners do not work.\n  workforceShare: 0.5,\n};");

  // Apartment: fewer residents, a few jobs for the building itself.
  s = must(s, "  apartment: { id: 'apartment', name: 'Многоэтажка', cost: 650, income: 11, upkeep: 5, pop: 40, jobs: 0, level: 4, xp: 35, desc: 'Многоэтажка: +40 жителей, до +11 дохода от работающих, -5 на содержание' },",
    "  apartment: { id: 'apartment', name: 'Многоэтажка', cost: 650, income: 11, upkeep: 5, pop: 32, jobs: 6, level: 4, xp: 35, desc: 'Многоэтажка: +32 жителей, 6 рабочих мест (обслуживание дома), до +11 дохода, -5 на содержание' },");

  // More jobs in existing workplaces, and the description keeps the same number.
  const JOBS = { shop: 12, cafe: 10, farm: 8, factory: 24, school: 12, hospital: 16, powerplant: 12, treatment: 6, coop: 2, cowshed: 4, pigsty: 4, sheepfold: 4, mill: 4, bakery: 5, dairy: 7, sawmill: 5, textile: 8 };
  s = s.split('\n').map(function (line) {
    const m = /id: '([a-z]+)'/.exec(line);
    if (!m || !(m[1] in JOBS)) return line;
    const n = JOBS[m[1]];
    let out = line.replace(/jobs: \d+/, 'jobs: ' + n);
    out = out.replace(/\d+ рабоч(?:их|ее) мест[ао]?/, jobWord(n));
    if (out === line) throw new Error('job change failed: ' + m[1]);
    return out;
  }).join('\n');

  // New buildings: police station and fire station.
  s = must(s, "  park: { id: 'park', name: 'Парк',",
    "  police: { id: 'police', name: 'Полицейский участок', cost: 650, income: 0, upkeep: 12, pop: 0, jobs: 14, level: 4, xp: 35, desc: 'Полицейский участок: 14 рабочих мест, -12 на содержание. Услуги для жилья в радиусе 5 клеток' },\n" +
    "  fire: { id: 'fire', name: 'Пожарная станция', cost: 750, income: 0, upkeep: 14, pop: 0, jobs: 16, level: 5, xp: 40, desc: 'Пожарная станция: 16 рабочих мест, -14 на содержание. Услуги для жилья в радиусе 5 клеток' },\n" +
    "  park: { id: 'park', name: 'Парк',");

  s = must(s, "{ id: 'city', name: 'Город', buildings: ['school', 'hospital', 'park', 'powerplant', 'treatment'] },",
    "{ id: 'city', name: 'Город', buildings: ['school', 'hospital', 'police', 'fire', 'park', 'powerplant', 'treatment'] },");
  s = must(s, "'school', 'hospital', 'park', 'powerplant', 'tree', 'road',",
    "'school', 'hospital', 'police', 'fire', 'park', 'powerplant', 'tree', 'road',");

  // Level rewards unlock the new buildings.
  s = must(s, "reward: { money: 1200, buildings: ['apartment', 'factory', 'pigsty', 'sheepfold', 'dairy', 'sawmill'] },",
    "reward: { money: 1200, buildings: ['apartment', 'factory', 'police', 'pigsty', 'sheepfold', 'dairy', 'sawmill'] },");
  s = must(s, "desc: 'Многоэтажки и заводы меняют облик города.',",
    "desc: 'Многоэтажки, заводы и полицейский участок меняют облик города.',");
  s = must(s, "reward: { money: 2500, buildings: ['hospital', 'textile', 'treatment'] },",
    "reward: { money: 2500, buildings: ['hospital', 'fire', 'textile', 'treatment'] },");
  s = must(s, "desc: 'Открывается больница: жильё рядом получает больше жителей.',",
    "desc: 'Открываются больница и пожарная станция: жильё рядом получает больше жителей и услуг.',");
  return s;
});

edit('js/game.js', function (s) {
  s = must(s, "let stats = { income: 0, upkeep: 0, pop: 0, jobs: 0, employed: 0, unemployed: 0, net: 0, perCell: {}, byType: {} };",
    "let stats = { income: 0, upkeep: 0, pop: 0, jobs: 0, employed: 0, unemployed: 0, workforce: 0, net: 0, perCell: {}, byType: {} };");
  s = must(s, "// pass 3: residents take jobs. The best profit per job gets workers first;\n// service buildings (income 0) are staffed last.\nconst employed = Math.min(pop, jobsTotal);\nlet left = employed;",
    "// pass 3: residents take jobs. The best profit per job gets workers first;\n// service buildings (income 0) are staffed last. Only the working share of the\n// population looks for a job (children and pensioners do not work).\nconst share = typeof CONFIG.workforceShare === 'number' ? CONFIG.workforceShare : 1;\nconst workforce = pop > 0 ? Math.max(1, Math.round(pop * share)) : 0;\nconst employed = Math.min(workforce, jobsTotal);\nlet left = employed;");
  s = must(s, "const taxRatio = CONFIG.housingTaxNeedsWorkers && pop > 0 ? employed / pop : 1;",
    "const taxRatio = CONFIG.housingTaxNeedsWorkers && workforce > 0 ? employed / workforce : 1;");
  s = must(s, "jobs: jobsTotal, employed: employed, unemployed: pop - employed,\nnet: income - upkeep,",
    "jobs: jobsTotal, employed: employed, unemployed: workforce - employed,\nworkforce: workforce,\nnet: income - upkeep,");
  s = must(s, "const pct = s.jobs > 0 ? Math.min(100, Math.round(s.employed / s.jobs * 100)) : 0;\nconst jobsText = 'Занято ' + s.employed.toLocaleString('ru-RU') + ' из ' + s.jobs.toLocaleString('ru-RU');\ndocument.getElementById('econ-jobs-text').textContent = jobsText;",
    "const workLimit = Math.min(s.jobs, s.workforce);\nconst pct = workLimit > 0 ? Math.min(100, Math.round(s.employed / workLimit * 100)) : 0;\nconst jobsText = 'Занято ' + s.employed.toLocaleString('ru-RU') + ' из ' + workLimit.toLocaleString('ru-RU');\ndocument.getElementById('econ-jobs-text').textContent = jobsText;");
  s = must(s, "const pct = s.jobs > 0 ? Math.min(100, Math.round(s.employed / s.jobs * 100)) : 0;\nconst fill = document.getElementById('econ-bar-fill');\nif (fill) {\nfill.style.width = pct + '%';\nfill.classList.toggle('low', s.jobs > 0 && pct < 50);\n}\nconst jobsText = 'Занято ' + s.employed.toLocaleString('ru-RU') + ' из ' + s.jobs.toLocaleString('ru-RU');\nsetEconVal('econ-jobs-text', jobsText, false);\nlet note;\nif (s.jobs <= 0) {\nnote = 'Рабочих мест нет. Магазин, кафе, ферма и завод создают рабочие места и приносят доход.';\n} else if (s.unemployed > 0) {\nnote = 'Безработных: ' + s.unemployed.toLocaleString('ru-RU') + '. Им не хватает рабочих мест: постройте больше магазинов, кафе, ферм, заводов или служб города.';\n} else if (s.jobs > s.pop) {\nnote = 'Все жители работают. Свободных рабочих мест: ' + (s.jobs - s.pop).toLocaleString('ru-RU') + '.';\n} else {\nnote = 'Все жители работают, лишних рабочих мест нет.';\n}",
    "const workLimit = Math.min(s.jobs, s.workforce);\nconst pct = workLimit > 0 ? Math.min(100, Math.round(s.employed / workLimit * 100)) : 0;\nconst fill = document.getElementById('econ-bar-fill');\nif (fill) {\nfill.style.width = pct + '%';\nfill.classList.toggle('low', workLimit > 0 && pct < 50);\n}\nconst jobsText = 'Занято ' + s.employed.toLocaleString('ru-RU') + ' из ' + workLimit.toLocaleString('ru-RU');\nsetEconVal('econ-jobs-text', jobsText, false);\nconst sharePct = Math.round((typeof CONFIG.workforceShare === 'number' ? CONFIG.workforceShare : 1) * 100);\nlet note;\nif (s.jobs <= 0) {\nnote = 'Рабочих мест нет. Магазин, кафе, ферма, завод и службы города создают рабочие места и приносят доход.';\n} else if (s.unemployed > 0) {\nnote = 'Ищут работу ' + s.workforce.toLocaleString('ru-RU') + ' чел. (' + sharePct + '% жителей), безработных: ' + s.unemployed.toLocaleString('ru-RU') + '. Не хватает рабочих мест: постройте больше магазинов, кафе, ферм, заводов, полицейских участков и пожарных станций.';\n} else if (s.jobs > s.workforce) {\nnote = 'Все, кто ищет работу, работают. Свободных рабочих мест: ' + (s.jobs - s.workforce).toLocaleString('ru-RU') + '.';\n} else {\nnote = 'Все, кто ищет работу, работают, лишних рабочих мест нет.';\n}");
  return s;
});

edit('js/extras-city.js', function (s) {
  s = must(s, "else if (t === 'shop' || t === 'school') serv.push(x, y);",
    "else if (t === 'shop' || t === 'school' || t === 'police' || t === 'fire') serv.push(x, y);");
  s = must(s, "    treatment: [[7, 12, 3, 3]],\n    coop: [[8, 15, 2, 2]],",
    "    treatment: [[7, 12, 3, 3]],\n    police: [[6, 16, 3, 3], [12, 16, 3, 3], [18, 16, 3, 3], [24, 16, 3, 3]],\n    fire: [[7, 18, 6, 3], [19, 18, 6, 3]],\n    coop: [[8, 15, 2, 2]],");
  return s;
});

edit('js/extras-sprites.js', function (s) {
  const art = [
    "  // Police station: stone building with a blue stripe and a badge sign.",
    "  S.buildings.police = make(32, 32, function (x) {",
    "    R(x, 2, 30, 28, 1, SHADOW);",
    "    R(x, 3, 11, 26, 19, OUT);",
    "    R(x, 4, 12, 24, 17, '#5b6c84');",
    "    R(x, 4, 12, 24, 2, '#71849e');",
    "    R(x, 24, 12, 4, 17, '#45536a');",
    "    R(x, 2, 9, 28, 3, OUT);",
    "    R(x, 3, 10, 26, 2, '#3f6aa8');",
    "    R(x, 3, 10, 26, 1, '#5b8fd8');",
    "    R(x, 11, 0, 10, 10, OUT);",
    "    R(x, 12, 1, 8, 8, '#f4f1e8');",
    "    R(x, 15, 2, 2, 6, '#f2c14e');",
    "    R(x, 13, 4, 6, 2, '#f2c14e');",
    "    [5, 11, 17, 23].forEach(function (wx) {",
    "      R(x, wx, 15, 5, 5, OUT);",
    "      R(x, wx + 1, 16, 3, 3, '#8fd3ff');",
    "      R(x, wx + 1, 16, 3, 1, '#cdeeff');",
    "    });",
    "    R(x, 12, 22, 8, 7, OUT);",
    "    R(x, 13, 23, 6, 6, '#2f4f7f');",
    "    R(x, 15, 23, 2, 6, '#233c63');",
    "    R(x, 14, 24, 1, 2, '#8fd3ff');",
    "    R(x, 17, 24, 1, 2, '#8fd3ff');",
    "    R(x, 10, 29, 12, 1, '#b9b5a8');",
    "  });",
    "",
    "  // Fire station: red building with a flame sign and two garage doors.",
    "  S.buildings.fire = make(32, 32, function (x) {",
    "    R(x, 2, 30, 28, 1, SHADOW);",
    "    R(x, 3, 11, 26, 19, OUT);",
    "    R(x, 4, 12, 24, 17, '#c94a3d');",
    "    R(x, 4, 12, 24, 2, '#e06355');",
    "    R(x, 24, 12, 4, 17, '#a33a30');",
    "    R(x, 2, 9, 28, 3, OUT);",
    "    R(x, 3, 10, 26, 2, '#f4f1e8');",
    "    R(x, 11, 0, 10, 10, OUT);",
    "    R(x, 12, 1, 8, 8, '#f2c14e');",
    "    R(x, 15, 2, 2, 5, '#e0605a');",
    "    R(x, 14, 5, 4, 2, '#e0605a');",
    "    R(x, 15, 4, 2, 1, '#ff8a6a');",
    "    R(x, 5, 16, 10, 13, OUT);",
    "    R(x, 6, 17, 8, 12, '#f4f1e8');",
    "    R(x, 6, 21, 8, 1, '#c4c0b2');",
    "    R(x, 6, 25, 8, 1, '#c4c0b2');",
    "    R(x, 17, 16, 10, 13, OUT);",
    "    R(x, 18, 17, 8, 12, '#f4f1e8');",
    "    R(x, 18, 21, 8, 1, '#c4c0b2');",
    "    R(x, 18, 25, 8, 1, '#c4c0b2');",
    "  });",
    ""
  ].join('\n');
  return must(s, "  /* ---------- Resource icons (16x16) ---------- */\n", art + "\n  /* ---------- Resource icons (16x16) ---------- */\n");
});

edit('js/extras-ui.js', function (s) {
  s = must(s, "    { id: 'events', name: 'События' },\n    { id: 'eco', name: 'Город' },\n  ];",
    "    { id: 'events', name: 'События' },\n    { id: 'eco', name: 'Город' },\n    { id: 'settings', name: 'Настройки' },\n  ];");
  s = must(s, "    else if (tab === 'events') html = renderEvents();\n    else html = renderEco();",
    "    else if (tab === 'events') html = renderEvents();\n    else if (tab === 'settings') html = (window.ZCTutorial && window.ZCTutorial.renderSettings) ? window.ZCTutorial.renderSettings() : '<div class=\"hx-sub\">Настройки недоступны.</div>';\n    else html = renderEco();");
  s = must(s, "    closeBuilding: closeBuilding,\n    getTab: function () { return tab; },",
    "    closeBuilding: closeBuilding,\n    refresh: function () { renderHub(); updateAlert(); },\n    getTab: function () { return tab; },");
  return s;
});

edit('js/tutorial.js', function (s) {
  s = must(s, "Жилой дом и многоэтажка дают жителей. Магазин, кафе, ферма и завод дают рабочие места и доход. Парк, школа и больница усиливают жильё рядом.",
    "Жилой дом и многоэтажка дают жителей. Магазин, кафе, ферма, завод, полицейский участок и пожарная станция дают рабочие места и доход. Парк, школа, больница, полиция и пожарные усиливают жильё рядом.");
  s = must(s, "Жители автоматически занимают рабочие места. Сначала они идут туда, где выше доход на место.",
    "Примерно половина жителей ищет работу — дети и пенсионеры не работают. Люди автоматически занимают рабочие места: сначала туда, где выше доход на место.");
  return s;
});
console.log('all patches applied');
