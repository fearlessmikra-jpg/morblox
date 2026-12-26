/* ============================================================
   Morblox — хранилище данных (файловое, атомарная запись).

   Для 3–50 игроков этого достаточно и не нужны зависимости:
   всё дерево живёт в памяти, на диск сбрасывается debounce-ом
   через запись во временный файл + rename (атомарно на POSIX).
   ============================================================ */

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

/** путь к базе можно переопределить: MORBLOX_DATA=/data/db.json (для хостингов с диском) */
const FILE = process.env.MORBLOX_DATA
  ? path.resolve(process.env.MORBLOX_DATA)
  : path.join(__dirname, "data", "db.json");
const DATA_DIR = path.dirname(FILE);

const empty = () => ({
  version: 1,
  users: {},        // id -> user
  friendships: [],  // { id, a, b, status: pending|accepted, requestedBy, createdAt, acceptedAt }
  tokens: {},       // sha256(token) -> { userId, createdAt }
});

let db = empty();
let saveTimer = null;

function load() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILE)) {
    flushNow();
    seedDemoAccounts();
    return db;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, "utf8"));
    db = { ...empty(), ...raw };
    db.users = db.users || {};
    db.friendships = Array.isArray(db.friendships) ? db.friendships : [];
    db.tokens = db.tokens || {};
  } catch (err) {
    console.error("[db] файл повреждён, начинаем с чистого:", err.message);
    db = empty();
    flushNow();
  }
  seedDemoAccounts();
  return db;
}

/**
 * Пустая база (свежий деплой на хостинге) → сразу создаём два демо-аккаунта,
 * чтобы приложение не встречало «нет друзей». Пароль настраивается
 * переменной окружения MORBLOX_DEMO_PASSWORD, отключить сид: MORBLOX_SEED=0.
 */
function seedDemoAccounts() {
  if (process.env.MORBLOX_SEED === "0") return;
  if (Object.keys(db.users).length > 0) return;

  const password = process.env.MORBLOX_DEMO_PASSWORD || "morblox123";
  const make = (nick, title) => {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
    const id = crypto.randomBytes(8).toString("hex");
    const user = {
      id,
      nick,
      nickLower: nick.toLowerCase(),
      salt,
      hash,
      title,
      bio: "",
      createdAt: new Date().toISOString(),
      lastSeen: new Date().toISOString(),
      equipped: {},
      favorites: [],
    };
    db.users[id] = user;
    return user;
  };

  const a = make("BlockyPilot", "Хранитель блоков");
  const b = make("mira_stone", "Новобранец");
  db.friendships.push({
    id: crypto.randomBytes(8).toString("hex"),
    a: a.id,
    b: b.id,
    status: "accepted",
    requestedBy: a.id,
    createdAt: new Date().toISOString(),
    acceptedAt: new Date().toISOString(),
  });
  flushNow();
  console.log(`[db] сид: созданы демо-аккаунты BlockyPilot и mira_stone (пароль ${password})`);
}

function flushNow() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);
}

/** отложенная запись — не дёргаем диск на каждый клик */
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      flushNow();
    } catch (err) {
      console.error("[db] не удалось сохранить:", err.message);
    }
  }, 180);
}

process.on("SIGINT", () => {
  try {
    flushNow();
  } catch {}
  process.exit(0);
});
process.on("SIGTERM", () => {
  try {
    flushNow();
  } catch {}
  process.exit(0);
});

module.exports = {
  get db() {
    return db;
  },
  load,
  save,
  flushNow,
  FILE,
};
