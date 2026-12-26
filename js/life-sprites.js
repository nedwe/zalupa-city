/* Zalupa City — pixel art of the living city: pedestrians, cars, traffic-light icon.
 * Adds S.people, S.cars and S.icons.life to window.Sprites after js/sprites.js.
 * Kept in a separate file so the main sprite set stays untouched.
 */
'use strict';

(function () {
  const S = window.Sprites;

  function make(size, fn) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    fn(x);
    return c;
  }

  function R(x, px, py, w, h, col) {
    x.fillStyle = col;
    x.fillRect(px, py, w, h);
  }

  function ellipse(x, cx, cy, rx, ry, col) {
    x.fillStyle = col;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      const dy = (y - cy) / ry;
      const v = 1 - dy * dy;
      if (v <= 0) continue;
      const w = Math.round(rx * Math.sqrt(v));
      if (w > 0) x.fillRect(Math.round(cx - w), y, w * 2, 1);
    }
  }

  /* ---------- Pedestrians: 6 looks x 4 views x 2 walk frames (12x16) ---------- */

  const OUTLINE = '#1a120d';
  const PEOPLE_LOOKS = [
    { skin: '#f2c69b', hair: '#3b2416', shirt: '#d94a3d', shirt2: '#a8352c', pants: '#3f4a6b', shoe: '#241a12' },
    { skin: '#e0a878', hair: '#1f1a16', shirt: '#3f7fd9', shirt2: '#2c5ca6', pants: '#33373f', shoe: '#1c1712' },
    { skin: '#f5d0aa', hair: '#b9793a', shirt: '#4fa05a', shirt2: '#357a40', pants: '#5a4634', shoe: '#2a1f16' },
    { skin: '#c98f66', hair: '#2a1c12', shirt: '#e8c84a', shirt2: '#b9972c', pants: '#3a3f56', shoe: '#211912' },
    { skin: '#eebd92', hair: '#6b4a2a', shirt: '#9a63d4', shirt2: '#7044a3', pants: '#2f3a4a', shoe: '#1d1712' },
    { skin: '#f0c090', hair: '#4a4a52', shirt: '#3fa6a0', shirt2: '#2a7a76', pants: '#4a3a2c', shoe: '#221a12' },
  ];

  function drawPerson(x, look, dir, frame) {
    // soft shadow under the feet
    ellipse(x, 6, 14.4, 4.2, 1.3, 'rgba(12, 20, 10, 0.32)');

    if (dir === 'down' || dir === 'up') {
      // head
      R(x, 3, 2, 6, 6, OUTLINE);
      if (dir === 'down') {
        R(x, 4, 3, 4, 1, look.hair);
        R(x, 3, 3, 1, 3, look.hair);
        R(x, 8, 3, 1, 3, look.hair);
        R(x, 4, 4, 4, 3, look.skin);
        R(x, 5, 5, 1, 1, OUTLINE);
        R(x, 7, 5, 1, 1, OUTLINE);
      } else {
        R(x, 4, 3, 4, 4, look.hair);
        R(x, 5, 3, 2, 1, look.shirt2);
        R(x, 5, 7, 2, 1, look.skin);
      }
      // torso and arms
      R(x, 2, 8, 8, 5, OUTLINE);
      R(x, 3, 8, 6, 4, look.shirt);
      R(x, 4, 8, 2, 1, look.shirt2);
      R(x, 3, 11, 6, 1, look.shirt2);
      R(x, 2, 9, 1, 3, look.shirt2);
      R(x, 9, 9, 1, 3, look.shirt2);
      R(x, 2, 12, 1, 1, look.skin);
      R(x, 9, 12, 1, 1, look.skin);
      // legs: two frames of a step
      if (frame === 0) {
        R(x, 3, 13, 2, 2, look.pants);
        R(x, 3, 15, 3, 1, look.shoe);
        R(x, 7, 13, 2, 1, look.pants);
        R(x, 7, 14, 3, 1, look.shoe);
      } else {
        R(x, 3, 13, 2, 1, look.pants);
        R(x, 3, 14, 3, 1, look.shoe);
        R(x, 7, 13, 2, 2, look.pants);
        R(x, 7, 15, 3, 1, look.shoe);
      }
      return;
    }

    // side view, facing right
    R(x, 4, 2, 5, 6, OUTLINE);
    R(x, 5, 3, 3, 4, look.hair);
    R(x, 6, 4, 2, 3, look.skin);
    R(x, 7, 5, 1, 1, OUTLINE);
    R(x, 4, 3, 1, 3, look.hair);
    // torso and arm
    R(x, 3, 8, 6, 5, OUTLINE);
    R(x, 4, 8, 4, 4, look.shirt);
    R(x, 4, 8, 2, 1, look.shirt2);
    R(x, 4, 11, 4, 1, look.shirt2);
    R(x, 5, 9, 2, 3, look.shirt2);
    R(x, 6, 12, 1, 1, look.skin);
    // legs: two frames of a step
    if (frame === 0) {
      R(x, 6, 13, 3, 2, look.pants);
      R(x, 7, 15, 3, 1, look.shoe);
      R(x, 3, 13, 2, 2, look.pants);
      R(x, 2, 15, 3, 1, look.shoe);
    } else {
      R(x, 6, 13, 3, 1, look.pants);
      R(x, 7, 14, 3, 1, look.shoe);
      R(x, 3, 13, 2, 2, look.pants);
      R(x, 2, 14, 3, 1, look.shoe);
    }
  }

  S.people = PEOPLE_LOOKS.map(function (look) {
    const down = [0, 1].map(function (f) { return make(12, function (x) { drawPerson(x, look, 'down', f); }); });
    const up = [0, 1].map(function (f) { return make(12, function (x) { drawPerson(x, look, 'up', f); }); });
    const side = [0, 1].map(function (f) { return make(12, function (x) { drawPerson(x, look, 'side', f); }); });
    const sideL = side.map(function (c) {
      return make(12, function (x) {
        x.save();
        x.translate(12, 0);
        x.scale(-1, 1);
        x.drawImage(c, 0, 0);
        x.restore();
      });
    });
    return { down: down, up: up, side: side, sideL: sideL };
  });

  /* ---------- Cars: 7 looks x 4 directions (16x16), drawn facing east first ---------- */

  const CAR_DARK = '#161310';
  const CAR_LOOKS = [
    { body: '#d94a3d', light: '#f08a6f', dark: '#9e2f26', kind: 'car' },
    { body: '#3f7fd9', light: '#7fb0f0', dark: '#2857a0', kind: 'car' },
    { body: '#e8c84a', light: '#fff0a0', dark: '#b08f24', kind: 'car' },
    { body: '#e8e2d4', light: '#ffffff', dark: '#a9a294', kind: 'car' },
    { body: '#4fa05a', light: '#86c98e', dark: '#31763b', kind: 'van' },
    { body: '#c9763a', light: '#eaa06a', dark: '#8f4d22', kind: 'van' },
    { body: '#8a63c9', light: '#b494e8', dark: '#5f3f99', kind: 'car' },
  ];

  function drawCarEast(x, look) {
    // shadow
    R(x, 2, 10, 13, 3, 'rgba(10, 12, 8, 0.3)');
    // wheels on both sides
    R(x, 4, 3, 3, 2, '#171513');
    R(x, 10, 3, 3, 2, '#171513');
    R(x, 4, 11, 3, 2, '#171513');
    R(x, 10, 11, 3, 2, '#171513');
    R(x, 5, 4, 1, 1, '#5b5f66');
    R(x, 11, 4, 1, 1, '#5b5f66');
    R(x, 5, 11, 1, 1, '#5b5f66');
    R(x, 11, 11, 1, 1, '#5b5f66');
    // body
    R(x, 2, 5, 13, 6, CAR_DARK);
    R(x, 3, 6, 11, 4, look.body);
    R(x, 3, 6, 11, 1, look.light);
    R(x, 3, 9, 11, 1, look.dark);
    if (look.kind === 'van') {
      // cargo box with a stripe and a small cab window
      R(x, 4, 6, 5, 4, look.dark);
      R(x, 4, 6, 5, 1, look.body);
      R(x, 9, 6, 1, 4, CAR_DARK);
      R(x, 10, 6, 1, 4, look.body);
      R(x, 11, 6, 2, 4, '#a9e3ff');
      R(x, 11, 6, 2, 1, '#e2f6ff');
    } else {
      // windshield, roof and rear window
      R(x, 9, 6, 2, 4, '#a9e3ff');
      R(x, 9, 6, 2, 1, '#e2f6ff');
      R(x, 5, 6, 4, 4, look.dark);
      R(x, 7, 6, 2, 4, look.body);
      R(x, 4, 6, 1, 4, '#7fb6d0');
    }
    // headlights and tail lights
    R(x, 14, 6, 1, 1, '#ffe9a0');
    R(x, 14, 9, 1, 1, '#ffe9a0');
    R(x, 2, 6, 1, 1, '#ff5a4d');
    R(x, 2, 9, 1, 1, '#ff5a4d');
  }

  // dirs: 0 = east, 1 = south, 2 = west, 3 = north
  S.cars = CAR_LOOKS.map(function (look) {
    const east = make(16, function (x) { drawCarEast(x, look); });
    const dirs = [east];
    for (let d = 1; d < 4; d++) {
      dirs.push(make(16, function (x) {
        x.save();
        x.translate(8, 8);
        x.rotate(d * Math.PI / 2);
        x.drawImage(east, -8, -8);
        x.restore();
      }));
    }
    return { dirs: dirs };
  });

  /* ---------- Living city icon (traffic light, button of the simulation settings) ---------- */

  S.icons.life = make(16, function (x) {
    R(x, 4, 1, 8, 12, '#0f0b08');
    R(x, 5, 2, 6, 10, '#2e231a');
    R(x, 5, 2, 6, 1, '#4a3a2b');
    R(x, 6, 3, 4, 2, '#ff5a4d');
    R(x, 6, 3, 1, 1, '#ffb0a0');
    R(x, 6, 6, 4, 2, '#f2c14e');
    R(x, 6, 6, 1, 1, '#fff0b0');
    R(x, 6, 9, 4, 2, '#7fe08f');
    R(x, 6, 9, 1, 1, '#d6ffd0');
    R(x, 7, 13, 2, 2, '#2e231a');
    R(x, 5, 15, 6, 1, '#0f0b08');
  });
})();
