/* Zalupa City — visual variants of shops, cafes and apartment blocks.
 * Same building types, same balance and saves: the variant is picked from the
 * tile position, so existing cities get variety with no state change.
 * Variant geometry keeps the roof/window spots of the base sprite, so snow,
 * garlands and night lights line up.
 */
'use strict';

(function () {
  const S = window.Sprites;
  if (!S) return;
  S.buildings = S.buildings || {};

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

  const OUT = '#3b2a20';
  const SHADOW = 'rgba(20,40,20,0.25)';

  /* ---------- Shared parts of a shop ---------- */

  function shopBase(x, o) {
    R(x, 3, 13, 26, 17, OUT);
    R(x, 4, 14, 24, 15, o.wall);
    R(x, 24, 14, 4, 15, o.wallSide);
    R(x, 4, 27, 24, 2, o.wallBottom);
    // sign
    R(x, 9, 3, 14, 7, OUT);
    R(x, 10, 4, 12, 5, o.sign);
    R(x, 10, 4, 12, 1, o.signTop);
    // awning
    R(x, 2, 9, 28, 1, OUT);
    for (let i = 0; i < 7; i++) {
      R(x, 2 + i * 4, 10, 4, 6, i % 2 === 0 ? o.awningA : o.awningB);
      R(x, 2 + i * 4 + 1, 16, 2, 1, i % 2 === 0 ? o.awningAD : o.awningBD);
    }
    // shop window
    R(x, 6, 18, 11, 9, OUT);
    R(x, 7, 19, 9, 7, '#8fd3ff');
    R(x, 7, 19, 9, 1, '#cdeeff');
    R(x, 11, 19, 1, 7, OUT);
    R(x, 7, 22, 9, 1, OUT);
    // door
    R(x, 19, 17, 8, 13, OUT);
    R(x, 20, 18, 6, 11, o.door);
    R(x, 21, 19, 4, 4, '#8fd3ff');
    R(x, 21, 19, 4, 1, '#cdeeff');
    R(x, 25, 24, 1, 2, '#f2c14e');
    R(x, 2, 30, 28, 1, SHADOW);
  }

  /* Shop "24": cool blue awning, blue sign with 24 */
  S.buildings.shop2 = make(32, 32, function (x) {
    shopBase(x, {
      wall: '#e4ebf2', wallSide: '#c4d0dc', wallBottom: '#aebcc9',
      sign: '#2f6fb0', signTop: '#5a9be0',
      awningA: '#3a86d1', awningB: '#f7f0e1', awningAD: '#2a6bb0', awningBD: '#e3d9c4',
      door: '#3a6fb0',
    });
    // "24" on the sign
    const W = '#fff4dc';
    R(x, 11, 5, 3, 1, W); R(x, 13, 6, 1, 1, W); R(x, 12, 7, 1, 1, W); R(x, 11, 8, 3, 1, W);
    R(x, 17, 5, 1, 4, W); R(x, 15, 6, 1, 2, W); R(x, 15, 7, 3, 1, W);
  });

  /* Shop "products": green awning, warm wood walls, orange sign with a basket */
  S.buildings.shop3 = make(32, 32, function (x) {
    shopBase(x, {
      wall: '#dcb98a', wallSide: '#bd9a6c', wallBottom: '#a5835a',
      sign: '#e07b2a', signTop: '#ffa04d',
      awningA: '#3f8f4a', awningB: '#f7f0e1', awningAD: '#2f7039', awningBD: '#e3d9c4',
      door: '#b0532c',
    });
    // basket on the sign
    const W = '#fff4dc';
    R(x, 13, 5, 6, 1, W);
    R(x, 12, 6, 8, 1, W);
    R(x, 13, 7, 6, 2, W);
    R(x, 14, 7, 1, 2, '#e07b2a');
    R(x, 17, 7, 1, 2, '#e07b2a');
  });

  /* ---------- Shared parts of a cafe ---------- */

  function cafeBase(x, o) {
    R(x, 2, 30, 28, 1, SHADOW);
    // body
    R(x, 4, 12, 24, 18, OUT);
    R(x, 5, 13, 22, 16, o.wall);
    R(x, 23, 13, 4, 16, o.wallSide);
    R(x, 5, 28, 22, 1, o.wallBottom);
    // roof
    R(x, 3, 10, 26, 3, OUT);
    R(x, 4, 11, 24, 2, o.roof);
    R(x, 4, 11, 24, 1, o.roofTop);
    // cup sign on the roof
    R(x, 11, 2, 10, 9, OUT);
    R(x, 12, 3, 8, 7, o.sign);
    R(x, 13, 5, 5, 3, o.cup);
    R(x, 18, 5, 2, 2, o.cup);
    R(x, 12, 8, 7, 1, o.cup);
    R(x, 14, 4, 1, 1, o.cup);
    R(x, 16, 4, 1, 1, o.cup);
    // striped awning
    R(x, 2, 12, 28, 1, OUT);
    for (let i = 0; i < 7; i++) {
      R(x, 2 + i * 4, 13, 4, 5, i % 2 === 0 ? o.awningA : o.awningB);
      R(x, 2 + i * 4 + 1, 18, 2, 1, i % 2 === 0 ? o.awningAD : o.awningBD);
    }
    // warm shop window
    R(x, 6, 20, 11, 8, OUT);
    R(x, 7, 21, 9, 6, o.glass);
    R(x, 7, 21, 9, 1, o.glassTop);
    R(x, 11, 21, 1, 6, OUT);
    // door
    R(x, 19, 19, 8, 11, OUT);
    R(x, 20, 20, 6, 10, o.door);
    R(x, 21, 21, 4, 4, '#8fd3ff');
    R(x, 21, 21, 4, 1, '#cdeeff');
    R(x, 25, 25, 1, 2, '#f2c14e');
  }

  /* Cafe "teal": sea-green awning and sign, light walls */
  S.buildings.cafe2 = make(32, 32, function (x) {
    cafeBase(x, {
      wall: '#f2d08a', wallSide: '#d4b06a', wallBottom: '#b08f52',
      roof: '#2f6f72', roofTop: '#4a9b9c',
      sign: '#2f7f8a', cup: '#fff4dc',
      awningA: '#2f8f8a', awningB: '#fff4dc', awningAD: '#1f6f6a', awningBD: '#e3d9c4',
      glass: '#ffe0a0', glassTop: '#fff3c9',
      door: '#c0522f',
    });
  });

  /* Cafe "bakery": brown roof, golden awning, pastries in the window */
  S.buildings.cafe3 = make(32, 32, function (x) {
    cafeBase(x, {
      wall: '#f0cfa8', wallSide: '#cfa878', wallBottom: '#a98455',
      roof: '#6b4326', roofTop: '#8f5a34',
      sign: '#8a4b2a', cup: '#ffe0a0',
      awningA: '#e0a13a', awningB: '#fff4dc', awningAD: '#b57a1f', awningBD: '#e3d9c4',
      glass: '#ffd98a', glassTop: '#fff1bf',
      door: '#a5542c',
    });
    // pastries on the shelf behind the glass
    R(x, 8, 25, 2, 2, '#b5651d');
    R(x, 13, 25, 2, 2, '#b5651d');
  });

  /* ---------- Shared parts of an apartment block ---------- */

  function flatBase(x, o) {
    R(x, 3, 30, 27, 1, SHADOW);
    // body
    R(x, 4, 5, 24, 26, OUT);
    R(x, 5, 6, 22, 24, o.wall);
    R(x, 23, 6, 4, 24, o.wallSide);
    R(x, 5, 29, 22, 1, o.wallBottom);
    // roof
    R(x, 3, 3, 26, 3, OUT);
    R(x, 4, 4, 24, 2, o.roof);
    R(x, 4, 4, 24, 1, o.roofTop);
    R(x, 25, 1, 2, 2, '#4a3a30');
    // upper floors
    for (let f = 0; f < 3; f++) {
      const wy = 7 + f * 5;
      for (let c = 0; c < 3; c++) {
        const wx = 6 + c * 7;
        R(x, wx, wy, 6, 5, OUT);
        R(x, wx + 1, wy + 1, 4, 3, o.glass);
        R(x, wx + 1, wy + 1, 4, 1, o.glassTop);
        R(x, wx + 1, wy + 2, 1, 1, '#ffffff');
        if (c === 1) {
          // balcony in front of the middle window
          if (o.balcony) {
            R(x, wx - 2, wy + 4, 10, 1, o.rail);
            R(x, wx - 1, wy + 5, 8, 1, 'rgba(0,0,0,0.22)');
          }
        } else {
          R(x, wx - 1, wy + 5, 8, 1, o.sill);
        }
      }
    }
    // ground floor: door in the center, windows on the sides
    const gy = 22;
    R(x, 6, gy, 6, 5, OUT);
    R(x, 7, gy + 1, 4, 3, o.glass);
    R(x, 7, gy + 1, 4, 1, o.glassTop);
    R(x, 20, gy, 6, 5, OUT);
    R(x, 21, gy + 1, 4, 3, o.glass);
    R(x, 21, gy + 1, 4, 1, o.glassTop);
    R(x, 13, gy, 6, 8, OUT);
    R(x, 14, gy + 1, 4, 6, o.door);
    R(x, 14, gy + 1, 4, 1, o.doorTop);
    R(x, 17, gy + 4, 1, 2, '#f2c14e');
    R(x, 12, 29, 8, 1, o.sill);
  }

  /* Apartment "brick": red brick walls, grey roof, balconies */
  S.buildings.apartment2 = make(32, 32, function (x) {
    flatBase(x, {
      wall: '#b5533c', wallSide: '#96422e', wallBottom: '#7e3424',
      roof: '#5b6470', roofTop: '#7c8794',
      glass: '#8fd3ff', glassTop: '#cdeeff',
      balcony: true, rail: '#e7d4ae', sill: '#e7d4ae',
      door: '#3a6f8a', doorTop: '#5b93ad',
    });
    // brick seams
    for (let yy = 12; yy < 29; yy += 4) R(x, 5, yy, 22, 1, 'rgba(60,20,10,0.28)');
    for (let yy = 8; yy < 29; yy += 4) {
      for (let xx = 8; xx < 24; xx += 6) R(x, xx, yy, 1, 3, 'rgba(60,20,10,0.22)');
    }
  });

  /* Apartment "panel": light panel walls, blue-grey roof, antenna, green door */
  S.buildings.apartment3 = make(32, 32, function (x) {
    flatBase(x, {
      wall: '#d6e0e8', wallSide: '#b7c4cf', wallBottom: '#95a4b0',
      roof: '#3f4f6a', roofTop: '#5b6f8f',
      glass: '#8fd3ff', glassTop: '#cdeeff',
      balcony: false, sill: '#a9b8c4',
      door: '#3f7a4a', doorTop: '#5f9b68',
    });
    // panel seams between the window columns
    R(x, 12, 6, 1, 16, 'rgba(60,80,95,0.28)');
    R(x, 19, 6, 1, 16, 'rgba(60,80,95,0.28)');
    R(x, 5, 21, 22, 1, 'rgba(60,80,95,0.22)');
    // antenna on the roof
    R(x, 16, 0, 1, 4, '#5b6470');
    R(x, 14, 1, 5, 1, '#5b6470');
  });

  /* ---------- Variant picker ---------- */

  const VARIANTS = {
    shop: ['shop', 'shop2', 'shop3'],
    cafe: ['cafe', 'cafe2', 'cafe3'],
    apartment: ['apartment', 'apartment2', 'apartment3'],
  };

  function variantId(type, gx, gy) {
    const list = VARIANTS[type];
    if (!list) return type;
    let h = Math.imul(gx, 0x27d4eb2d) ^ Math.imul(gy, 0x165667b1);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12; h = Math.imul(h, 0x297a2d39);
    h ^= h >>> 15;
    h = h >>> 0;
    return list[h % list.length];
  }

  function buildingFor(type, gx, gy) {
    return S.buildings[variantId(type, gx, gy)] || S.buildings[type];
  }

  S.buildingFor = buildingFor;
  window.BuildingVariants = { VARIANTS: VARIANTS, variantId: variantId, buildingFor: buildingFor };
})();
