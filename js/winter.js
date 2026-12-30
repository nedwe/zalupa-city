/* Zalupa City — winter and New Year decoration.
 * Turns on by itself in December, January and February.
 * Draws snow caps on roofs, snow patches on grass and roads, blinking
 * garlands on houses, ornaments on trees and falling snow over the screen.
 * Add ?winter=1 to the URL to preview it in any month, ?winter=0 to turn it off.
 */
'use strict';

window.Winter = (function () {
  const T = CONFIG.tileSize;
  const N = CONFIG.mapSize;
  const P = CONFIG.plotSize;
  const PN = Math.max(1, Math.round(N / P));

  function seasonOn() {
    try {
      const q = new URLSearchParams(window.location.search).get('winter');
      if (q === '1') return true;
      if (q === '0') return false;
    } catch (e) { /* old browsers */ }
    const m = new Date().getMonth();
    return m === 11 || m === 0 || m === 1;
  }

  const ON = seasonOn();
  const SNOW = '#eef6ff';
  const SNOW_SH = '#c4dcf2';
  const BULBS = ['#ff5d5d', '#ffd93d', '#5dd6ff', '#7dff8a', '#ff8ae8'];

  let reducedMotion = false;
  try {
    const mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq) {
      reducedMotion = !!mq.matches;
      if (mq.addEventListener) mq.addEventListener('change', function (ev) { reducedMotion = !!ev.matches; });
    }
  } catch (e) { /* no matchMedia */ }

  /* ---------- snow caps: pixel rects inside a 32x32 tile ---------- */

  const CAPS = {
    house: [[10, 2, 12, 2], [7, 4, 18, 2], [5, 6, 22, 1], [20, 1, 7, 2]],
    house2: [[10, 2, 12, 2], [7, 4, 18, 2], [5, 6, 22, 1], [20, 1, 7, 2]],
    house3: [[10, 2, 12, 2], [7, 4, 18, 2], [5, 6, 22, 1], [20, 1, 7, 2]],
    house4: [[10, 2, 12, 2], [7, 4, 18, 2], [5, 6, 22, 1], [20, 1, 7, 2]],
    apartment: [[3, 2, 26, 3]],
    shop: [[9, 2, 14, 2], [2, 8, 28, 2]],
    cafe: [[11, 1, 10, 2], [3, 9, 26, 2]],
    school: [[10, 0, 12, 3], [2, 9, 28, 2]],
    hospital: [[11, 0, 10, 2], [2, 8, 28, 2]],
    factory: [[4, 7, 8, 2], [12, 7, 8, 2], [20, 7, 8, 2], [20, 1, 7, 2]],
    farm: [[8, 7, 10, 2], [6, 9, 15, 1], [23, 8, 6, 2]],
    park: [[3, 6, 26, 2], [5, 7, 5, 2], [22, 7, 5, 2]],
    powerplant: [[4, 3, 9, 2], [18, 3, 9, 2]],
    tree: [[13, 2, 6, 1], [11, 3, 10, 3], [8, 5, 16, 2]],
    fountain: [[7, 19, 18, 2]],
    police: [[3, 8, 26, 2]],
    fire: [[3, 8, 26, 2]],
    coop: [[3, 7, 22, 2]],
    cowshed: [[8, 6, 16, 2], [6, 8, 20, 1]],
    pigsty: [[6, 8, 20, 2]],
    sheepfold: [[6, 8, 20, 2]],
    mill: [[9, 8, 15, 2]],
    bakery: [[21, 1, 5, 2], [5, 11, 20, 2]],
    dairy: [[3, 7, 19, 2]],
    sawmill: [[2, 7, 22, 2]],
    textile: [[20, 2, 5, 2], [4, 11, 24, 2]],
    treatment: [[4, 8, 11, 2]],
    bench: [[6, 13, 20, 2], [7, 21, 18, 1]],
    lamppost: [[14, 5, 4, 2]],
    statue: [[12, 7, 8, 2], [14, 6, 4, 1]],
  };

  /* ---------- garland bulbs and tree ornaments (pixel positions) ---------- */

  const GARLANDS = {
    house: [[6, 12], [10, 12], [14, 12], [18, 12], [22, 12], [26, 12]],
    house2: [[6, 12], [10, 12], [14, 12], [18, 12], [22, 12], [26, 12]],
    house3: [[6, 12], [10, 12], [14, 12], [18, 12], [22, 12], [26, 12]],
    house4: [[6, 12], [10, 12], [14, 12], [18, 12], [22, 12], [26, 12]],
    apartment: [[4, 5], [8, 5], [12, 5], [16, 5], [20, 5], [24, 5], [27, 5]],
    shop: [[4, 8], [8, 8], [12, 8], [16, 8], [20, 8], [24, 8], [28, 8]],
    cafe: [[4, 10], [8, 10], [12, 10], [16, 10], [20, 10], [24, 10], [28, 10]],
    school: [[4, 11], [9, 11], [14, 11], [18, 11], [23, 11], [28, 11]],
    hospital: [[5, 11], [10, 11], [15, 11], [20, 11], [25, 11]],
    park: [[5, 7], [9, 8], [22, 7], [26, 8]],
    coop: [[4, 9], [8, 9], [12, 9], [16, 9], [20, 9], [24, 9]],
    cowshed: [[7, 9], [11, 8], [15, 8], [19, 8], [23, 9]],
    mill: [[10, 10], [14, 10], [18, 10], [22, 10]],
    bakery: [[5, 13], [10, 13], [15, 13], [20, 13], [24, 13]],
    dairy: [[4, 9], [8, 9], [12, 9], [16, 9], [20, 9]],
    sawmill: [[3, 9], [8, 9], [13, 9], [18, 9], [22, 9]],
    textile: [[5, 13], [10, 13], [15, 13], [20, 13], [25, 13]],
    tree: [[10, 10], [15, 8], [20, 10], [12, 15], [18, 15], [16, 17], [14, 12], [21, 13]],
  };

  /* ---------- static decoration: snow and stars, painted into the map cache ---------- */

  function drawStatic(ctx, state) {
    if (!ON) return;
    const tiles = state.tiles;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (!t) continue;
      const gx = i % N;
      const gy = (i - gx) / N;
      const x = gx * T;
      const y = gy * T;

      if (t === 'road') {
        const up = gy > 0 && tiles[i - N] === 'road';
        const left = gx > 0 && tiles[i - 1] === 'road';
        ctx.fillStyle = 'rgba(238, 246, 255, 0.5)';
        if (!up) {
          ctx.fillRect(x + 2, y + 1, 12, 2);
          ctx.fillRect(x + 18, y + 1, 10, 1);
        }
        if (!left) ctx.fillRect(x + 1, y + 4, 2, 8);
        continue;
      }

      const caps = CAPS[t];
      if (caps) {
        ctx.fillStyle = SNOW_SH;
        for (let k = 0; k < caps.length; k++) {
          const c = caps[k];
          ctx.fillRect(x + c[0], y + c[1] + c[3], c[2], 1);
        }
        ctx.fillStyle = SNOW;
        for (let k = 0; k < caps.length; k++) {
          const c = caps[k];
          ctx.fillRect(x + c[0], y + c[1], c[2], c[3]);
        }
      }

      if (t === 'tree') {
        // golden star on top of the New Year tree
        ctx.fillStyle = '#ffe14d';
        ctx.fillRect(x + 15, y + 1, 2, 2);
        ctx.fillRect(x + 16, y + 0, 1, 1);
        ctx.fillRect(x + 14, y + 2, 4, 1);
      }
    }

    // light snow patches on open, owned grass
    ctx.fillStyle = 'rgba(238, 246, 255, 0.28)';
    for (let gy = 0; gy < N; gy++) {
      for (let gx = 0; gx < N; gx++) {
        const i = gy * N + gx;
        if (tiles[i]) continue;
        if (state.owned) {
          const px = Math.floor(gx / P);
          const py = Math.floor(gy / P);
          if (state.owned[py * PN + px] !== 1) continue;
        }
        const h = ((gx * 73856093) ^ (gy * 19349663)) >>> 0;
        if (h % 5 !== 0) continue;
        const sx = gx * T + 3 + (h % 20);
        const sy = gy * T + 5 + ((h >> 5) % 20);
        const w = 4 + ((h >> 9) % 6);
        ctx.fillRect(sx, sy, w, 2);
        ctx.fillRect(sx + 1, sy - 1, w - 2, 1);
      }
    }
  }

  /* ---------- live decoration: blinking garlands on visible buildings ---------- */

  function drawWorld(ctx, time, gx0, gy0, gx1, gy1) {
    if (!ON) return;
    const zc = window.ZC;
    if (!zc || typeof zc.getState !== 'function') return;
    const state = zc.getState();
    if (!state || !state.tiles) return;
    const tiles = state.tiles;
    const step = Math.floor(time / 320);

    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const t = tiles[gy * N + gx];
        const bulbs = GARLANDS[t];
        if (!bulbs) continue;
        const x = gx * T;
        const y = gy * T;
        for (let k = 0; k < bulbs.length; k++) {
          const bx = x + bulbs[k][0];
          const by = y + bulbs[k][1];
          const lit = reducedMotion ? true : ((step + k + gx + gy) % 3 !== 0);
          const col = BULBS[(k + gx + gy) % BULBS.length];
          ctx.fillStyle = '#2a1c12';
          ctx.fillRect(bx - 1, by - 1, 4, 4);
          ctx.fillStyle = lit ? col : '#5a3a28';
          ctx.fillRect(bx, by, 2, 2);
          if (lit) {
            ctx.fillStyle = 'rgba(255, 248, 200, 0.6)';
            ctx.fillRect(bx, by, 1, 1);
          }
        }
      }
    }
  }

  /* ---------- falling snow in screen space ---------- */

  const FLAKES = [];
  function initFlakes() {
    for (let i = 0; i < 80; i++) {
      FLAKES.push({
        x: Math.random(),
        y: Math.random(),
        speed: 22 + Math.random() * 55,
        size: Math.random() < 0.75 ? 2 : 3,
        amp: 6 + Math.random() * 16,
        sway: 900 + Math.random() * 1800,
        phase: Math.random() * 6.283,
        alpha: 0.55 + Math.random() * 0.4,
      });
    }
  }

  function drawScreen(ctx, view, time) {
    if (!ON) return;
    const count = reducedMotion ? 30 : FLAKES.length;
    const w = view.w;
    const h = view.h;
    const t = time * (reducedMotion ? 0.3 : 1);
    for (let i = 0; i < count; i++) {
      const f = FLAKES[i];
      const y = ((f.y * (h + 16) + t * 0.001 * f.speed) % (h + 16)) - 8;
      const x = f.x * w + Math.sin(t / f.sway + f.phase) * (reducedMotion ? 2 : f.amp);
      ctx.fillStyle = 'rgba(245, 250, 255, ' + f.alpha.toFixed(2) + ')';
      ctx.fillRect(Math.round(x), Math.round(y), f.size, f.size);
      if (f.size > 2) {
        ctx.fillStyle = 'rgba(196, 220, 242, ' + (f.alpha * 0.7).toFixed(2) + ')';
        ctx.fillRect(Math.round(x) + 1, Math.round(y) + 1, 1, 1);
      }
    }
  }

  /* ---------- HUD decoration ---------- */

  function initDom() {
    document.documentElement.classList.add('winter');
    const hud = document.getElementById('hud');
    if (!hud) return;
    const lights = document.createElement('div');
    lights.className = 'winter-lights';
    lights.setAttribute('aria-hidden', 'true');
    hud.appendChild(lights);
    const strip = document.createElement('div');
    strip.className = 'winter-strip';
    strip.textContent = '\u2744 С Новым годом! Зима в городе \u2744';
    hud.appendChild(strip);
  }

  if (ON) {
    initFlakes();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initDom);
    else initDom();
  }

  return {
    active: ON,
    drawStatic: drawStatic,
    drawWorld: drawWorld,
    drawScreen: drawScreen,
  };
})();
