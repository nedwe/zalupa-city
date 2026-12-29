/* Zalupa City — pixel sprites of the city expansion.
 * Crops (4 growth stages each), animals, new buildings, resource icons.
 * Painted pixel by pixel on canvases, no images and no emoji.
 */
'use strict';

(function () {
  const S = window.Sprites;
  if (!S) return;
  S.buildings = S.buildings || {};
  S.icons = S.icons || {};

  function make(w, h, fn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    fn(x);
    return c;
  }

  function R(x, px, py, w, h, col) {
    x.fillStyle = col;
    x.fillRect(px, py, w, h);
  }

  function E(x, cx, cy, rx, ry, col) {
    x.fillStyle = col;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      const dy = (y - cy) / ry;
      const v = 1 - dy * dy;
      if (v <= 0) continue;
      const w = Math.round(rx * Math.sqrt(v));
      if (w > 0) x.fillRect(Math.round(cx - w), y, w * 2, 1);
    }
  }

  const OUT = '#3b2a20';
  const SHADOW = 'rgba(20,40,20,0.25)';

  /* ---------- Field soil (full tile) ---------- */

  S.buildings.field = make(32, 32, function (x) {
    R(x, 0, 0, 32, 32, '#6f4d2c');
    R(x, 0, 0, 32, 2, '#57391f');
    R(x, 0, 30, 32, 2, '#57391f');
    R(x, 0, 0, 2, 32, '#57391f');
    R(x, 30, 0, 2, 32, '#57391f');
    for (let i = 0; i < 4; i++) {
      const y = 5 + i * 6;
      R(x, 3, y, 26, 2, '#5a3c21');
      R(x, 3, y - 1, 26, 1, '#85603a');
      for (let k = 0; k < 5; k++) R(x, 6 + k * 5, y + 2, 2, 1, '#4d3520');
    }
  });

  /* ---------- Crops: 4 stages each ---------- */

  S.crops = {};
  const CROP_COLORS = {
    wheat: { leaf: '#6fae43', crop: '#e8c84a', dark: '#b8922b' },
    corn: { leaf: '#5fa33c', crop: '#f2d24a', dark: '#b8902a' },
    carrot: { leaf: '#5fae4a', crop: '#f08a2e', dark: '#b85f18' },
    potato: { leaf: '#4f9a42', crop: '#d9b47a', dark: '#9a7a45' },
    pumpkin: { leaf: '#4f9a42', crop: '#f08a2e', dark: '#b05a18' },
  };

  function cropStage(crop, stage) {
    const col = CROP_COLORS[crop];
    return make(32, 32, function (x) {
      const rows = [8, 15, 22, 29];
      if (stage === 0) {
        // sprouts
        rows.forEach(function (by, i) {
          const bx = 5 + i * 7;
          R(x, bx, by - 3, 2, 4, col.leaf);
          R(x, bx - 2, by - 4, 3, 2, '#86c95a');
          R(x, bx + 1, by - 5, 2, 2, '#86c95a');
        });
        return;
      }
      const h = stage === 1 ? 9 : (stage === 2 ? 13 : 15);
      rows.forEach(function (by, i) {
        const bx = 4 + i * 7;
        const top = by - h;
        // stalk
        R(x, bx + 1, top, 2, h, col.leaf);
        R(x, bx, top + 2, 1, 3, col.leaf);
        R(x, bx + 3, top + 4, 1, 3, col.leaf);
        if (crop === 'wheat' && stage >= 2) {
          R(x, bx - 1, top - 3, 4, 5, col.crop);
          R(x, bx, top - 5, 2, 3, col.crop);
          R(x, bx + 1, top, 1, 3, col.dark);
          R(x, bx - 1, top - 3, 1, 2, '#fff0a0');
        } else if (crop === 'corn' && stage >= 2) {
          R(x, bx, top - 2, 5, 2, col.leaf);
          R(x, bx - 2, top + 2, 3, 2, col.leaf);
          R(x, bx + 2, top + 1, 3, 7, col.crop);
          R(x, bx + 3, top + 2, 1, 5, col.dark);
          R(x, bx + 4, top + 1, 1, 6, '#fff0a0');
        } else if (crop === 'carrot' && stage >= 2) {
          R(x, bx - 2, top - 2, 3, 2, col.leaf);
          R(x, bx, top - 3, 3, 2, col.leaf);
          R(x, bx + 2, top - 1, 3, 2, col.leaf);
          if (stage === 3) { R(x, bx, by - 5, 4, 4, col.crop); R(x, bx + 2, by - 1, 2, 2, col.dark); }
        } else if (crop === 'potato') {
          R(x, bx - 2, top + 3, 7, 4, col.leaf);
          R(x, bx - 1, top + 1, 5, 3, '#63b451');
          if (stage === 3) {
            R(x, bx - 2, by - 3, 3, 2, col.crop);
            R(x, bx + 2, by - 4, 3, 3, col.crop);
            R(x, bx, top + 5, 2, 2, '#f4e9a0');
          }
        } else if (crop === 'pumpkin') {
          R(x, bx - 3, top + 5, 8, 4, col.leaf);
          R(x, bx - 4, top + 7, 4, 2, '#63b451');
          if (stage === 3) {
            E(x, bx + 1, by - 4, 5, 4, col.crop);
            R(x, bx, by - 8, 2, 2, col.leaf);
            R(x, bx - 2, by - 5, 1, 4, '#ffc060');
            R(x, bx + 3, by - 6, 1, 5, col.dark);
          }
        }
      });
    });
  }

  ['wheat', 'corn', 'carrot', 'potato', 'pumpkin'].forEach(function (crop) {
    S.crops[crop] = [0, 1, 2, 3].map(function (st) { return cropStage(crop, st); });
  });

  /* ---------- Animals (small, animated on the map) ---------- */

  S.animals = {};

  S.animals.chicken = make(12, 12, function (x) {
    R(x, 1, 10, 10, 1, 'rgba(0,0,0,0.25)');
    R(x, 2, 4, 7, 6, OUT);
    R(x, 3, 5, 5, 4, '#ffffff');
    R(x, 5, 2, 3, 3, OUT);
    R(x, 6, 3, 2, 2, '#ffffff');
    R(x, 6, 1, 2, 2, '#e04a3a');   // comb
    R(x, 8, 4, 1, 1, '#2a1a0c');   // eye
    R(x, 8, 5, 2, 1, '#f2a23a');   // beak
    R(x, 1, 5, 1, 2, '#e8e2d2');
    R(x, 4, 9, 1, 1, '#f2a23a');   // legs
    R(x, 6, 9, 1, 1, '#f2a23a');
  });

  S.animals.cow = make(18, 14, function (x) {
    R(x, 1, 12, 16, 1, 'rgba(0,0,0,0.25)');
    R(x, 2, 4, 12, 8, OUT);
    R(x, 3, 5, 10, 6, '#f4f0e6');
    R(x, 5, 6, 3, 2, '#2b2b2b');
    R(x, 9, 8, 3, 3, '#2b2b2b');
    R(x, 12, 3, 5, 6, OUT);
    R(x, 13, 4, 3, 4, '#f4f0e6');
    R(x, 12, 2, 2, 2, '#e8dcc0');
    R(x, 15, 2, 2, 2, '#e8dcc0');
    R(x, 14, 5, 1, 1, '#2a1a0c');
    R(x, 13, 7, 3, 2, '#f2a0a0'); // nose
    R(x, 3, 11, 2, 2, '#3b2a20');
    R(x, 11, 11, 2, 2, '#3b2a20');
  });

  S.animals.pig = make(16, 12, function (x) {
    R(x, 1, 10, 14, 1, 'rgba(0,0,0,0.25)');
    R(x, 2, 4, 10, 6, OUT);
    R(x, 3, 5, 8, 4, '#f2a6b0');
    R(x, 10, 3, 5, 5, OUT);
    R(x, 11, 4, 3, 3, '#f2a6b0');
    R(x, 12, 5, 2, 2, '#e07f8f'); // snout
    R(x, 11, 4, 1, 1, '#2a1a0c');
    R(x, 9, 2, 2, 2, '#e07f8f');
    R(x, 3, 2, 2, 2, '#e07f8f');
    R(x, 4, 9, 2, 2, '#c97480');
    R(x, 8, 9, 2, 2, '#c97480');
  });

  S.animals.sheep = make(16, 13, function (x) {
    R(x, 1, 11, 14, 1, 'rgba(0,0,0,0.25)');
    R(x, 2, 3, 10, 8, OUT);
    R(x, 3, 4, 8, 6, '#f6f3ea');
    E(x, 6, 3, 4, 2, '#f6f3ea');
    R(x, 4, 8, 3, 3, '#e6e2d6');
    R(x, 10, 4, 4, 5, OUT);
    R(x, 11, 5, 2, 3, '#4a3a30');
    R(x, 9, 2, 2, 2, '#4a3a30');
    R(x, 11, 6, 1, 1, '#ffffff');
    R(x, 4, 10, 2, 2, '#3b2a20');
    R(x, 8, 10, 2, 2, '#3b2a20');
  });

  /* ---------- New buildings (32x32) ---------- */

  // Chicken coop: little wooden house with a red roof and straw.
  S.buildings.coop = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 5, 12, 18, 16, OUT);
    R(x, 6, 13, 16, 14, '#c99a5e');
    R(x, 18, 13, 4, 14, '#a87c46');
    for (let i = 0; i < 4; i++) R(x, 6, 17 + i * 3, 16, 1, '#a87c46');
    R(x, 3, 8, 22, 5, OUT);
    R(x, 4, 9, 20, 3, '#b5452f');
    R(x, 2, 12, 24, 2, OUT);
    R(x, 3, 12, 22, 1, '#d05a3f');
    R(x, 10, 19, 7, 9, OUT);
    R(x, 11, 20, 5, 8, '#4a2c1f');
    R(x, 11, 24, 5, 1, '#2b1a12');
    R(x, 8, 15, 2, 2, '#ffe9a8');
    R(x, 23, 22, 7, 2, '#3b2a20');
    R(x, 23, 20, 7, 4, '#e3c14b');
    R(x, 23, 21, 7, 1, '#b8922b');
    R(x, 25, 17, 1, 3, '#e3c14b');
    R(x, 27, 16, 1, 4, '#e3c14b');
    R(x, 26, 25, 4, 5, '#8a6538');
    R(x, 27, 25, 2, 5, '#6b4a2c');
  });

  // Cowshed: red barn with white trim.
  S.buildings.cowshed = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 3, 14, 26, 15, OUT);
    R(x, 4, 15, 24, 13, '#b03a2e');
    R(x, 24, 15, 4, 13, '#8f2f25');
    for (let i = 0; i < 5; i++) R(x, 4, 18 + i * 2, 24, 1, '#93302a');
    for (let i = 0; i < 4; i++) {
      const w = 16 + i * 4;
      R(x, 16 - w / 2, 7 + i, w, 2, i === 3 ? '#5e2a1f' : '#8a3a2f');
    }
    R(x, 2, 14, 28, 2, OUT);
    R(x, 13, 10, 6, 4, '#f4f0e6');
    R(x, 14, 11, 4, 2, '#ffd75e');
    R(x, 7, 19, 11, 10, OUT);
    R(x, 8, 20, 9, 8, '#f7f0e1');
    R(x, 12, 20, 1, 8, OUT);
    R(x, 8, 24, 9, 1, '#b03a2e');
    R(x, 22, 21, 4, 3, '#ffd75e');
  });

  // Pigsty: low pen with fence, mud and a wooden shelter.
  S.buildings.pigsty = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 4, 24, 24, 6, '#7a5634');
    R(x, 6, 26, 8, 3, '#5a3d24');
    R(x, 16, 27, 9, 2, '#5a3d24');
    R(x, 6, 12, 14, 12, OUT);
    R(x, 7, 13, 12, 10, '#a87c46');
    R(x, 4, 9, 18, 4, OUT);
    R(x, 5, 10, 16, 2, '#6d4a5a');
    R(x, 9, 17, 8, 7, OUT);
    R(x, 10, 18, 6, 6, '#4a2c1f');
    R(x, 23, 20, 6, 4, '#3b2a20');
    R(x, 23, 17, 1, 7, '#8a6538');
    R(x, 26, 17, 1, 7, '#8a6538');
    R(x, 29, 17, 1, 7, '#8a6538');
    R(x, 23, 18, 7, 1, '#8a6538');
    R(x, 23, 21, 7, 1, '#8a6538');
  });

  // Sheepfold: fenced meadow with a small hay shed.
  S.buildings.sheepfold = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 3, 23, 26, 7, '#7fae5a');
    R(x, 5, 25, 6, 2, '#6b9a4c');
    R(x, 18, 26, 8, 2, '#6b9a4c');
    R(x, 5, 13, 13, 11, OUT);
    R(x, 6, 14, 11, 9, '#d9c8a0');
    for (let i = 0; i < 3; i++) R(x, 6, 16 + i * 3, 11, 1, '#b8a67e');
    R(x, 3, 10, 17, 4, OUT);
    R(x, 4, 11, 15, 2, '#6d8f4a');
    R(x, 10, 18, 5, 6, OUT);
    R(x, 11, 19, 3, 5, '#4a2c1f');
    for (let i = 0; i < 5; i++) {
      R(x, 3 + i * 6, 18, 1, 11, '#8a6538');
      R(x, 3 + i * 6, 20, 1, 7, '#6b4a2c');
    }
    R(x, 3, 20, 28, 1, '#8a6538');
    R(x, 3, 26, 28, 1, '#8a6538');
    R(x, 21, 15, 6, 5, '#e3c14b');
    R(x, 22, 13, 4, 2, '#e3c14b');
    R(x, 21, 17, 6, 1, '#b8922b');
  });

  // Windmill with four sails.
  S.buildings.mill = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 11, 12, 11, 18, OUT);
    R(x, 12, 13, 9, 16, '#d9c8a0');
    R(x, 19, 13, 2, 16, '#b8a67e');
    for (let i = 0; i < 3; i++) R(x, 12, 17 + i * 4, 9, 1, '#b8a67e');
    R(x, 9, 9, 15, 4, OUT);
    R(x, 10, 10, 13, 2, '#8a3a2f');
    R(x, 13, 23, 5, 6, OUT);
    R(x, 14, 24, 3, 5, '#5a3a22');
    R(x, 15, 16, 3, 3, '#ffd75e');
    // sails
    const cx = 16, cy = 9;
    R(x, cx - 1, cy - 1, 3, 3, OUT);
    R(x, cx, cy, 1, 1, '#f2c14e');
    R(x, cx, cy - 8, 2, 8, '#8a6538');
    R(x, cx, cy + 1, 2, 8, '#8a6538');
    R(x, cx - 8, cy, 8, 2, '#8a6538');
    R(x, cx + 1, cy, 8, 2, '#8a6538');
    R(x, cx + 2, cy - 8, 4, 5, '#f4ead0');
    R(x, cx - 6, cy + 2, 5, 4, '#f4ead0');
    R(x, cx + 2, cy + 3, 4, 5, '#e3d6b8');
    R(x, cx - 6, cy - 6, 5, 4, '#e3d6b8');
    R(x, cx + 1, cy - 8, 1, 6, '#b8a67e');
    R(x, cx - 7, cy + 2, 6, 1, '#b8a67e');
    R(x, cx + 1, cy + 3, 6, 1, '#b8a67e');
    R(x, cx - 7, cy - 6, 1, 5, '#b8a67e');
  });

  // Bakery: warm house with awning and bread sign.
  S.buildings.bakery = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 21, 2, 5, 10, OUT);
    R(x, 22, 4, 3, 8, '#b06a48');
    R(x, 22, 6, 3, 1, '#8a4d33');
    R(x, 21, 2, 5, 2, '#3b2a20');
    R(x, 4, 12, 22, 17, OUT);
    R(x, 5, 13, 20, 15, '#f0d9a8');
    R(x, 22, 13, 3, 15, '#d4b982');
    for (let i = 0; i < 3; i++) R(x, 5, 16 + i * 4, 20, 1, '#d4b982');
    R(x, 2, 8, 26, 6, OUT);
    R(x, 3, 9, 24, 4, '#b5452f');
    R(x, 3, 9, 24, 1, '#d05a3f');
    for (let i = 0; i < 4; i++) {
      R(x, 5 + i * 6, 13, 4, 4, '#f4ead0');
      R(x, 5 + i * 6, 13, 4, 1, '#b06a48');
    }
    R(x, 13, 20, 6, 8, OUT);
    R(x, 14, 21, 4, 7, '#7a4a2b');
    R(x, 15, 18, 2, 2, '#ffd75e');
    R(x, 7, 20, 4, 4, '#8fd3ff');
    R(x, 7, 20, 4, 1, '#cdeeff');
    R(x, 20, 20, 4, 4, '#8fd3ff');
    R(x, 20, 20, 4, 1, '#cdeeff');
    // sign with a loaf
    R(x, 5, 24, 7, 4, OUT);
    R(x, 6, 25, 5, 2, '#e8b25a');
    R(x, 7, 26, 3, 1, '#a86a2a');
  });

  // Dairy plant: white-blue building with a milk tank.
  S.buildings.dairy = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 4, 12, 17, 17, OUT);
    R(x, 5, 13, 15, 15, '#eef3f7');
    R(x, 17, 13, 3, 15, '#c7d6e2');
    R(x, 3, 8, 19, 5, OUT);
    R(x, 4, 9, 17, 3, '#3f7fb5');
    R(x, 4, 9, 17, 1, '#6aa8d8');
    for (let i = 0; i < 2; i++) {
      R(x, 7 + i * 6, 16, 4, 4, OUT);
      R(x, 8 + i * 6, 17, 2, 2, '#8fd3ff');
    }
    R(x, 9, 22, 6, 7, OUT);
    R(x, 10, 23, 4, 6, '#4a6f8f');
    // milk tank
    R(x, 21, 14, 9, 15, OUT);
    R(x, 22, 15, 7, 13, '#dfe8ee');
    R(x, 22, 15, 2, 13, '#f7fbfd');
    R(x, 22, 20, 7, 1, '#b8c6d0');
    R(x, 24, 18, 3, 4, '#3f7fb5');
    R(x, 25, 19, 1, 2, '#eef3f7');
    E(x, 25.5, 14, 4, 2, '#c7d6e2');
    R(x, 24, 11, 3, 2, '#3f7fb5');
  });

  // Logging camp (делянка): pines, a stump and a pile of logs.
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
  S.buildings.sawmill = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 4, 12, 18, 17, OUT);
    R(x, 5, 13, 16, 15, '#b08a56');
    for (let i = 0; i < 4; i++) R(x, 5, 16 + i * 3, 16, 1, '#8f6c3e');
    R(x, 2, 8, 22, 5, OUT);
    R(x, 3, 9, 20, 3, '#5c7a4a');
    R(x, 3, 9, 20, 1, '#7a9a62');
    R(x, 9, 20, 7, 9, OUT);
    R(x, 10, 21, 5, 8, '#4a2c1f');
    R(x, 12, 20, 1, 9, '#4a2c1f');
    // logs
    R(x, 22, 25, 9, 4, OUT);
    R(x, 23, 26, 7, 2, '#a87c46');
    R(x, 23, 22, 9, 4, OUT);
    R(x, 24, 23, 7, 2, '#c99a5e');
    E(x, 23, 24, 2, 2, '#e3c14b');
    E(x, 24, 27, 2, 2, '#d1a93a');
    // saw blade
    E(x, 24, 15, 5, 5, OUT);
    E(x, 24, 15, 4, 4, '#c9d2da');
    E(x, 24, 15, 1, 1, '#5b6470');
    R(x, 24, 9, 1, 3, '#5b6470');
    R(x, 24, 18, 1, 3, '#5b6470');
  });

  // Textile factory: teal body with spools and cloth stripes.
  S.buildings.textile = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 20, 3, 5, 10, OUT);
    R(x, 21, 5, 3, 8, '#8a5a48');
    R(x, 20, 3, 5, 2, '#3b2a20');
    R(x, 3, 12, 26, 17, OUT);
    R(x, 4, 13, 24, 15, '#3f7f8f');
    R(x, 24, 13, 4, 15, '#2f6472');
    R(x, 4, 13, 24, 2, '#5aa0b0');
    for (let i = 0; i < 3; i++) {
      R(x, 6 + i * 8, 17, 5, 4, OUT);
      R(x, 7 + i * 8, 18, 3, 2, '#ffe9a8');
    }
    R(x, 11, 23, 8, 9, OUT);
    R(x, 12, 24, 6, 8, '#7a4a2b');
    R(x, 14, 24, 1, 8, '#5a321c');
    // cloth rolls
    R(x, 20, 22, 8, 7, OUT);
    R(x, 21, 23, 6, 2, '#b57cff');
    R(x, 21, 25, 6, 2, '#5cc8ff');
    R(x, 21, 27, 6, 1, '#f2c14e');
    R(x, 5, 24, 4, 4, '#8a6538');
    R(x, 5, 25, 4, 1, '#c99a5e');
  });

  // Water treatment plant: blue tanks and pipes.
  S.buildings.treatment = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 3, 22, 26, 7, OUT);
    R(x, 4, 23, 24, 5, '#9aa4b0');
    R(x, 4, 25, 24, 1, '#7c8794');
    // big tank
    R(x, 4, 9, 11, 15, OUT);
    R(x, 5, 10, 9, 13, '#cfe0ea');
    R(x, 5, 10, 2, 13, '#eef6fa');
    R(x, 5, 15, 9, 1, '#9ab4c4');
    R(x, 5, 19, 9, 1, '#9ab4c4');
    E(x, 9.5, 10, 4, 2, '#8fb9cc');
    R(x, 5, 12, 9, 2, '#6aa8d8');
    // small tank
    R(x, 18, 12, 10, 12, OUT);
    R(x, 19, 13, 8, 10, '#cfe0ea');
    R(x, 19, 13, 2, 10, '#eef6fa');
    R(x, 19, 17, 8, 1, '#9ab4c4');
    R(x, 19, 15, 8, 2, '#6aa8d8');
    // pipes
    R(x, 15, 17, 3, 2, '#5b6470');
    R(x, 11, 27, 2, 3, '#5b6470');
    R(x, 22, 24, 2, 3, '#5b6470');
    E(x, 12, 30, 2, 1, '#3f7fb5');
    E(x, 23, 28, 2, 1, '#3f7fb5');
    // cleaner sparkle
    R(x, 24, 8, 2, 2, '#b9f0c0');
    R(x, 23, 9, 4, 1, '#b9f0c0');
  });

  // Police station: stone building with a blue stripe and a badge sign.
  // Decorative fountain: stone basin, blue water, central bowl and a water jet.
  S.buildings.fountain = make(32, 32, function (x) {
    E(x, 16, 29, 12, 2, SHADOW);
    // outer stone basin
    E(x, 16, 23, 13, 6, OUT);
    E(x, 16, 22, 12, 5, '#c3cad4');
    E(x, 16, 21, 12, 3, '#e4e9f0');
    // water in the basin
    E(x, 16, 22, 10, 3.5, '#2f7fc4');
    E(x, 16, 21, 9, 2.5, '#4fa8e6');
    R(x, 9, 21, 4, 1, '#a6dcff');
    R(x, 19, 23, 4, 1, '#8ccdf8');
    R(x, 13, 24, 3, 1, '#8ccdf8');
    // stone pedestal
    R(x, 14, 12, 4, 10, OUT);
    R(x, 15, 12, 2, 10, '#d7dde6');
    R(x, 15, 12, 1, 10, '#f1f4f8');
    // upper bowl
    E(x, 16, 12, 6, 2, OUT);
    E(x, 16, 11, 5, 1.5, '#e4e9f0');
    E(x, 16, 11, 4, 1, '#4fa8e6');
    // water jet and falling drops
    R(x, 15, 5, 2, 6, '#bfe7ff');
    R(x, 15, 3, 2, 2, '#e8f7ff');
    R(x, 13, 6, 2, 1, '#9ad4ff');
    R(x, 17, 6, 2, 1, '#9ad4ff');
    R(x, 12, 8, 2, 1, '#7cc4f5');
    R(x, 18, 8, 2, 1, '#7cc4f5');
    R(x, 11, 10, 2, 1, '#6fb8ee');
    R(x, 19, 10, 2, 1, '#6fb8ee');
    R(x, 12, 13, 1, 2, '#bfe7ff');
    R(x, 19, 13, 1, 2, '#bfe7ff');
    // rim highlights
    R(x, 7, 27, 3, 1, '#eef2f7');
    R(x, 22, 27, 3, 1, '#eef2f7');
  });
  S.buildings.police = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 3, 11, 26, 19, OUT);
    R(x, 4, 12, 24, 17, '#5b6c84');
    R(x, 4, 12, 24, 2, '#71849e');
    R(x, 24, 12, 4, 17, '#45536a');
    R(x, 2, 9, 28, 3, OUT);
    R(x, 3, 10, 26, 2, '#3f6aa8');
    R(x, 3, 10, 26, 1, '#5b8fd8');
    R(x, 11, 0, 10, 10, OUT);
    R(x, 12, 1, 8, 8, '#f4f1e8');
    R(x, 15, 2, 2, 6, '#f2c14e');
    R(x, 13, 4, 6, 2, '#f2c14e');
    [5, 11, 17, 23].forEach(function (wx) {
      R(x, wx, 15, 5, 5, OUT);
      R(x, wx + 1, 16, 3, 3, '#8fd3ff');
      R(x, wx + 1, 16, 3, 1, '#cdeeff');
    });
    R(x, 12, 22, 8, 7, OUT);
    R(x, 13, 23, 6, 6, '#2f4f7f');
    R(x, 15, 23, 2, 6, '#233c63');
    R(x, 14, 24, 1, 2, '#8fd3ff');
    R(x, 17, 24, 1, 2, '#8fd3ff');
    R(x, 10, 29, 12, 1, '#b9b5a8');
  });

  // Fire station: red building with a flame sign and two garage doors.
  S.buildings.fire = make(32, 32, function (x) {
    R(x, 2, 30, 28, 1, SHADOW);
    R(x, 3, 11, 26, 19, OUT);
    R(x, 4, 12, 24, 17, '#c94a3d');
    R(x, 4, 12, 24, 2, '#e06355');
    R(x, 24, 12, 4, 17, '#a33a30');
    R(x, 2, 9, 28, 3, OUT);
    R(x, 3, 10, 26, 2, '#f4f1e8');
    R(x, 11, 0, 10, 10, OUT);
    R(x, 12, 1, 8, 8, '#f2c14e');
    R(x, 15, 2, 2, 5, '#e0605a');
    R(x, 14, 5, 4, 2, '#e0605a');
    R(x, 15, 4, 2, 1, '#ff8a6a');
    R(x, 5, 16, 10, 13, OUT);
    R(x, 6, 17, 8, 12, '#f4f1e8');
    R(x, 6, 21, 8, 1, '#c4c0b2');
    R(x, 6, 25, 8, 1, '#c4c0b2');
    R(x, 17, 16, 10, 13, OUT);
    R(x, 18, 17, 8, 12, '#f4f1e8');
    R(x, 18, 21, 8, 1, '#c4c0b2');
    R(x, 18, 25, 8, 1, '#c4c0b2');
  });

  /* ---------- Resource icons (16x16) ---------- */

  S.res = {};

  S.res.wheat = make(16, 16, function (x) {
    R(x, 7, 3, 2, 11, '#b8922b');
    R(x, 5, 2, 3, 3, '#f2d24a'); R(x, 9, 2, 3, 3, '#f2d24a');
    R(x, 5, 5, 2, 3, '#e8c84a'); R(x, 10, 5, 2, 3, '#e8c84a');
    R(x, 6, 8, 2, 3, '#d9b43a'); R(x, 9, 8, 2, 3, '#d9b43a');
    R(x, 7, 1, 1, 2, '#fff0a0');
  });

  S.res.corn = make(16, 16, function (x) {
    R(x, 6, 3, 5, 10, '#3b2a20');
    R(x, 7, 4, 3, 8, '#f2d24a');
    R(x, 7, 5, 1, 1, '#b8902a'); R(x, 9, 6, 1, 1, '#b8902a'); R(x, 8, 8, 1, 1, '#b8902a');
    R(x, 4, 6, 3, 7, '#5fa33c');
    R(x, 9, 8, 3, 5, '#4f9a32');
    R(x, 7, 12, 3, 2, '#5fa33c');
    R(x, 7, 2, 3, 2, '#b8922b');
  });

  S.res.carrot = make(16, 16, function (x) {
    R(x, 6, 1, 2, 3, '#5fae4a'); R(x, 9, 1, 2, 3, '#5fae4a'); R(x, 4, 2, 2, 2, '#4f9a3a');
    R(x, 6, 4, 4, 9, '#f08a2e');
    R(x, 7, 4, 1, 8, '#ffb060');
    R(x, 8, 7, 2, 1, '#b85f18'); R(x, 7, 10, 2, 1, '#b85f18');
    R(x, 7, 13, 2, 2, '#c96a1e');
  });

  S.res.potato = make(16, 16, function (x) {
    E(x, 8, 9, 6, 4, '#3b2a20');
    E(x, 8, 9, 5, 3, '#d9b47a');
    R(x, 5, 7, 2, 2, '#b08a50');
    R(x, 9, 10, 2, 1, '#b08a50');
    R(x, 6, 6, 3, 1, '#f0d5a0');
    E(x, 12, 5, 2, 2, '#e8c84a');
  });

  S.res.pumpkin = make(16, 16, function (x) {
    E(x, 8, 9, 6, 5, '#3b2a20');
    E(x, 8, 9, 5, 4, '#f08a2e');
    R(x, 5, 6, 1, 6, '#ffb060');
    R(x, 8, 5, 1, 8, '#d9721e');
    R(x, 11, 6, 1, 6, '#d9721e');
    R(x, 7, 3, 2, 2, '#4f9a32');
    R(x, 9, 2, 2, 1, '#5fae4a');
  });

  S.res.eggs = make(16, 16, function (x) {
    E(x, 5, 9, 3, 4, '#3b2a20'); E(x, 5, 9, 2, 3, '#fdf6e3');
    E(x, 11, 9, 3, 4, '#3b2a20'); E(x, 11, 9, 2, 3, '#fdf6e3');
    E(x, 8, 5, 3, 4, '#3b2a20'); E(x, 8, 5, 2, 3, '#fffaf0');
    R(x, 7, 3, 1, 1, '#ffffff');
  });

  S.res.milk = make(16, 16, function (x) {
    R(x, 5, 2, 6, 2, '#3f7fb5');
    R(x, 4, 4, 8, 11, '#3b2a20');
    R(x, 5, 5, 6, 9, '#f2f6f8');
    R(x, 5, 5, 2, 9, '#ffffff');
    R(x, 5, 8, 6, 3, '#6aa8d8');
    R(x, 6, 9, 4, 1, '#eef6fa');
  });

  S.res.meat = make(16, 16, function (x) {
    E(x, 8, 8, 6, 5, '#3b2a20');
    E(x, 8, 8, 5, 4, '#e0605a');
    E(x, 8, 8, 3, 2, '#f4908a');
    R(x, 11, 3, 3, 3, '#f4ead0');
    R(x, 12, 4, 2, 2, '#e0d2b0');
    R(x, 5, 6, 3, 1, '#f8b0aa');
  });

  S.res.wool = make(16, 16, function (x) {
    E(x, 6, 8, 4, 4, '#3b2a20'); E(x, 11, 8, 4, 4, '#3b2a20'); E(x, 8, 5, 4, 3, '#3b2a20');
    E(x, 6, 8, 3, 3, '#f6f3ea'); E(x, 11, 8, 3, 3, '#f6f3ea'); E(x, 8, 5, 3, 2, '#ffffff');
    R(x, 5, 11, 2, 2, '#d6d0c0'); R(x, 10, 11, 2, 2, '#d6d0c0');
  });

  S.res.flour = make(16, 16, function (x) {
    R(x, 5, 2, 6, 2, '#b8a67e');
    R(x, 3, 4, 10, 11, '#3b2a20');
    R(x, 4, 5, 8, 9, '#f4efe2');
    R(x, 4, 5, 2, 9, '#ffffff');
    R(x, 6, 8, 4, 3, '#d9c8a0');
    R(x, 7, 9, 2, 1, '#8a7650');
  });

  S.res.bread = make(16, 16, function (x) {
    E(x, 8, 9, 6, 4, '#3b2a20');
    E(x, 8, 9, 5, 3, '#d9943f');
    E(x, 8, 7, 4, 2, '#e8b25a');
    R(x, 5, 7, 2, 1, '#a86a2a');
    R(x, 8, 6, 2, 1, '#a86a2a');
    R(x, 11, 8, 2, 1, '#a86a2a');
    R(x, 6, 12, 4, 1, '#b07a30');
  });

  S.res.cheese = make(16, 16, function (x) {
    R(x, 2, 7, 12, 7, '#3b2a20');
    R(x, 3, 8, 10, 5, '#f2c14e');
    R(x, 3, 6, 10, 3, '#ffdf80');
    R(x, 10, 8, 3, 5, '#d9a53a');
    R(x, 5, 9, 2, 2, '#c8962e');
    R(x, 9, 11, 2, 1, '#c8962e');
    R(x, 5, 11, 1, 1, '#c8962e');
  });

  S.res.wood = make(16, 16, function (x) {
    R(x, 2, 5, 12, 4, '#3b2a20');
    R(x, 3, 6, 10, 2, '#8a5a36');
    E(x, 4, 7, 2, 2, '#d9b47a'); E(x, 4, 7, 1, 1, '#a8783e');
    R(x, 3, 10, 12, 4, '#3b2a20');
    R(x, 4, 11, 10, 2, '#a06a3e');
    E(x, 5, 12, 2, 2, '#e8c88a'); E(x, 5, 12, 1, 1, '#b8922b');
  });

  S.res.boards = make(16, 16, function (x) {
    for (let i = 0; i < 3; i++) {
      R(x, 2, 3 + i * 4, 12, 3, '#3b2a20');
      R(x, 3, 4 + i * 4, 10, 1, i === 1 ? '#d9b47a' : '#c99a5e');
    }
    R(x, 10, 4, 1, 1, '#8a6538');
    R(x, 5, 12, 1, 1, '#8a6538');
    R(x, 11, 8, 1, 1, '#8a6538');
  });

  S.res.cloth = make(16, 16, function (x) {
    R(x, 2, 4, 12, 9, '#3b2a20');
    R(x, 3, 5, 10, 7, '#b57cff');
    R(x, 3, 5, 10, 2, '#d0a8ff');
    R(x, 3, 9, 10, 1, '#5cc8ff');
    R(x, 3, 11, 10, 1, '#8f5ce0');
    R(x, 6, 3, 4, 2, '#f2c14e');
  });

  S.res.feed = make(16, 16, function (x) {
    R(x, 4, 2, 8, 2, '#8a6538');
    R(x, 3, 4, 10, 11, '#3b2a20');
    R(x, 4, 5, 8, 9, '#c99a5e');
    R(x, 4, 5, 2, 9, '#e3c14b');
    R(x, 2, 7, 2, 1, '#3b2a20'); R(x, 12, 7, 2, 1, '#3b2a20');
    R(x, 6, 8, 1, 1, '#8a6538'); R(x, 9, 10, 1, 1, '#8a6538'); R(x, 7, 11, 1, 1, '#8a6538');
  });

  S.res.stone = make(16, 16, function (x) {
    E(x, 6, 10, 4, 3, '#3b2a20'); E(x, 6, 10, 3, 2, '#a8a8a8');
    E(x, 11, 9, 4, 4, '#3b2a20'); E(x, 11, 9, 3, 3, '#c0c0c0');
    R(x, 4, 8, 2, 1, '#d8d8d8'); R(x, 10, 6, 2, 1, '#e0e0e0');
    R(x, 8, 12, 3, 2, '#7a7a7a');
  });

  S.res.metal = make(16, 16, function (x) {
    R(x, 2, 6, 12, 6, '#3b2a20');
    R(x, 3, 7, 10, 4, '#9aa4b0');
    R(x, 3, 7, 10, 1, '#cfd8e0');
    R(x, 3, 10, 10, 1, '#6b7480');
    R(x, 5, 8, 2, 1, '#eef6fa');
    R(x, 10, 9, 2, 1, '#5b6470');
  });

  /* ---------- Interface icons ---------- */

  S.icons.hub = make(16, 16, function (x) {
    R(x, 2, 7, 12, 8, OUT);
    R(x, 3, 8, 10, 6, '#e7d4ae');
    R(x, 1, 6, 14, 2, '#b5452f');
    R(x, 3, 4, 10, 2, '#8a3a2f');
    R(x, 5, 3, 6, 1, '#8a3a2f');
    R(x, 6, 10, 4, 4, '#7a4a2b');
    R(x, 4, 9, 2, 2, '#ffd75e');
    R(x, 10, 9, 2, 2, '#ffd75e');
    R(x, 12, 2, 2, 3, '#f2c14e');
  });

  S.icons.harvest = make(32, 32, function (x) {
    // basket
    R(x, 5, 22, 22, 4, OUT);
    R(x, 6, 26, 20, 4, OUT);
    R(x, 6, 23, 20, 3, '#c99a5e');
    R(x, 7, 27, 18, 2, '#a87c46');
    for (let i = 0; i < 5; i++) {
      R(x, 8 + i * 4, 23, 1, 6, '#8a6538');
    }
    R(x, 4, 21, 24, 2, '#8a6538');
    R(x, 8, 12, 4, 10, '#f2d24a');
    R(x, 14, 9, 5, 13, '#e8c84a');
    R(x, 20, 11, 4, 11, '#f2d24a');
    R(x, 8, 12, 2, 2, '#fff0a0');
    R(x, 15, 9, 2, 2, '#fff0a0');
    R(x, 21, 11, 2, 2, '#fff0a0');
    R(x, 12, 17, 2, 5, '#5fa33c');
    R(x, 19, 17, 1, 5, '#5fa33c');
    // arc handle
    R(x, 7, 18, 3, 3, '#8a6538');
    R(x, 22, 18, 3, 3, '#8a6538');
    R(x, 10, 16, 12, 2, '#8a6538');
  });

  // ---- Cosmetic house variants ----
  S.buildings.house2 = make(32, 32, function (x) {
    E(x, 16, 29, 12, 2, SHADOW);
    R(x, 5, 12, 22, 18, OUT);
    R(x, 6, 13, 20, 16, '#f4f1e6');
    R(x, 22, 13, 4, 16, '#dcd6c2');
    R(x, 6, 28, 20, 1, '#b9a374');
    for (let i = 0; i < 12; i++) {
      const w = Math.min(30, 8 + i * 2);
      const rx = Math.round(16 - w / 2);
      R(x, rx, 2 + i, w, 1, i === 11 ? '#1f3f7a' : '#2f5fa8');
    }
    for (let i = 0; i < 9; i++) {
      const w = 4 + i * 2;
      const rx = Math.round(16 - w / 2) - 1;
      R(x, rx, 3 + i, w, 1, '#4f7fd4');
    }
    R(x, 5, 13, 22, 1, '#1f3f7a');
    R(x, 20, 2, 7, 2, OUT);
    R(x, 21, 3, 5, 7, OUT);
    R(x, 22, 4, 3, 4, '#7a4a2b');
    R(x, 6, 16, 8, 8, OUT);
    R(x, 7, 17, 6, 6, '#8fd3ff');
    R(x, 7, 17, 6, 1, '#cdeeff');
    R(x, 8, 18, 1, 1, '#ffffff');
    R(x, 19, 16, 7, 7, OUT);
    R(x, 20, 17, 5, 5, '#8fd3ff');
    R(x, 20, 17, 5, 1, '#cdeeff');
    R(x, 21, 18, 1, 1, '#ffffff');
    R(x, 12, 21, 8, 9, OUT);
    R(x, 13, 22, 6, 7, '#7a4a2b');
    R(x, 14, 23, 4, 3, '#8f5a36');
    R(x, 17, 26, 1, 2, '#f2c14e');
    R(x, 11, 29, 10, 1, '#b9a374');
  });

  S.buildings.house3 = make(32, 32, function (x) {
    E(x, 16, 29, 12, 2, SHADOW);
    R(x, 5, 12, 22, 18, OUT);
    R(x, 6, 13, 20, 16, '#efdcb2');
    R(x, 22, 13, 4, 16, '#d6c191');
    R(x, 6, 28, 20, 1, '#b9a374');
    for (let i = 0; i < 12; i++) {
      const w = Math.min(30, 8 + i * 2);
      const rx = Math.round(16 - w / 2);
      R(x, rx, 2 + i, w, 1, i === 11 ? '#2f6a3a' : '#3f8a4a');
    }
    for (let i = 0; i < 9; i++) {
      const w = 4 + i * 2;
      const rx = Math.round(16 - w / 2) - 1;
      R(x, rx, 3 + i, w, 1, '#5fae5a');
    }
    R(x, 5, 13, 22, 1, '#2f6a3a');
    R(x, 20, 2, 7, 2, OUT);
    R(x, 21, 3, 5, 7, OUT);
    R(x, 22, 4, 3, 4, '#7a4a2b');
    R(x, 6, 16, 8, 8, OUT);
    R(x, 7, 17, 6, 6, '#8fd3ff');
    R(x, 7, 17, 6, 1, '#cdeeff');
    R(x, 8, 18, 1, 1, '#ffffff');
    R(x, 19, 16, 7, 7, OUT);
    R(x, 20, 17, 5, 5, '#8fd3ff');
    R(x, 20, 17, 5, 1, '#cdeeff');
    R(x, 21, 18, 1, 1, '#ffffff');
    R(x, 12, 21, 8, 9, OUT);
    R(x, 13, 22, 6, 7, '#7a4a2b');
    R(x, 14, 23, 4, 3, '#8f5a36');
    R(x, 17, 26, 1, 2, '#f2c14e');
    R(x, 11, 29, 10, 1, '#b9a374');
  });

  S.buildings.house4 = make(32, 32, function (x) {
    E(x, 16, 29, 12, 2, SHADOW);
    R(x, 5, 12, 22, 18, OUT);
    R(x, 6, 13, 20, 16, '#c9c9c9');
    R(x, 22, 13, 4, 16, '#a8a8a8');
    R(x, 6, 28, 20, 1, '#8a8a8a');
    for (let i = 0; i < 12; i++) {
      const w = Math.min(30, 8 + i * 2);
      const rx = Math.round(16 - w / 2);
      R(x, rx, 2 + i, w, 1, i === 11 ? '#4a2c1f' : '#6b4030');
    }
    for (let i = 0; i < 9; i++) {
      const w = 4 + i * 2;
      const rx = Math.round(16 - w / 2) - 1;
      R(x, rx, 3 + i, w, 1, '#8a5a48');
    }
    R(x, 5, 13, 22, 1, '#4a2c1f');
    R(x, 20, 2, 7, 2, OUT);
    R(x, 21, 3, 5, 7, OUT);
    R(x, 22, 4, 3, 4, '#7a4a2b');
    R(x, 6, 16, 8, 8, OUT);
    R(x, 7, 17, 6, 6, '#8fd3ff');
    R(x, 7, 17, 6, 1, '#cdeeff');
    R(x, 8, 18, 1, 1, '#ffffff');
    R(x, 19, 16, 7, 7, OUT);
    R(x, 20, 17, 5, 5, '#8fd3ff');
    R(x, 20, 17, 5, 1, '#cdeeff');
    R(x, 21, 18, 1, 1, '#ffffff');
    R(x, 12, 21, 8, 9, OUT);
    R(x, 13, 22, 6, 7, '#7a4a2b');
    R(x, 14, 23, 4, 3, '#8f5a36');
    R(x, 17, 26, 1, 2, '#f2c14e');
    R(x, 11, 29, 10, 1, '#b9a374');
  });

  // ---- Decorative buildings ----
  S.buildings.bench = make(32, 32, function (x) {
    E(x, 16, 29, 12, 2, SHADOW);
    R(x, 6, 22, 20, 3, OUT);
    R(x, 7, 22, 18, 2, '#a87c46');
    R(x, 7, 22, 18, 1, '#c99a5e');
    R(x, 6, 14, 20, 8, OUT);
    R(x, 7, 15, 18, 6, '#a87c46');
    R(x, 7, 15, 18, 1, '#c99a5e');
    R(x, 7, 25, 2, 4, OUT);
    R(x, 23, 25, 2, 4, OUT);
  });

  S.buildings.lamppost = make(32, 32, function (x) {
    E(x, 16, 29, 6, 2, SHADOW);
    R(x, 15, 9, 2, 19, OUT);
    R(x, 14, 7, 4, 4, OUT);
    R(x, 14, 7, 4, 3, '#f2c14e');
    R(x, 15, 6, 2, 2, '#fff4c4');
    R(x, 13, 10, 6, 1, OUT);
  });

  S.buildings.flowerbed = make(32, 32, function (x) {
    E(x, 16, 29, 12, 2, SHADOW);
    R(x, 6, 22, 20, 6, OUT);
    R(x, 7, 23, 18, 4, '#6f4d2c');
    R(x, 7, 23, 18, 1, '#85603a');
    const cols = ['#e85a4f', '#f2c14e', '#ffffff', '#d94a8a', '#6fb8ee'];
    for (let i = 0; i < 5; i++) {
      const fx = 8 + i * 3;
      R(x, fx, 20, 2, 3, '#5fa33c');
      R(x, fx - 1, 18, 4, 2, cols[i]);
      R(x, fx, 17, 2, 1, cols[i]);
    }
  });

  S.buildings.statue = make(32, 32, function (x) {
    E(x, 16, 29, 10, 2, SHADOW);
    R(x, 10, 24, 12, 4, OUT);
    R(x, 11, 25, 10, 2, '#c3cad4');
    R(x, 14, 12, 4, 12, OUT);
    R(x, 13, 9, 6, 5, OUT);
    R(x, 14, 10, 4, 3, '#e4e9f0');
    R(x, 12, 8, 2, 2, '#e4e9f0');
    R(x, 18, 8, 2, 2, '#e4e9f0');
  });
})();
