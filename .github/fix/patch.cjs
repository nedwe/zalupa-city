'use strict';
const fs = require('fs');
const cp = require('child_process');
function edit(file, pairs) {
  let s = fs.readFileSync(file, 'utf8');
  for (const [oldS, newS] of pairs) {
    if (!s.includes(oldS)) throw new Error('anchor not found in ' + file + ': ' + oldS.slice(0, 60));
    s = s.replace(oldS, () => newS);
  }
  fs.writeFileSync(file, s);
}
edit('js/config.js', [
  ["  tree: { id: 'tree', name: 'Дерево', cost: 30, income: 0, upkeep: 0, pop: 0, level: 1, xp: 2, desc: 'Дерево: украшает город' },\n",
   "  tree: { id: 'tree', name: 'Дерево', cost: 30, income: 0, upkeep: 0, pop: 0, level: 1, xp: 2, desc: 'Дерево: украшает город' },\n  fountain: { id: 'fountain', name: 'Фонтан', cost: 180, income: 0, upkeep: 0, pop: 0, jobs: 0, level: 1, xp: 4, desc: 'Фонтан: украшает город' },\n"],
  ["  { id: 'infra', name: 'Инфра', buildings: ['road', 'tree', 'demolish'] },",
   "  { id: 'infra', name: 'Инфра', buildings: ['road', 'tree', 'fountain', 'demolish'] },"],
  ["  'school', 'hospital', 'police', 'fire', 'park', 'powerplant', 'tree', 'road',",
   "  'school', 'hospital', 'police', 'fire', 'park', 'powerplant', 'tree', 'fountain', 'road',"],
]);
const sprite = [
  "  // Decorative fountain: stone basin, blue water, central bowl and a water jet.",
  "  S.buildings.fountain = make(32, 32, function (x) {",
  "    E(x, 16, 29, 12, 2, SHADOW);",
  "    // outer stone basin",
  "    E(x, 16, 23, 13, 6, OUT);",
  "    E(x, 16, 22, 12, 5, '#c3cad4');",
  "    E(x, 16, 21, 12, 3, '#e4e9f0');",
  "    // water in the basin",
  "    E(x, 16, 22, 10, 3.5, '#2f7fc4');",
  "    E(x, 16, 21, 9, 2.5, '#4fa8e6');",
  "    R(x, 9, 21, 4, 1, '#a6dcff');",
  "    R(x, 19, 23, 4, 1, '#8ccdf8');",
  "    R(x, 13, 24, 3, 1, '#8ccdf8');",
  "    // stone pedestal",
  "    R(x, 14, 12, 4, 10, OUT);",
  "    R(x, 15, 12, 2, 10, '#d7dde6');",
  "    R(x, 15, 12, 1, 10, '#f1f4f8');",
  "    // upper bowl",
  "    E(x, 16, 12, 6, 2, OUT);",
  "    E(x, 16, 11, 5, 1.5, '#e4e9f0');",
  "    E(x, 16, 11, 4, 1, '#4fa8e6');",
  "    // water jet and falling drops",
  "    R(x, 15, 5, 2, 6, '#bfe7ff');",
  "    R(x, 15, 3, 2, 2, '#e8f7ff');",
  "    R(x, 13, 6, 2, 1, '#9ad4ff');",
  "    R(x, 17, 6, 2, 1, '#9ad4ff');",
  "    R(x, 12, 8, 2, 1, '#7cc4f5');",
  "    R(x, 18, 8, 2, 1, '#7cc4f5');",
  "    R(x, 11, 10, 2, 1, '#6fb8ee');",
  "    R(x, 19, 10, 2, 1, '#6fb8ee');",
  "    R(x, 12, 13, 1, 2, '#bfe7ff');",
  "    R(x, 19, 13, 1, 2, '#bfe7ff');",
  "    // rim highlights",
  "    R(x, 7, 27, 3, 1, '#eef2f7');",
  "    R(x, 22, 27, 3, 1, '#eef2f7');",
  "  });",
  "",
].join('\n');
const anchor = "  S.buildings.police = make(32, 32, function (x) {";
edit('js/extras-sprites.js', [[anchor, sprite + anchor]]);
edit('README.md', [
  ["| Дерево | Инфра | 1 | 30 | 0 | 0 | 0 | 0 | Озеленение |\n",
   "| Дерево | Инфра | 1 | 30 | 0 | 0 | 0 | 0 | Озеленение |\n| Фонтан | Инфра | 1 | 180 | 0 | 0 | 0 | 0 | Декор, без дохода и содержания |\n"],
  ["Жилой дом, Ферма, Поле, Дерево, Дорога", "Жилой дом, Ферма, Поле, Дерево, Фонтан, Дорога"],
]);
cp.execFileSync(process.execPath, ['build.js'], { stdio: 'inherit' });
cp.execFileSync('git', ['add', 'js/config.js', 'js/extras-sprites.js', 'README.md', 'index.html'], { stdio: 'inherit' });
cp.execFileSync('git', ['commit', '-m', 'feat: add decorative fountain building'], { stdio: 'inherit' });
cp.execFileSync('git', ['push'], { stdio: 'inherit' });
