/* Zalupa City — second half of js/game.js: build panel, saving, loading and init.
 * js/game.js is split into two files only to keep each file smaller; build.js
 * concatenates js/game.js and js/game-loop.js back to back, and both parts
 * share the same closure.
 */
/* ---------------- build panel ---------------- */
function addCard(id, name, sub, sprite, price, lockLevel) {
const card = document.createElement('button');
card.type = 'button';
card.className = 'build-card' + (lockLevel ? ' locked' : '');
card.dataset.tool = id;
if (lockLevel) card.dataset.lockLevel = String(lockLevel);
const thumbWrap = document.createElement('span');
thumbWrap.className = 'build-thumb-wrap';
const thumb = document.createElement('canvas');
thumb.className = 'build-thumb';
thumb.width = 32;
thumb.height = 32;
const tc = thumb.getContext('2d');
tc.imageSmoothingEnabled = false;
if (sprite) tc.drawImage(sprite, 0, 0);
thumbWrap.appendChild(thumb);
if (lockLevel) {
const lock = document.createElement('canvas');
lock.className = 'lock-badge';
lock.width = 16;
lock.height = 16;
const lc = lock.getContext('2d');
lc.imageSmoothingEnabled = false;
lc.drawImage(Sprites.icons.lock, 0, 0);
thumbWrap.appendChild(lock);
}
card.appendChild(thumbWrap);
const label = document.createElement('span');
label.className = 'build-name';
label.textContent = name;
card.appendChild(label);
const cost = document.createElement('span');
cost.className = 'build-cost';
if (lockLevel) {
cost.textContent = 'Ур. ' + lockLevel;
} else if (price != null) {
const ic = document.createElement('canvas');
ic.className = 'cost-icon';
ic.width = 16;
ic.height = 16;
const icc = ic.getContext('2d');
icc.imageSmoothingEnabled = false;
icc.drawImage(Sprites.icons.money, 0, 0);
cost.appendChild(ic);
const p = document.createElement('span');
p.className = 'cost-num';
p.textContent = String(price);
cost.appendChild(p);
} else {
cost.textContent = sub;
}
card.appendChild(cost);
card.addEventListener('click', function () {
if (lockLevel) {
showToast(name + ' откроется на уровне ' + lockLevel + ' «' + levelDef(lockLevel).name + '»');
return;
}
selectTool(id);
});
barEl.appendChild(card);
}
function buildTabs() {
tabsEl.innerHTML = '';
CATEGORIES.forEach(function (c) {
const tab = document.createElement('button');
tab.type = 'button';
tab.className = 'build-tab';
tab.dataset.cat = c.id;
tab.textContent = c.name;
tab.addEventListener('click', function () {
if (activeCategory === c.id) return;
activeCategory = c.id;
buildCards();
updateHUD();
applySelection();
});
tabsEl.appendChild(tab);
});
}
function buildCards() {
barEl.innerHTML = '';
barEl.scrollLeft = 0;
const cat = CATEGORIES.filter(function (c) { return c.id === activeCategory; })[0] || CATEGORIES[0];
cat.buildings.forEach(function (id) {
if (id === 'demolish') {
addCard('demolish', 'Снести', '50%', Sprites.icons.bulldozer, null);
return;
}
if (id === 'expand') {
addCard('expand', 'Расширить территорию', '', Sprites.icons.land, nextPlotPrice());
return;
}
const b = BUILDINGS[id];
if (!b) {
if (window.ZCExtras && ZCExtras.addSpecialCard) ZCExtras.addSpecialCard(id, addCard);
return;
}
const sprite = id === 'road' ? Sprites.icons.road : Sprites.buildings[id];
const locked = !buildingUnlocked(id);
addCard(id, b.name, '', sprite, b.cost, locked ? b.level : 0);
});
}
function drawIcon(id, sprite) {
const c = document.getElementById(id);
const x = c.getContext('2d');
x.imageSmoothingEnabled = false;
x.clearRect(0, 0, c.width, c.height);
x.drawImage(sprite, 0, 0);
}
/* ---------------- saving ---------------- */
async function saveNow() {
const ok = await GameStorage.save({
version: CONFIG.saveVersion,
mapSize: N,
money: state.money,
tiles: state.tiles,
owned: state.owned,
level: level,
xp: xp,
xpCells: xpCells.slice(),
exp: window.ZCExtras && ZCExtras.save ? ZCExtras.save() : undefined,
});
if (ok) flashSaved();
}
function scheduleSave() {
if (saveTimer) clearTimeout(saveTimer);
saveTimer = setTimeout(function () {
saveTimer = null;
saveNow();
}, 250);
}
document.addEventListener('visibilitychange', function () {
if (document.hidden && saveTimer) {
clearTimeout(saveTimer);
saveTimer = null;
saveNow();
}
});
// Save on leaving the page, so offline progress starts from the real exit time.
window.addEventListener('pagehide', function () { saveNow(); });
window.addEventListener('beforeunload', function () { saveNow(); });
// Builds the owned-plot list for an old save that has no land data:
// the starting block is open, and every plot with a building is open too,
// so no existing city or building is ever lost.
function ownedFromTiles() {
const arr = defaultOwned();
for (let i = 0; i < state.tiles.length; i++) {
if (!state.tiles[i]) continue;
const x = i % N;
const y = (i - x) / N;
arr[Math.floor(y / P) * PN + Math.floor(x / P)] = 1;
}
return arr;
}
function applyOwned(saved) {
let arr = null;
if (saved && Array.isArray(saved.owned) && saved.owned.length === PN * PN) {
arr = saved.owned.map(function (v) { return v ? 1 : 0; });
} else {
arr = defaultOwned();
}
state.owned = arr;
// Safety net: a plot that already holds a building is always open.
for (let i = 0; i < state.tiles.length; i++) {
if (!state.tiles[i]) continue;
const x = i % N;
const y = (i - x) / N;
state.owned[Math.floor(y / P) * PN + Math.floor(x / P)] = 1;
}
}
function xpFromCity() {
let total = 0;
for (let i = 0; i < state.tiles.length; i++) {
const t = state.tiles[i];
if (t && BUILDINGS[t]) total += BUILDINGS[t].xp || 0;
}
const start = CONFIG.landStartPlots * CONFIG.landStartPlots;
total += Math.max(0, ownedCount() - start) * CONFIG.landXp;
return total;
}
function cellsWithBuildings() {
const arr = [];
for (let i = 0; i < state.tiles.length; i++) if (state.tiles[i]) arr.push(i);
return arr;
}
// Restores level, XP and the list of cells that already gave build XP.
// Saves v1-v3 get XP for the city that already exists, so nothing is lost;
// their level is then restored without extra rewards (see init).
function applyProgress(saved) {
const isNew = saved && saved.version >= 4 && Number.isFinite(saved.xp) && Number.isFinite(saved.level);
if (isNew) {
xp = Math.max(0, Math.floor(saved.xp));
level = clamp(Math.floor(saved.level), 1, CITY_LEVELS.length);
const seen = {};
xpCells = [];
if (Array.isArray(saved.xpCells)) {
for (let i = 0; i < saved.xpCells.length; i++) {
const c = saved.xpCells[i];
if (Number.isInteger(c) && c >= 0 && c < N * N && !seen[c]) {
seen[c] = 1;
xpCells.push(c);
}
}
}
return false;
}
xp = xpFromCity();
level = 1;
xpCells = cellsWithBuildings();
return true;
}
function loadSave(saved) {
if (!saved || !Number.isFinite(saved.money) || !Array.isArray(saved.tiles)) return false;
const oldSize = CONFIG.legacyMapSize;
if (saved.version === 1 && saved.tiles.length === oldSize * oldSize) {
// Old 30x30 save: place the city in the middle of the new map.
const merged = new Array(N * N).fill(null);
const off = Math.floor((N - oldSize) / 2);
for (let y = 0; y < oldSize; y++) {
for (let x = 0; x < oldSize; x++) {
merged[(y + off) * N + (x + off)] = cleanTile(saved.tiles[y * oldSize + x]);
}
}
state.tiles = merged;
state.money = Math.max(0, Math.floor(saved.money));
applyOwned(saved);
needsLevelRestore = applyProgress(saved);
return true;
}
if (saved.tiles.length === N * N &&
(saved.version === CONFIG.saveVersion || (saved.mapSize === N && Number.isFinite(saved.version)))) {
state.tiles = saved.tiles.map(cleanTile);
state.money = Math.max(0, Math.floor(saved.money));
applyOwned(saved);
needsLevelRestore = applyProgress(saved);
return true;
}
return false;
}
/* ---------------- reset progress ---------------- */
// Starts a brand new city. Only the current player's save is replaced: the
// local copy and the cloud row of this player (guest key or account token).
// Other players are not touched. The new save gets a fresh savedAt, so an old
// city cannot win on the next load.
async function resetCity() {
if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
if (popupTimer) { clearTimeout(popupTimer); popupTimer = null; }
levelupEl.hidden = true;
levelQueue.length = 0;
state.money = CONFIG.startMoney;
state.tiles = new Array(N * N).fill(null);
state.owned = defaultOwned();
level = 1;
xp = 0;
xpCells = [];
selected = null;
hover = null;
needsLevelRestore = false;
brokeWarned = false;
lastTick = performance.now();
// Full reset of the expansion block: warehouse, fields, animals, production,
// orders, quests, counters, reputation, events.
if (window.ZCExtras && ZCExtras.onLoad) ZCExtras.onLoad(null);
if (window.ZCExtras && ZCExtras.onChanged) ZCExtras.onChanged();
stats = computeStats();
// Drop a queued old cloud save so it cannot upload the old city after reset.
if (window.GameCloud && typeof GameCloud.clearPending === 'function') GameCloud.clearPending();
GameRenderer.invalidate();
applyTheme();
buildCards();
fitCamera();
updateHUD();
applySelection();
if (typeof window.ZC === 'object' && window.ZC && typeof ZC.refreshHUD === 'function') ZC.refreshHUD();
await saveNow();
return true;
}

/* ---------------- main loop ---------------- */
function loop(now) {
if (now - lastTick >= CONFIG.incomeIntervalMs) {
lastTick = now;
const net = stats.net;
if (net !== 0) {
const next = state.money + net;
if (next < 0) {
state.money = 0;
if (!brokeWarned) {
brokeWarned = false;
showToast('Не хватает денег на содержание');
}
} else {
state.money = next;
brokeWarned = false;
}
flashMoneyTick(net);
updateHUD();
scheduleSave();
}
}
GameRenderer.draw(ctx, view, state, camera, hover, selected, now);
requestAnimationFrame(loop);
}
/* ---------------- init ---------------- */
async function init() {
drawIcon('icon-money', Sprites.icons.money);
drawIcon('icon-pop', Sprites.icons.person);
drawIcon('icon-income', Sprites.icons.income);
drawIcon('icon-econ', Sprites.icons.chart);
buildTabs();
buildCards();
resize();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', function () {
setTimeout(resize, 150);
});
fitCamera();
document.getElementById('levels-btn').addEventListener('click', openLevels);
document.getElementById('level-badge').addEventListener('click', openLevels);
document.getElementById('levels-close').addEventListener('click', closeLevels);
levelsModalEl.addEventListener('click', function (e) {
if (e.target === levelsModalEl) closeLevels();
});
document.getElementById('econ-btn').addEventListener('click', openEconomy);
document.getElementById('econ-close').addEventListener('click', closeEconomy);
econModalEl.addEventListener('click', function (e) {
if (e.target === econModalEl) closeEconomy();
});
// The popup closes only by its button, Escape or the timer: a tap that caused
// the level-up must not close it by accident.
document.getElementById('levelup-ok').addEventListener('click', closeLevelPopup);
const saved = await GameStorage.load();
loadSave(saved);
// City expansion: restore its data first, then compute modifiers and stats.
if (window.ZCExtras && ZCExtras.onLoad) ZCExtras.onLoad(saved);
if (window.ZCExtras && ZCExtras.onChanged) ZCExtras.onChanged();
stats = computeStats();
if (needsLevelRestore) {
checkLevelUp(false);
scheduleSave(); // store the migrated level and XP in the new save format
}
if (window.ZCExtras && ZCExtras.onReady) ZCExtras.onReady(saved);
GameRenderer.invalidate();
applyTheme();
buildCards();
updateHUD();
applySelection();
lastTick = performance.now();
requestAnimationFrame(loop);
window.ZC.ready = true;
try { window.dispatchEvent(new Event('zc-ready')); } catch (err) { /* old browsers */ }
}
// Public API for the city expansion modules and tests.
window.ZC = {
getState: function () { return state; },
getStats: function () { return stats; },
getLevel: function () { return level; },
getXp: function () { return xp; },
getSelected: function () { return selected; },
getCamera: function () { return camera; },
getView: function () { return view; },
addMoney: function (d) {
const v = Math.round(d);
if (!v) return;
state.money = Math.max(0, state.money + v);
if (v > 0) brokeWarned = false;
updateHUD();
scheduleSave();
},
spendMoney: function (d) {
const v = Math.max(0, Math.round(d));
if (state.money < v) return false;
state.money -= v;
updateHUD();
scheduleSave();
return true;
},
addXp: function (n) {
if (!n) return;
xp += Math.round(n);
checkLevelUp(true);
updateHUD();
scheduleSave();
},
showToast: showToast,
selectTool: selectTool,
clearTool: clearTool,
recalc: function () { changed(); },
scheduleSave: scheduleSave,
saveNow: saveNow,
resetProgress: resetCity,
invalidate: function () { GameRenderer.invalidate(); },
refreshHUD: updateHUD,
};
init();
})();
