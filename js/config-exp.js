/* Zalupa City — configuration of the city expansion.
 * Loaded right after js/config.js. All balance values of resources, farm,
 * animals, production, orders, quests, events, ecology and offline progress
 * live here, so they can be changed without touching the mechanics.
 */
'use strict';

/* ---------------- Resources and warehouse ---------------- */

// space: warehouse slots used by one unit. sell: market selling price.
// buy: market buying price (only goods with buy can be bought).
const RESOURCES = {
  wheat:   { name: 'Пшеница',   cat: 'agro',  space: 1, sell: 4 },
  corn:    { name: 'Кукуруза',  cat: 'agro',  space: 1, sell: 7 },
  carrot:  { name: 'Морковь',   cat: 'agro',  space: 1, sell: 10 },
  potato:  { name: 'Картофель', cat: 'agro',  space: 1, sell: 14 },
  pumpkin: { name: 'Тыква',     cat: 'agro',  space: 2, sell: 24 },
  eggs:    { name: 'Яйца',      cat: 'agro',  space: 1, sell: 12 },
  milk:    { name: 'Молоко',    cat: 'agro',  space: 2, sell: 16 },
  meat:    { name: 'Мясо',      cat: 'agro',  space: 2, sell: 22 },
  wool:    { name: 'Шерсть',    cat: 'agro',  space: 2, sell: 20 },
  flour:   { name: 'Мука',      cat: 'prod',  space: 2, sell: 18 },
  bread:   { name: 'Хлеб',      cat: 'prod',  space: 2, sell: 34 },
  cheese:  { name: 'Сыр',       cat: 'prod',  space: 2, sell: 40 },
  wood:    { name: 'Древесина', cat: 'prod',  space: 2, sell: 10, buy: 18 },
  boards:  { name: 'Доски',     cat: 'prod',  space: 2, sell: 28 },
  cloth:   { name: 'Ткань',     cat: 'prod',  space: 2, sell: 42 },
  feed:    { name: 'Корм',      cat: 'prod',  space: 1, sell: 6, buy: 9 },
  stone:   { name: 'Камень',    cat: 'build', space: 3, sell: 12, buy: 20 },
  metal:   { name: 'Металл',    cat: 'build', space: 3, sell: 24, buy: 38 },
};
const RESOURCE_ORDER = [
  'wheat', 'corn', 'carrot', 'potato', 'pumpkin', 'eggs', 'milk', 'meat', 'wool',
  'flour', 'bread', 'cheese', 'wood', 'boards', 'cloth', 'feed', 'stone', 'metal',
];
const RES_CAT_NAMES = { agro: 'Сельское хозяйство', prod: 'Производство', build: 'Строительные материалы' };

// Warehouse levels. cap: total slots. cost: coins. mats: resources spent on upgrade.
const WAREHOUSE = {
  levels: [
    { cap: 60, cost: 0, mats: {} },
    { cap: 120, cost: 300, mats: {} },
    { cap: 220, cost: 700, mats: { boards: 4 } },
    { cap: 380, cost: 1500, mats: { boards: 10, stone: 6 } },
    { cap: 600, cost: 3000, mats: { boards: 16, metal: 8 } },
    { cap: 900, cost: 6000, mats: { boards: 24, metal: 16 } },
  ],
};

/* ---------------- Farming ---------------- */

// yield: units per harvest. seedCost: coins per planting. level: unlock level.
const CROPS = {
  wheat:   { name: 'Пшеница',   growMs: 60000,  yield: 3, sell: 4,  seedCost: 4,  level: 1, xp: 2,  time: '1 минута' },
  corn:    { name: 'Кукуруза',  growMs: 180000, yield: 4, sell: 7,  seedCost: 8,  level: 2, xp: 4,  time: '3 минуты' },
  carrot:  { name: 'Морковь',   growMs: 300000, yield: 5, sell: 10, seedCost: 12, level: 3, xp: 6,  time: '5 минут' },
  potato:  { name: 'Картофель', growMs: 480000, yield: 6, sell: 14, seedCost: 16, level: 4, xp: 8,  time: '8 минут' },
  pumpkin: { name: 'Тыква',     growMs: 900000, yield: 6, sell: 24, seedCost: 26, level: 5, xp: 12, time: '15 минут' },
};
const CROP_ORDER = ['wheat', 'corn', 'carrot', 'potato', 'pumpkin'];

/* ---------------- Animals ---------------- */

// Each animal building turns feed into its product: feed units are eaten when
// a production cycle starts. readyCap: how many products the building holds.
const ANIMALS = {
  coop:      { name: 'Курятник',  product: 'eggs', productName: 'Яйца',   cycleMs: 120000, feed: 1, yield: 3, readyCap: 12, animal: 'chicken', count: 3 },
  cowshed:   { name: 'Коровник',  product: 'milk', productName: 'Молоко', cycleMs: 240000, feed: 2, yield: 2, readyCap: 8,  animal: 'cow',     count: 2 },
  pigsty:    { name: 'Свинарник', product: 'meat', productName: 'Мясо',   cycleMs: 360000, feed: 3, yield: 2, readyCap: 8,  animal: 'pig',     count: 2 },
  sheepfold: { name: 'Овчарня',   product: 'wool', productName: 'Шерсть', cycleMs: 300000, feed: 2, yield: 2, readyCap: 8,  animal: 'sheep',   count: 2 },
};
const ANIMAL_FEED_CAP = 6; // feed units one building can hold

/* ---------------- Production ---------------- */

// in: resources spent when an operation starts. out: goods placed in the
// building's ready storage when it finishes. A building may have several recipes.
const RECIPES = {
  flour:  { id: 'flour',  name: 'Мука',   building: 'mill',    in: { wheat: 2 }, out: { flour: 1 },  outRes: 'flour',  outQty: 1, timeMs: 30000, xp: 2 },
  feed:   { id: 'feed',   name: 'Корм',   building: 'mill',    in: { corn: 1 },  out: { feed: 2 },   outRes: 'feed',   outQty: 2, timeMs: 20000, xp: 2 },
  bread:  { id: 'bread',  name: 'Хлеб',   building: 'bakery',  in: { flour: 2 }, out: { bread: 1 },  outRes: 'bread',  outQty: 1, timeMs: 45000, xp: 3 },
  cheese: { id: 'cheese', name: 'Сыр',    building: 'dairy',   in: { milk: 2 },  out: { cheese: 1 }, outRes: 'cheese', outQty: 1, timeMs: 60000, xp: 4 },
  wood:   { id: 'wood',   name: 'Древесина', building: 'forest', in: {},        out: { wood: 1 },   outRes: 'wood',   outQty: 1, timeMs: 30000, xp: 2 },
  boards: { id: 'boards', name: 'Доски',  building: 'sawmill', in: { wood: 2 },  out: { boards: 1 }, outRes: 'boards', outQty: 1, timeMs: 30000, xp: 3 },
  cloth:  { id: 'cloth',  name: 'Ткань',  building: 'textile', in: { wool: 2 },  out: { cloth: 1 },  outRes: 'cloth',  outQty: 1, timeMs: 60000, xp: 4 },
};
const RECIPE_ORDER = ['flour', 'feed', 'bread', 'cheese', 'wood', 'boards', 'cloth'];
const PRODUCTION = { queueMax: 5, readyCap: 30 };

/* ---------------- Market, orders, quests ---------------- */

const MARKET = { sellMult: 1, buyMult: 1 };

// An order is offered only when the city level can produce its goods.
// mat: optional material reward (matQty units, default 2).
const ORDERS = {
  maxActive: 3,
  initial: 2,
  newEveryMs: 90000,
  durationMs: 12 * 60000,
  templates: [
    { id: 'wheat', title: 'Житель просит пшеницу', need: { wheat: 5 }, money: 45, xp: 8, rep: 1, level: 1 },
    { id: 'corn', title: 'Магазин заказывает кукурузу', need: { corn: 5 }, money: 80, xp: 12, rep: 1, level: 2 },
    { id: 'eggs', title: 'Магазин заказывает яйца', need: { eggs: 6 }, money: 120, xp: 16, rep: 1, level: 2 },
    { id: 'bread', title: 'Житель просит хлеб', need: { bread: 2 }, money: 140, xp: 20, rep: 2, level: 3, mat: 'stone', matQty: 2 },
    { id: 'milk', title: 'Ресторан заказывает молоко и овощи', need: { milk: 3, carrot: 3 }, money: 190, xp: 26, rep: 2, level: 3 },
    { id: 'boards', title: 'Строительная компания заказывает доски', need: { boards: 4 }, money: 230, xp: 30, rep: 2, level: 4, mat: 'metal', matQty: 2 },
    { id: 'cheese', title: 'Ресторан заказывает сыр', need: { cheese: 2 }, money: 200, xp: 28, rep: 2, level: 4 },
    { id: 'cloth', title: 'Фабрика заказывает ткань', need: { cloth: 2 }, money: 260, xp: 36, rep: 3, level: 5, mat: 'boards', matQty: 2 },
    { id: 'pumpkin', title: 'Ярмарка заказывает тыквы', need: { pumpkin: 4 }, money: 210, xp: 30, rep: 2, level: 5 },
  ],
};

// type: how the progress is counted (see extras-core questProgress).
// A quest is shown only when its level is reached; up to 4 are visible at once.
const QUESTS = [
  { id: 'houses3', title: 'Три дома', desc: 'Постройте 3 жилых дома', type: 'owned', key: 'house', goal: 3, level: 1, reward: { money: 150, xp: 20 } },
  { id: 'field2', title: 'Первое поле', desc: 'Создайте 2 поля', type: 'owned', key: 'field', goal: 2, level: 1, reward: { money: 80, xp: 12 } },
  { id: 'wheat10', title: 'Первый урожай', desc: 'Соберите 10 пшеницы', type: 'harvested', key: 'wheat', goal: 10, level: 1, reward: { money: 120, xp: 18 } },
  { id: 'sold1', title: 'Первая продажа', desc: 'Продайте товар на рынке', type: 'sold', goal: 1, level: 1, reward: { money: 90, xp: 12 } },
  { id: 'wh2', title: 'Больше места', desc: 'Улучшите склад до 2 уровня', type: 'whLevel', goal: 2, level: 1, reward: { money: 160, xp: 20 } },
  { id: 'feed3', title: 'Сытые животные', desc: 'Покормите животных 3 раза', type: 'fed', goal: 3, level: 2, reward: { money: 120, xp: 16 } },
  { id: 'eggs6', title: 'Свежие яйца', desc: 'Соберите 6 яиц', type: 'collected', key: 'eggs', goal: 6, level: 2, reward: { money: 160, xp: 22 } },
  { id: 'orders3', title: 'Надёжный поставщик', desc: 'Выполните 3 заказа', type: 'orders', goal: 3, level: 2, reward: { money: 220, xp: 28, rep: 2 } },
  { id: 'prod3', title: 'Своё производство', desc: 'Заберите товар из производственных зданий 3 раза', type: 'collectedProd', goal: 3, level: 2, reward: { money: 260, xp: 32 } },
  { id: 'bread5', title: 'Хлеб на стол', desc: 'Получите 5 хлеба', type: 'collected', key: 'bread', goal: 5, level: 3, reward: { money: 320, xp: 40, rep: 2 } },
  { id: 'pop50', title: 'Город растёт', desc: 'Достигните 50 жителей', type: 'stat', key: 'pop', goal: 50, level: 3, reward: { money: 400, xp: 50, rep: 2 } },
  { id: 'orders10', title: 'Лучший поставщик города', desc: 'Выполните 10 заказов', type: 'orders', goal: 10, level: 4, reward: { money: 900, xp: 100, rep: 5, res: { boards: 4 } } },
  { id: 'hospital', title: 'Забота о здоровье', desc: 'Постройте больницу', type: 'owned', key: 'hospital', goal: 1, level: 5, reward: { money: 500, xp: 60, rep: 3 } },
];

/* ---------------- Random city events ---------------- */

// One event is active at a time. effect keys: happiness (bonus points),
// incomeMult, marketMult, harvestBonus (+ crops per harvest), growMult
// (growth time multiplier for new plantings), demandMult (order money for
// one product). require.tile needs that building to exist in the city.
const EVENTS = {
  checkMs: 60000,
  chance: 0.5,
  minGapMs: 120000,
  firstDelayMs: 40000,
  templates: [
    { id: 'festival', name: 'Фестиваль', desc: 'Жители веселятся: счастье +12. В конце праздника город получает 120 монет.', durationMs: 180000, level: 2, effect: { happiness: 12 }, reward: { money: 120, xp: 10 } },
    { id: 'fair', name: 'Ярмарка', desc: 'Цены продажи на рынке выше на 20%.', durationMs: 240000, level: 2, effect: { marketMult: 1.2 } },
    { id: 'tourists', name: 'Туристический сезон', desc: 'Доход города выше на 15%.', durationMs: 300000, level: 3, effect: { incomeMult: 1.15 } },
    { id: 'harvest_fest', name: 'Фестиваль урожая', desc: 'Каждый собранный урожай даёт +1 культуру.', durationMs: 240000, level: 3, effect: { harvestBonus: 1 } },
    { id: 'demand', name: 'Повышенный спрос', desc: 'Заказы на товар «{product}» дают на 50% больше монет.', durationMs: 300000, level: 2, effect: { demandMult: 1.5 } },
    { id: 'good_harvest', name: 'Хороший урожай', desc: 'Новые посадки созревают на 20% быстрее.', durationMs: 240000, level: 2, effect: { growMult: 0.8 } },
    { id: 'weekend', name: 'Приток туристов', desc: 'Доход города выше на 10%, цены на рынке выше на 10%.', durationMs: 150000, level: 2, effect: { incomeMult: 1.1, marketMult: 1.1 } },
    { id: 'breakdown', name: 'Поломка электростанции', desc: 'Электростанция сломалась: доход города ниже на 15%, пока идёт ремонт.', durationMs: 180000, level: 6, require: { tile: 'powerplant' }, effect: { incomeMult: 0.85 } },
    { id: 'fire', name: 'Пожар', desc: 'В городе пожар: доход города ниже на 15%, счастье −10. Пожарная станция тушит пожар в два раза быстрее.', durationMs: 180000, level: 4, shorten: { tile: 'fire', mult: 0.5 }, effect: { happiness: -10, incomeMult: 0.85 } },
    { id: 'hurricane', name: 'Ураган', desc: 'Ураган прошёл по городу: доход города ниже на 10%, цены на рынке ниже на 15%, счастье −8.', durationMs: 180000, level: 5, effect: { happiness: -8, incomeMult: 0.9, marketMult: 0.85 } },
  ],
  // Products that "demand" can pick, by city level (need key in an order template).
  demandProducts: ['wheat', 'corn', 'eggs', 'bread', 'boards', 'cheese', 'cloth'],
  demandLevels: { wheat: 1, corn: 2, eggs: 2, bread: 3, boards: 4, cheese: 4, cloth: 5 },
};

/* ---------------- Ecology, happiness and day/night ---------------- */

// Simple aggregate model: each tile adds emissions or greenery. net pollution
// is scaled to 0..100 and divided by the greenery of the city.
const ECOLOGY = {
  emissions: {
    factory:    { air: 10, water: 4, noise: 6 },
    powerplant: { air: 14, water: 6, noise: 8 },
    mill:       { air: 3,  water: 1, noise: 4 },
    bakery:     { air: 3,  water: 1, noise: 3 },
    dairy:      { air: 4,  water: 5, noise: 4 },
    sawmill:    { air: 4,  water: 2, noise: 5 },
    textile:    { air: 6,  water: 5, noise: 4 },
    pigsty:     { air: 3,  water: 4, noise: 2 },
    cowshed:    { air: 2,  water: 3, noise: 2 },
    sheepfold:  { air: 1,  water: 1, noise: 2 },
    coop:       { air: 1,  water: 1, noise: 1 },
    road:       { air: 0.1, water: 0, noise: 0.25 },
  },
  cleaning: {
    treatment: { air: 6, water: 12, noise: 1 },
  },
  green: { tree: 3, park: 14, field: 0.4, forest: 1 },
  scale: { air: 7, water: 9, noise: 4 },
  greenScale: 2,
  greenDivisor: 0.05,
  // ecoScore = 100 - air*.. - water*.. - noise*.. + green*..
  score: { air: 0.5, water: 0.4, noise: 0.4, green: 0.25 },
  // Bad ecology hurts crops. goodScore: at or above this score crops grow as usual.
  // slowMax: growth time increase at eco score 0 (+60%). rotMax: chance that a
  // ripe harvest is rotten at eco score 0 (35%).
  crops: { goodScore: 60, slowMax: 0.6, rotMax: 0.35 },
};

const HAPPINESS = {
  weights: { housing: 10, jobs: 25, health: 15, fun: 15, services: 10, eco: 25 },
  radii: { health: 5, fun: 4, services: 5 },
  // At happiness 50 both multipliers are 1. 0 -> -5% income / -10% pop; 100 -> +5% / +10%.
  incomePerPoint: 0.001,
  popPerPoint: 0.002,
  ecoScoreBase: 100,
};

// Day and night lighting. Allowed to be switched off in the City -> Ecology tab.
const DAY_NIGHT = {
  cycleMs: 240000,      // full day and night cycle
  nightAlpha: 0.42,     // darkening at deep night
  duskAlpha: 0.14,      // warm tint at dusk and dawn
  transition: 0.12,     // share of the cycle spent in dusk and dawn
};

/* ---------------- Offline progress ---------------- */

// Offline calculations use local timestamps. ZCTime.now() is the single time
// source, so a server clock can replace it later.
const OFFLINE = {
  maxMs: 24 * 3600 * 1000, // cap offline calculation at 24 hours
  minShowMs: 60000,        // show the "while you were away" window from 1 minute
};
