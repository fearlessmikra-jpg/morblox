/* ============================================================
   Morblox — конфигурация: слоты, варианты окраски, игры, титулы
   ============================================================ */

/** Слоты экипировки */
export const SLOTS = [
  { id: "hat", label: "Головные уборы", short: "Голова", glyph: "cap" },
  { id: "face", label: "Лицо", short: "Лицо", glyph: "glasses" },
  { id: "top", label: "Одежда", short: "Торс", glyph: "tee" },
  { id: "bottom", label: "Штаны", short: "Ноги", glyph: "pants" },
  { id: "shoes", label: "Обувь", short: "Обувь", glyph: "sneakers" },
  { id: "back", label: "Аксессуары", short: "Спина", glyph: "backpack" },
];

export const SLOT_IDS = SLOTS.map((s) => s.id);

export const slotById = (id) => SLOTS.find((s) => s.id === id);

/** Варианты окраски — задают и цвет модели, и «фамилию» предмета */
export const VARIANTS = [
  { w: "Неон", c: "#5fe3c0", a: "#a9fff0" },
  { w: "Иней", c: "#a8d8ff", a: "#e8f5ff" },
  { w: "Хром", c: "#c8d3e0", a: "#8e9db0" },
  { w: "Обсидиан", c: "#333a47", a: "#7d9cff" },
  { w: "Бархат", c: "#8b6bd9", a: "#cbb8ff" },
  { w: "Кибер", c: "#7d9cff", a: "#5fe3c0" },
  { w: "Сакура", c: "#f2a7c3", a: "#ffe2ee" },
  { w: "Лава", c: "#f0784a", a: "#ffd08a" },
  { w: "Луна", c: "#b9c6e8", a: "#8f9ccb" },
  { w: "Пепел", c: "#7b8493", a: "#bcc5d2" },
  { w: "Кобальт", c: "#4a72d6", a: "#9db8ff" },
  { w: "Изумруд", c: "#3fbf8f", a: "#a9f5d8" },
  { w: "Молния", c: "#ffd75e", a: "#fff4b8" },
  { w: "Туман", c: "#9fb0c4", a: "#e4ecf7" },
  { w: "Вихрь", c: "#6f8ffb", a: "#f2a7c3" },
  { w: "Аметист", c: "#9b6bd9", a: "#e0c9ff" },
  { w: "Ретро", c: "#e0a35f", a: "#ffe3b8" },
  { w: "Пиксель", c: "#59c4a8", a: "#b8ffe8" },
  { w: "Квант", c: "#57b6e0", a: "#b6ecff" },
  { w: "Мёд", c: "#e0b060", a: "#ffe0a8" },
  { w: "Арктика", c: "#7fbcd9", a: "#e2f6ff" },
  { w: "Аврора", c: "#62e0c2", a: "#b7f0ff" },
  { w: "Титан", c: "#8f98a8", a: "#d7dde6" },
  { w: "Гроза", c: "#5b6ba8", a: "#aab8ff" },
  { w: "Сатин", c: "#d8b8a0", a: "#fff1e4" },
  { w: "Кварц", c: "#c9a7d9", a: "#f2e2ff" },
  { w: "Призма", c: "#7d9cff", a: "#f2a7c3" },
  { w: "Тень", c: "#3d4450", a: "#8f9cb0" },
  { w: "Снег", c: "#eef4ff", a: "#c2d4ec" },
  { w: "Зенит", c: "#ff9f6b", a: "#ffd2ac" },
];

/**
 * Архетипы предметов.
 * slot — слот, shape — ключ глифа и 3D-модели, label — основа названия,
 * base — базовая цена, count — сколько расцветок у архетипа.
 */
export const ARCHETYPES = {
  hat: [
    { shape: "cap", label: "Кепка", base: 220, count: 9, finish: "fabric" },
    { shape: "beanie", label: "Шапка", base: 200, count: 9, finish: "fabric" },
    { shape: "tophat", label: "Цилиндр", base: 520, count: 9, finish: "gloss" },
    { shape: "crown", label: "Корона", base: 1400, count: 9, finish: "metal" },
    { shape: "helmet", label: "Шлем", base: 640, count: 9, finish: "metal" },
    { shape: "horns", label: "Рога", base: 780, count: 9, finish: "gloss" },
    { shape: "headphones", label: "Наушники", base: 460, count: 9, finish: "plastic" },
    { shape: "wizard", label: "Колпак", base: 690, count: 9, finish: "fabric" },
    { shape: "ears", label: "Ушки", base: 380, count: 9, finish: "fabric" },
    { shape: "halo", label: "Нимб", base: 1600, count: 9, finish: "neon" },
  ],
  face: [
    { shape: "glasses", label: "Очки", base: 240, count: 10, finish: "gloss" },
    { shape: "shades", label: "Линзы", base: 320, count: 10, finish: "glass" },
    { shape: "monocle", label: "Монокль", base: 560, count: 10, finish: "metal" },
    { shape: "mask", label: "Маска", base: 400, count: 10, finish: "fabric" },
    { shape: "visor", label: "Визор", base: 620, count: 10, finish: "neon" },
    { shape: "mustache", label: "Усы", base: 180, count: 10, finish: "fabric" },
    { shape: "eye", label: "Кибер-глаз", base: 840, count: 10, finish: "neon" },
  ],
  top: [
    { shape: "tee", label: "Футболка", base: 260, count: 13, finish: "fabric" },
    { shape: "hoodie", label: "Худи", base: 540, count: 13, finish: "fabric" },
    { shape: "jersey", label: "Джерси", base: 420, count: 13, finish: "fabric" },
    { shape: "jacket", label: "Куртка", base: 680, count: 13, finish: "plastic" },
    { shape: "armor", label: "Броня", base: 1250, count: 13, finish: "metal" },
    { shape: "suit", label: "Пиджак", base: 900, count: 13, finish: "fabric" },
    { shape: "robe", label: "Мантия", base: 1080, count: 13, finish: "fabric" },
  ],
  bottom: [
    { shape: "pants", label: "Штаны", base: 240, count: 16, finish: "fabric" },
    { shape: "shorts", label: "Шорты", base: 200, count: 16, finish: "fabric" },
    { shape: "cargo", label: "Карго", base: 380, count: 16, finish: "fabric" },
    { shape: "kneepads", label: "Наколенники", base: 520, count: 16, finish: "plastic" },
  ],
  shoes: [
    { shape: "sneakers", label: "Кроссовки", base: 260, count: 16, finish: "fabric" },
    { shape: "boots", label: "Ботинки", base: 420, count: 16, finish: "plastic" },
    { shape: "hightop", label: "Хайтопы", base: 340, count: 16, finish: "fabric" },
    { shape: "slip", label: "Слипоны", base: 180, count: 15, finish: "fabric" },
  ],
  back: [
    { shape: "backpack", label: "Рюкзак", base: 480, count: 12, finish: "fabric" },
    { shape: "wings", label: "Крылья", base: 1700, count: 12, finish: "gloss" },
    { shape: "cape", label: "Плащ", base: 760, count: 12, finish: "fabric" },
    { shape: "jetpack", label: "Джетпак", base: 1500, count: 12, finish: "metal" },
    { shape: "pet", label: "Питомец", base: 1100, count: 12, finish: "gloss" },
    { shape: "board", label: "Борд", base: 640, count: 12, finish: "plastic" },
  ],
};

/** Итоговое количество предметов: 90+70+91+64+63+72 = 450 */
export const TOTAL_ITEMS = 450;

/** Титулы профиля */
export const TITLES = [
  "Новобранец",
  "Исследователь",
  "Строитель",
  "Первопроходец",
  "Хранитель блоков",
  "Архитектор",
  "Ниндзя",
  "Король паркура",
  "Легенда Morblox",
];

/** Каталог игр — пока пустой, свои игры добавим отдельным шагом */
export const GAMES = [];

/** «Продолжить» — заполнится, когда появятся игры */
export const CONTINUE_PLAYING = [];

/* Друзья больше не демо-данные: список, заявки и статусы приходят
   с сервера Morblox (см. src/js/net.js и server/api.js). */

/** Советы на экране загрузки */
export const LOADING_TIPS = [
  "Морблоксы бесконечные — собирай образы смело.",
  "Аватар крутится мышкой, как в студии.",
  "Титул из профиля видят все друзья.",
  "450 предметов — попробуй фильтр по слоту.",
  "Три полоски слева открывают меню лаунчера.",
  "Наведи на вещь — она сразу приме́рится на манекен.",
];

/** Пункты бокового меню */
export const DRAWER_NAV = [
  {
    group: "Игра",
    items: [
      { view: "home", label: "Главная", icon: "home" },
      { view: "discover", label: "Обзор игр", icon: "compass" },
      { view: "friends", label: "Друзья", icon: "friends", hint: "6" },
    ],
  },
  {
    group: "Персонаж",
    items: [
      { view: "avatar", label: "Аватар", icon: "user" },
      { view: "wardrobe", label: "Гардероб", icon: "hanger", hint: "450" },
      { view: "profile", label: "Профиль", icon: "id" },
    ],
  },
  {
    group: "Система",
    items: [
      { view: "settings", label: "Настройки", icon: "gear" },
      { view: "about", label: "О лаунчере", icon: "info" },
    ],
  },
];

/** Вкладки в топбаре */
export const TABS = [
  { view: "home", label: "Главная" },
  { view: "discover", label: "Обзор" },
  { view: "wardrobe", label: "Гардероб" },
  { view: "avatar", label: "Аватар" },
];

/** Настройки по умолчанию */
export const DEFAULT_SETTINGS = {
  sfx: true,
  music: false,
  shadows: true,
  autorotate: true,
  blur: true,
  darkTheme: false,
  accent: "ink",     /* ink | blue | violet | green | orange | pink */
  bg: "gradient",    /* soft | gradient | grid | warm */
  radius: "md",      /* sm | md | lg */
  depth: "normal",   /* soft | normal | deep */
  density: "normal", /* compact | normal | cozy */
  panels: "solid",   /* solid | glass */
  reduceMotion: false,
  quality: 1,
  /** null — определить автоматически, true/false — принудительно */
  lite: null,
  language: "ru",
};

/** Профиль по умолчанию */
export const DEFAULT_PROFILE = {
  nick: "BlockyPilot",
  title: "Новобранец",
  bio: "Собираю образы в гардеробе и жду наши игры.",
};
