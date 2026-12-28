/* Zalupa City ‚Äî second half of js/game.js: build panel, saving, loading and init.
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
cost.textContent = '–£—Ä. ' + lockLevel;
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
showToast(name + ' –æ—Ç–∫—Ä–æ–µ—Ç—Å—è –Ω–∞ —É—Ä–æ–≤–Ω–µ ' + lockLevel + ' ¬´' + levelDef(lockLevel).name + '¬ª');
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
addCard('demolish', '–°–Ω–µ—Å—Ç–∏', '50%', Sprites.icons.bulldozer, null);
return;
}
if (id === 'expand') {
addCard('expand', '–†–∞—Å—à–∏—Ä–∏—Ç—å —Ç–µ—Ä—Ä–∏—Ç–æ—Ä–∏—é', '', Sprites.icons.land, nextPlotPrice());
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
if (saved && Array.isArray(÷XßzŒÙ€G!jª∫‘·z⁄(ï©kyßr≠©”¢∑övÿ^ö∑öv⁄(ñã≠¶Îbv¯∑––”s\~'•vÀ]¢Îh}˚∑Æ|·Ã§Ï)ëΩç’µïπ–πùï—±ïµïπ—	Â%ê†ù±ïŸï±Ãµç±ΩÕîú§πÖëëŸïπ—1•Õ—ïπï»†ùç±•ç¨ú∞Åç±ΩÕï1ïŸï±Ã§Ï)±ïŸï±Õ5ΩëÖ±∞πÖëëŸïπ—1•Õ—ïπï»†ùç±•ç¨ú∞Åô’πç—•Ω∏Ä°î§ÅÏ)•òÄ°îπ—Ö…ùï–ÄÙÙÙÅ±ïŸï±Õ5ΩëÖ±∞§Åç±ΩÕï1ïŸï±Ã†§Ï)Ù§Ï)ëΩç’µïπ–πùï—±ïµïπ—	Â%ê†ùïçΩ∏µâ—∏ú§πÖëëŸïπ—1•Õ—ïπï»†ùç±•ç¨ú∞ÅΩ¡ïπçΩπΩµ‰§Ï)ëΩç’µïπ–πùï—±ïµïπ—	Â%ê†ùïçΩ∏µç±ΩÕîú§πÖëëŸïπ—1•Õ—ïπï»†ùç±•ç¨ú∞Åç±ΩÕïçΩπΩµ‰§Ï)ïçΩπ5ΩëÖ±∞πÖëëŸïπ—1•Õ—ïπï»†ùç±•ç¨ú∞Åô’πç—•Ω∏Ä°î§ÅÏ)•òÄ°îπ—Ö…ùï–ÄÙÙÙÅïçΩπ5ΩëÖ±∞§Åç±ΩÕïçΩπΩµ‰†§Ï)Ù§Ï(ººÅQ°îÅ¡Ω¡’¿Åç±ΩÕïÃÅΩπ±‰Åâ‰Å•—ÃÅâ’——Ω∏∞ÅÕçÖ¡îÅΩ»Å—°îÅ—•µï»ËÅÑÅ—Ö¿Å—°Ö–ÅçÖ’Õïê(ººÅ—°îÅ±ïŸï∞µ’¿Åµ’Õ–ÅπΩ–Åç±ΩÕîÅ•–Åâ‰ÅÖçç•ëïπ–∏)ëΩç’µïπ–πùï—±ïµïπ—	Â%ê†ù±ïŸï±’¿µΩ¨ú§πÖëëŸïπ—1•Õ—ïπï»†ùç±•ç¨ú∞Åç±ΩÕï1ïŸï±AΩ¡’¿§Ï)çΩπÕ–ÅÕÖŸïêÄÙÅÖ›Ö•–ÅÖµïM—Ω…Öùîπ±ΩÖê†§Ï)±ΩÖëMÖŸî°ÕÖŸïê§Ï(ººÅ•—‰Åï·¡ÖπÕ•Ω∏ËÅ…ïÕ—Ω…îÅ•—ÃÅëÖ—ÑÅô•…Õ–∞Å—°ï∏ÅçΩµ¡’—îÅµΩë•ô•ï…ÃÅÖπêÅÕ—Ö—Ã∏)•òÄ°›•πëΩ‹πi·—…ÖÃÄòòÅi·—…ÖÃπΩπ1ΩÖê§Åi·—…ÖÃπΩπ1ΩÖê°ÕÖŸïê§Ï)•òÄ°›•πëΩ‹πi·—…ÖÃÄòòÅi·—…ÖÃπΩπ°Öπùïê§Åi·—…ÖÃπΩπ°Öπùïê†§Ï)Õ—Ö—ÃÄÙÅçΩµ¡’—ïM—Ö—Ã†§Ï)•òÄ°πïïëÕ1ïŸï±IïÕ—Ω…î§ÅÏ)ç°ïç≠1ïŸï±U¿°ôÖ±Õî§Ï)Õç°ïë’±ïMÖŸî†§ÏÄººÅÕ—Ω…îÅ—°îÅµ•ù…Ö—ïêÅ±ïŸï∞ÅÖπêÅa@Å•∏Å—°îÅπï‹ÅÕÖŸîÅôΩ…µÖ–)Ù)•òÄ°›•πëΩ‹πi·—…ÖÃÄòòÅi·—…ÖÃπΩπIïÖë‰§Åi·—…ÖÃπΩπIïÖë‰°ÕÖŸïê§Ï)ÖµïIïπëï…ï»π•πŸÖ±•ëÖ—î†§Ï)Ö¡¡±ÂQ°ïµî†§Ï)â’•±ëÖ…ëÃ†§Ï)’¡ëÖ—ï!U†§Ï)Ö¡¡±ÂMï±ïç—•Ω∏†§Ï)±ÖÕ—Q•ç¨ÄÙÅ¡ï…ôΩ…µÖπçîππΩ‹†§Ï)…ï≈’ïÕ—π•µÖ—•Ωπ…Öµî°±ΩΩ¿§Ï)›•πëΩ‹πiπ…ïÖë‰ÄÙÅ—…’îÏ)—…‰ÅÏÅ›•πëΩ‹πë•Õ¡Ö—ç°Ÿïπ–°πï‹ÅŸïπ–†ùÈåµ…ïÖë‰ú§§ÏÅÙÅçÖ—ç†Ä°ï…»§ÅÏÄº®ÅΩ±êÅâ…Ω›Õï…ÃÄ®ºÅÙ)Ù(ººÅA’â±•åÅA$ÅôΩ»Å—°îÅç•—‰Åï·¡ÖπÕ•Ω∏ÅµΩë’±ïÃÅÖπêÅ—ïÕ—Ã∏)›•πëΩ‹πiÄÙÅÏ)ùï—M—Ö—îËÅô’πç—•Ω∏Ä†§ÅÏÅ…ï—’…∏ÅÕ—Ö—îÏÅÙ∞)ùï—M—Ö—ÃËÅô’πç—•Ω∏Ä†§ÅÏÅ…ï—’…∏ÅÕ—Ö—ÃÏÅÙ∞)ùï—1ïŸï∞ËÅô’πç—•Ω∏Ä†§ÅÏÅ…ï—’…∏Å±ïŸï∞ÏÅÙ∞)ùï—a¿ËÅô’πç—•Ω∏Ä†§ÅÏÅ…ï—’…∏Å·¿ÏÅÙ∞)ùï—Mï±ïç—ïêËÅô’πç—•Ω∏Ä†§ÅÏÅ…ï—’…∏ÅÕï±ïç—ïêÏÅÙ∞)ùï—Öµï…ÑËÅô’πç—•Ω∏Ä†§ÅÏÅ…ï—’…∏ÅçÖµï…ÑÏÅÙ∞)ùï—Y•ï‹ËÅô’πç—•Ω∏Ä†§ÅÏÅ…ï—’…∏ÅŸ•ï‹ÏÅÙ∞)Öëë5Ωπï‰ËÅô’πç—•Ω∏Ä°ê§ÅÏ)çΩπÕ–ÅÿÄÙÅ5Ö—†π…Ω’πê°ê§Ï)•òÄ†Öÿ§Å…ï—’…∏Ï)Õ—Ö—îπµΩπï‰ÄÙÅ5Ö—†πµÖ‡†¿∞ÅÕ—Ö—îπµΩπï‰Ä¨Åÿ§Ï)•òÄ°ÿÄ¯Ä¿§Åâ…Ω≠ï]Ö…πïêÄÙÅôÖ±ÕîÏ)’¡ëÖ—ï!U†§Ï)Õç°ïë’±ïMÖŸî†§Ï)Ù∞)Õ¡ïπë5Ωπï‰ËÅô’πç—•Ω∏Ä°ê§ÅÏ)çΩπÕ–ÅÿÄÙÅ5Ö—†πµÖ‡†¿∞Å5Ö—†π…Ω’πê°ê§§Ï)•òÄ°Õ—Ö—îπµΩπï‰ÄÅÿ§Å…ï—’…∏ÅôÖ±ÕîÏ)Õ—Ö—îπµΩπï‰Ä¥ÙÅÿÏ)’¡ëÖ—ï!U†§Ï)Õç°ïë’±ïMÖŸî†§Ï)…ï—’…∏Å—…’îÏ)Ù∞)Öëëa¿ËÅô’πç—•Ω∏Ä°∏§ÅÏ)•òÄ†Ö∏§Å…ï—’…∏Ï)·¿Ä¨ÙÅ5Ö—†π…Ω’πê°∏§Ï)ç°ïç≠1ïŸï±U¿°—…’î§Ï)’¡ëÖ—ï!U†§Ï)Õç°ïë’±ïMÖŸî†§Ï)Ù∞)Õ°Ω›QΩÖÕ–ËÅÕ°Ω›QΩÖÕ–∞)Õï±ïç—QΩΩ∞ËÅÕï±ïç—QΩΩ∞∞)ç±ïÖ…QΩΩ∞ËÅç±ïÖ…QΩΩ∞∞)…ïçÖ±åËÅô’πç—•Ω∏Ä†§ÅÏÅç°Öπùïê†§ÏÅÙ∞)Õç°ïë’±ïMÖŸîËÅÕç°ïë’±ïMÖŸî∞)ÕÖŸï9Ω‹ËÅÕÖŸï9Ω‹∞)…ïÕï—A…Ωù…ïÕÃËÅ…ïÕï—•—‰∞)•πŸÖ±•ëÖ—îËÅô’πç—•Ω∏Ä†§ÅÏÅÖµïIïπëï…ï»π•πŸÖ±•ëÖ—î†§ÏÅÙ∞)…ïô…ïÕ°!UËÅ’¡ëÖ—ï!U∞)ÙÏ)•π•–†§Ï)Ù§†§Ï(