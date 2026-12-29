// Temporary deploy helper: applies the UI hint patch, rebuilds index.html, removes itself.
'use strict';
const fs = require('fs');
const cp = require('child_process');
const run = (c) => cp.execSync(c, { stdio: 'inherit' });
const P = 'js/extras-ui.js';
let s = fs.readFileSync(P, 'utf8');
const EDITS = [
 [
  24731,
  24735,
  "q"
 ],
 [
  24739,
  24741,
  "N"
 ],
 [
  24742,
  24744,
  "ed"
 ],
 [
  24754,
  24845,
  ""
 ],
 [
  25155,
  25155,
  "need;\n  }\n\n  function canQueueCheck(p, rec) {\n    const exp = Ext.getExp();\n    if (p.queue.length >= PRODUCTION.queueMax) return false;\n    const need = queueNeed(p, rec);\n    return "
 ],
 [
  25232,
  25232,
  ");\n  }\n\n  function whereGetText(r) {\n    if (r === 'wood') return 'Древесину заготавливает делянка (вкладка «Цеха» → «Делянка») или продаёт рынок (вкладка «Рынок»).';\n    if (RESOURCES[r] && RESOURCES[r].buy) return 'Купите на рынке (вкладка «Рынок»).';\n    const list = Object.keys(RECIPES).map(function (k) { return RECIPES[k]; });\n    for (let i = 0; i < list.length; i++) {\n      if (list[i].outRes === r && BUILDINGS[list[i].building]) return 'Сначала сделайте на здании «' + BUILDINGS[list[i].building].name + '».';\n    }\n    return '';\n  }\n\n  function whyBlocked(p, rec) {\n    if (p.queue.length >= PRODUCTION.queueMax) return 'Очередь заполнена: максимум ' + PRODUCTION.queueMax + ' операций.';\n    const exp = Ext.getExp();\n    const need = queueNeed(p, rec);\n    const miss = [];\n    let first = '';\n    Object.keys(need).forEach(function (k) {\n      const have = exp.inv[k] || 0;\n      if (have < need[k]) {\n        miss.push(RESOURCES[k].name + ' ' + have + '/' + need[k]);\n        if (!first) first = k;\n      }\n    });\n    if (!miss.length) return '';\n    return 'Не хватает: ' + miss.join(', ') + '. ' + whereGetText(first"
 ],
 [
  29549,
  29549,
  "' +\n          (can ? '' : '<div class=\"hx-sub hx-bad\">' + esc(whyBlocked(p, rec)) + '</div>') + '"
 ]
];
if (s.length < 30000) { console.error('unexpected source'); process.exit(1); }
EDITS.sort((a, b) => b[0] - a[0]);
for (let i = 0; i < EDITS.length; i++) {
  const e = EDITS[i];
  s = s.slice(0, e[0]) + e[2] + s.slice(e[1]);
}
fs.writeFileSync(P, s);
run('node build.js');
const html = fs.readFileSync('index.html', 'utf8');
if (!html.includes('whyBlocked')) { console.error('build output missing hint'); process.exit(1); }
run('git rm -rq .github/fix');
run('git rm -q .github/workflows/city-fix.yml');
run('git add js/extras-ui.js index.html');
run("git -c user.name='city-fix' -c user.email='city-fix@users.noreply.github.com' commit -q -m 'feat: explain why a production recipe cannot start and where to get the resource'");
run('git push');
