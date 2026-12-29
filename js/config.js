/* Zalupa City — game configuration.
 * All balance values and map settings live here.
 */
'use strict';

const CONFIG = {
  mapSize: 44,
  legacyMapSize: 30,
  tileSize: 32,
  startMoney: 800,
  minZoom: 0.2,
  maxZoom: 3.2,
  incomeIntervalMs: 5000,
  refundRate: 0.5,
  maxDpr: 2,
  saveKey: 'zalupa-city-save-v1',
  saveVersion: 5, // v5 adds the "exp" block; saves v1-v4 load as before
  // Territory: the map is split into square land plots (plotSize x plotSize cells).
  plotSize: 4,
  landStartPlots: 3,
  landBasePrice: 120,
  landPriceStep: 60,
  // City progression: XP for a new land plot (each plot is bought only once).
  landXp: 15,
  // Labor economy: workplaces hire residents automatically. A workplace earns its
  // income only for the job slots that are filled; housing income (tax) is paid
  // only for the employed share of residents. Unemployed residents bring nothing.
  // Buildings with a higher profit per job get workers first.
  housingTaxNeedsWorkers: true,
  // Share of residents who look for a job. Children and pensioners do not work.
  workforceShare: 0.5,
};

// Living city: pedestrians and cars are visual only. They read the city
// population and roads, never change income, and their positions are not saved.
const LIFE = {
  // Pedestrians: walkers per resident, per-home limit, hard limits and speeds.
  pedsPerResident: 0.5,
  pedHomeCap: { house: 4, apartment: 10 },
  pedMax: 40,                // hard limit on a full-quality device
  pedMaxLite: 14,            // hard limit in the automatic lite mode
  pedSpeed: [20, 30],        // pixels per second
  pedVisitMs: [1200, 4200],  // how long a walker stays at a destination
  pedSpawnMs: [0, 2600],     // first appearance delay after the city changes
  pedViaChance: 0.32,        // chance of a small detour on the way
  pedViaMin: 4,              // detour path length limits, in cells
  pedViaMax: 22,
  // Cars: one is added per this many residents and per this many workers.
  residentsPerCar: 12,
  workersPerCar: 16,
  carMinPop: 4,              // no cars in a city with fewer residents
  carMax: 16,
  carMaxLite: 6,
  carSpeed: [42, 62],        // pixels per second
  carLaneOffset: 5,          // pixels from the road center line (right-hand traffic)
  carSpawnMs: [200, 2200],   // appearance delay of a new car
  carMaxWaitMs: 4000,        // a car stuck in a full road loop leaves the road
  // Density setting: multiplier for the number of walkers and cars.
  density: { low: 0.5, normal: 1, high: 1.75 },
  // Automatic performance mode.
  liteDensityFactor: 0.75,   // object count multiplier in lite mode
  liteUpdateHz: 24,          // simulation update rate in lite mode
  liteMaxSide: 640,          // screen side (px) that marks a phone or small screen
  degradeMinFps: 26,         // below this FPS the object limit is lowered
  recoverMinFps: 48,         // above this FPS the object limit is raised back
  minPerfScale: 0.4,         // lowest automatic limit multiplier
  perfWindowMs: 1500,        // FPS measuring window
  perfRecoverWindows: 4,     // good windows needed before raising the limit
  maxPathCells: 90,          // longest walk path in cells
  settingsKey: 'zalupa-city-life-v1',
};

// level: the city level that unlocks the building.
// xp: XP for building it on a cell for the first time (no XP for rebuild on the same cell).
const BUILDINGS = {
  house: { id: 'house', name: 'Жилой дом', cost: 150, income: 3, upkeep: 0, pop: 8, jobs: 0, level: 1, xp: 10, desc: 'Жилой дом: +8 жителей. До +3 дохода дают работающие жители' },
  house2: { id: 'house2', name: 'Дом (синяя крыша)', cost: 150, income: 3, upkeep: 0, pop: 8, jobs: 0, level: 1, xp: 10, desc: 'Жилой дом: +8 жителей. До +3 дохода дают работающие жители (косметический вариант)' },
  house3: { id: 'house3', name: 'Дом (зелёная крыша)', cost: 150, income: 3, upkeep: 0, pop: 8, jobs: 0, level: 1, xp: 10, desc: 'Жилой дом: +8 жителей. До +3 дохода дают работающие жители (косметический вариант)' },
  house4: { id: 'house4', name: 'Дом (коричневая крыша)', cost: 150, income: 3, upkeep: 0, pop: 8, jobs: 0, level: 1, xp: 10, desc: 'Жилой дом: +8 жителей. До +3 дохода дают работающие жители (косметический вариант)' },
  apartment: { id: 'apartment', name: 'Многоэтажка', cost: 650, income: 11, upkeep: 5, pop: 32, jobs: 6, level: 4, xp: 35, desc: 'Многоэтажка: +32 жителей, 6 рабочих мест (обслуживание дома), до +11 дохода, -5 на содержание' },
  shop: { id: 'shop', name: 'Магазин', cost: 250, income: 14, upkeep: 2, pop: 0, jobs: 12, level: 2, xp: 15, desc: 'Магазин: 12 рабочих мест, до +14 дохода, -2 на содержание' },
  cafe: { id: 'cafe', name: 'Кафе', cost: 340, income: 7, upkeep: 4, pop: 0, jobs: 10, level: 3, xp: 20, cafePop: { radius: 3, perPop: 10, max: 18 }, desc: 'Кафе: 10 рабочих мест, до +7 дохода (+до 18 от жителей рядом), -4 на содержание' },
  farm: { id: 'farm', name: 'Ферма', cost: 220, income: 11, upkeep: 2, pop: 0, jobs: 8, level: 1, xp: 14, desc: 'Ферма: 8 рабочих мест, до +11 дохода, -2 на содержание. Кафе рядом: +25% дохода' },
  factory: { id: 'factory', name: 'Завод', cost: 500, income: 30, upkeep: 6, pop: 0, jobs: 24, level: 4, xp: 30, desc: 'Завод: 24 рабочих места, до +30 дохода, -6 на содержание' },
  school: { id: 'school', name: 'Школа', cost: 400, income: 0, upkeep: 6, pop: 0, jobs: 12, level: 3, xp: 25, desc: 'Школа: 12 рабочих мест, -6 на содержание. Жильё в радиусе 5 клеток: +25% дохода' },
  hospital: { id: 'hospital', name: 'Больница', cost: 550, income: 0, upkeep: 10, pop: 0, jobs: 16, level: 5, xp: 30, desc: 'Больница: 16 рабочих мест, -10 на содержание. Жильё рядом: +25% жителей' },
  police: { id: 'police', name: 'Полицейский участок', cost: 650, income: 0, upkeep: 12, pop: 0, jobs: 14, level: 4, xp: 35, desc: 'Полицейский участок: 14 рабочих мест, -12 на содержание. Услуги для жилья в радиусе 5 клеток' },
  fire: { id: 'fire', name: 'Пожарная станция', cost: 750, income: 0, upkeep: 14, pop: 0, jobs: 16, level: 5, xp: 40, desc: 'Пожарная станция: 16 рабочих мест, -14 на содержание. Услуги для жилья в радиусе 5 клеток' },
  park: { id: 'park', name: 'Парк', cost: 120, income: 0, upkeep: 2, pop: 0, jobs: 0, level: 2, xp: 8, desc: 'Парк: -2 на содержание. Жильё, магазин и кафе в радиусе 3 клеток: +20% дохода' },
  powerplant: { id: 'powerplant', name: 'Электро\u00adстанция', cost: 900, income: 0, upkeep: 22, pop: 0, jobs: 12, level: 6, xp: 45, desc: 'Электростанция: 12 рабочих мест, -22 на содержание. Магазин, кафе, ферма и завод рядом: +30% дохода' },
  tree: { id: 'tree', name: 'Дерево', cost: 30, income: 0, upkeep: 0, pop: 0, level: 1, xp: 2, desc: 'Дерево: украшает город' },
  fountain: { id: 'fountain', name: 'Фонтан', cost: 180, income: 0, upkeep: 0, pop: 0, jobs: 0, level: 1, xp: 4, desc: 'Фонтан: украшает город' },
  bench: { id: 'bench', name: 'Скамейка', cost: 40, income: 0, upkeep: 0, pop: 0, jobs: 0, level: 1, xp: 2, desc: 'Скамейка: украшает город' },
  lamppost: { id: 'lamppost', name: 'Фонарь', cost: 60, income: 0, upkeep: 0, pop: 0, jobs: 0, level: 1, xp: 3, desc: 'Фонарь: освещает улицу' },
  flowerbed: { id: 'flowerbed', name: 'Клумба', cost: 50, income: 0, upkeep: 0, pop: 0, jobs: 0, level: 1, xp: 3, desc: 'Клумба: цветы в городе' },
  statue: { id: 'statue', name: 'Статуя', cost: 200, income: 0, upkeep: 0, pop: 0, jobs: 0, level: 2, xp: 6, desc: 'Статуя: украшает площадь' },
  road: { id: 'road', name: 'Дорога', cost: 10, income: 0, upkeep: 0, pop: 0, level: 1, xp: 1, desc: 'Дорога: соединяется с соседними дорогами' },
  // --- City expansion buildings ---
  field: { id: 'field', name: 'Поле', cost: 15, income: 0, upkeep: 0, pop: 0, jobs: 0, level: 1, xp: 2, desc: 'Поле: подготовленная земля. Выберите семена и нажмите на поле, чтобы посадить' },
  coop: { id: 'coop', name: 'Курятник', cost: 260, income: 2, upkeep: 2, pop: 0, jobs: 2, level: 2, xp: 15, desc: 'Курятник: яйца из корма. 2 рабочих места, до +2 дохода, -2 на содержание' },
  cowshed: { id: 'cowshed', name: 'Коровник', cost: 480, income: 5, upkeep: 4, pop: 0, jobs: 4, level: 3, xp: 22, desc: 'Коровник: молоко из корма. 4 рабочих места, до +5 дохода, -4 на содержание' },
  pigsty: { id: 'pigsty', name: 'Свинарник', cost: 560, income: 6, upkeep: 5, pop: 0, jobs: 4, level: 4, xp: 26, desc: 'Свинарник: мясо из корма. 4 рабочих места, до +6 дохода, -5 на содержание' },
  sheepfold: { id: 'sheepfold', name: 'Овчарня', cost: 520, income: 5, upkeep: 4, pop: 0, jobs: 4, level: 4, xp: 24, desc: 'Овчарня: шерсть из корма. 4 рабочих места, до +5 дохода, -4 на содержание' },
  mill: { id: 'mill', name: 'Мельница', cost: 380, income: 3, upkeep: 3, pop: 0, jobs: 4, level: 2, xp: 20, desc: 'Мельница: пшеница → мука, кукуруза → корм. Нажмите на здание, чтобы управлять' },
  bakery: { id: 'bakery', name: 'Пекарня', cost: 520, income: 5, upkeep: 4, pop: 0, jobs: 5, level: 3, xp: 26, desc: 'Пекарня: мука → хлеб. Нажмите на здание, чтобы управлять' },
  dairy: { id: 'dairy', name: 'Молочный завод', cost: 780, income: 8, upkeep: 6, pop: 0, jobs: 7, level: 4, xp: 34, desc: 'Молочный завод: молоко → сыр. Нажмите на здание, чтобы управлять' },
  forest: { id: 'forest', name: 'Делянка', cost: 420, income: 0, upkeep: 3, pop: 0, jobs: 3, level: 4, xp: 26, desc: 'Делянка: сама заготавливает древесину. 3 рабочих места, -3 на содержание. Нажмите на здание, чтобы управлять' },
  sawmill: { id: 'sawmill', name: 'Лесопилка', cost: 620, income: 6, upkeep: 5, pop: 0, jobs: 5, level: 4, xp: 30, desc: 'Лесопилка: древесина → доски. Древесину делают на делянке или покупают на рынке. Нажмите на здание, чтобы управлять' },
  textile: { id: 'textile', name: 'Текстильная фабрика', cost: 980, income: 10, upkeep: 8, pop: 0, jobs: 8, level: 5, xp: 40, desc: 'Текстильная фабрика: шерсть → ткань. Нажмите на здание, чтобы управлять' },
  treatment: { id: 'treatment', name: 'Очистные сооружения', cost: 700, income: 0, upkeep: 6, pop: 0, jobs: 6, level: 5, xp: 35, desc: 'Очистные сооружения: меньше загрязнения воздуха и воды. 6 рабочих мест, -6 на содержание' },
};

const CATEGORIES = [
  { id: 'home', name: 'Жильё', buildings: ['house', 'house2', 'house3', 'house4', 'apartment'] },
  { id: 'work', name: 'Работа', buildings: ['shop', 'cafe', 'farm', 'factory'] },
  { id: 'agro', name: 'Ферма', buildings: ['field', 'seed_wheat', 'seed_corn', 'seed_carrot', 'seed_potato', 'seed_pumpkin', 'harvest', 'coop', 'cowshed', 'pigsty', 'sheepfold'] },
  { id: 'prod', name: 'Цеха', buildings: ['mill', 'bakery', 'dairy', 'forest', 'sawmill', 'textile'] },
  { id: 'city', name: 'Город', buildings: ['school', 'hospital', 'police', 'fire', 'park', 'powerplant', 'treatment'] },
  { id: 'infra', name: 'Инфра', buildings: ['road', 'tree', 'fountain', 'bench', 'lamppost', 'flowerbed', 'statue', 'demolish'] },
  { id: 'land', name: 'Земля', buildings: ['expand'] },
];

const BUILD_ORDER = [
  'house', 'house2', 'house3', 'house4', 'apartment', 'shop', 'cafe', 'farm', 'factory',
  'school', 'hospital', 'police', 'fire', 'park', 'powerplant', 'tree', 'fountain', 'bench', 'lamppost', 'flowerbed', 'statue', 'road',
  'coop', 'cowshed', 'pigsty', 'sheepfold', 'mill', 'bakery', 'dairy', 'forest', 'sawmill', 'textile', 'treatment',
];

const SYNERGY = {
  park: { radius: 3, targets: ['house', 'apartment', 'shop', 'cafe'], incomeMult: 1.2 },
  school: { radius: 5, targets: ['house', 'apartment'], incomeMult: 1.25 },
  farm: { radius: 4, targets: ['cafe'], incomeMult: 1.25 },
  powerplant: { radius: 6, targets: ['shop', 'cafe', 'farm', 'factory'], incomeMult: 1.3 },
  hospital: { radius: 5, targets: ['house', 'apartment'], popMult: 1.25 },
};

const DEMOLISH_DESC = 'Снос: убирает постройку и возвращает 50% цены';
const EXPAND_DESC = 'Нажмите на соседний закрытый участок';
const EARTH_HINT = 'Выберите «Расширить территорию» и нажмите на соседний участок';
const DEFAULT_HINT = 'Выберите здание и нажмите на клетку';

/* ---------------- City levels and XP ----------------
 * The goal is the total city XP. The progress bar of a level counts from its goal.
 * req: requirements to reach the level (all must be met at the same time).
 * reward: money and buildings granted when the level is reached.
 * theme: accent colours of the interface for this level.
 */
const CITY_LEVELS = [
  {
    level: 1, name: 'Посёлок',
    req: null, reward: null,
    theme: { accent: '#8fd16a', accent2: '#e3f7b5', glow: 'rgba(143, 209, 106, 0.45)' },
    desc: 'Небольшое поселение: жилые дома, фермы, дороги и деревья.',
  },
  {
    level: 2, name: 'Деревня',
    req: { xp: 60, pop: 10, plots: 9 },
    reward: { money: 250, buildings: ['shop', 'park', 'coop', 'mill'] },
    theme: { accent: '#f2c14e', accent2: '#ffe9a8', glow: 'rgba(242, 193, 78, 0.45)' },
    desc: 'Появляются магазин и парк.',
  },
  {
    level: 3, name: 'Маленький город',
    req: { xp: 180, pop: 10, plots: 11 },
    reward: { money: 600, buildings: ['cafe', 'school', 'cowshed', 'bakery'] },
    theme: { accent: '#ff9d4d', accent2: '#ffd6a1', glow: 'rgba(255, 157, 77, 0.45)' },
    desc: 'Открываются кафе и школа.',
  },
  {
    level: 4, name: 'Город',
    req: { xp: 420, pop: 40, plots: 11 },
    reward: { money: 1200, buildings: ['apartment', 'factory', 'police', 'pigsty', 'sheepfold', 'dairy', 'forest', 'sawmill'] },
    theme: { accent: '#5cc8ff', accent2: '#bdeaff', glow: 'rgba(92, 200, 255, 0.45)' },
    desc: 'Многоэтажки, заводы и полицейский участок меняют облик города.',
  },
  {
    level: 5, name: 'Большой город',
    req: { xp: 800, pop: 40, plots: 21 },
    reward: { money: 2500, buildings: ['hospital', 'fire', 'textile', 'treatment'] },
    theme: { accent: '#b57cff', accent2: '#e3ccff', glow: 'rgba(181, 124, 255, 0.45)' },
    desc: 'Открываются больница и пожарная станция: жильё рядом получает больше жителей и услуг.',
  },
  {
    level: 6, name: 'Мегаполис',
    req: { xp: 1400, pop: 120, plots: 21 },
    reward: { money: 5000, buildings: ['powerplant'] },
    theme: { accent: '#ff6f91', accent2: '#ffd36b', glow: 'rgba(255, 111, 145, 0.5)' },
    desc: 'Открывается электростанция. Город достиг максимального уровня.',
  },
];

const REQ_LABELS = {
  xp: 'Опыт города',
  pop: 'Жителей',
  plots: 'Открытых участков',
};

const REQ_UNITS = {
  xp: ' XP',
  pop: ' чел.',
  plots: ' уч.',
};

// Does the city meet every requirement of a level?
function reqsMet(req, values) {
  if (!req) return true;
  return Object.keys(req).every(function (k) {
    return (values[k] || 0) >= req[k];
  });
}

// Price of the next land plot. It grows with every bought plot.
function landPrice(ownedPlots) {
  const start = CONFIG.landStartPlots * CONFIG.landStartPlots;
  const bought = Math.max(0, ownedPlots - start);
  return Math.round((CONFIG.landBasePrice + CONFIG.landPriceStep * bought) / 10) * 10;
}
