/* ============================================================
   Morblox — API: аккаунты, друзья, присутствие.
   Без фреймворков: node:http + маршруты вручную.
   ============================================================ */

const crypto = require("node:crypto");
const store = require("./store");

const COOKIE = "mb_session";
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 дней
const NICK_RE = /^[A-Za-zА-Яа-яЁё0-9_.\-]{2,18}$/;
const TITLES = [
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

/* ---------------- присутствие (в памяти процесса) ---------------- */
/** userId -> { sockets:Set, game, roomId, since, lastSeen } */
const presence = new Map();

function presenceOf(userId) {
  return presence.get(userId) || null;
}

/** Онлайн = есть живой WebSocket ИЛИ была активность по HTTP за последние 45 с
    (клиент без WebSocket работает на резервном опросе и тоже считается онлайн). */
function isOnline(userId) {
  const p = presence.get(userId);
  if (!p) return false;
  if (p.sockets.size > 0) return true;
  return Date.now() - (p.lastSeen || 0) < 45_000;
}

function touchPresence(userId) {
  let p = presence.get(userId);
  if (!p) {
    p = { sockets: new Set(), game: null, roomId: null, since: Date.now(), lastSeen: Date.now() };
    presence.set(userId, p);
  }
  p.lastSeen = Date.now();
  return p;
}

/* ---------------- утилиты ---------------- */
const nowIso = () => new Date().toISOString();
const uid = () => crypto.randomBytes(9).toString("hex");

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
  return { salt, hash };
}

function verifyPassword(password, salt, hash) {
  const check = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
  const a = Buffer.from(check, "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const tokenHash = (token) => crypto.createHash("sha256").update(token).digest("hex");

function parseCookies(req) {
  const raw = req.headers.cookie || "";
  const out = {};
  raw.split(";").forEach((part) => {
    const i = part.indexOf("=");
    if (i < 0) return;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function userByToken(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token) return null;
  const rec = store.db.tokens[tokenHash(token)];
  if (!rec) return null;
  if (Date.now() - rec.createdAt > TOKEN_TTL_MS) {
    delete store.db.tokens[tokenHash(token)];
    store.save();
    return null;
  }
  return store.db.users[rec.userId] || null;
}

function issueToken(user) {
  const token = crypto.randomBytes(32).toString("hex");
  store.db.tokens[tokenHash(token)] = { userId: user.id, createdAt: Date.now() };
  // чистим просроченные
  const now = Date.now();
  Object.entries(store.db.tokens).forEach(([k, v]) => {
    if (now - v.createdAt > TOKEN_TTL_MS) delete store.db.tokens[k];
  });
  store.save();
  return token;
}

function sessionCookie(token, maxAge = TOKEN_TTL_MS / 1000) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.round(maxAge)}`;
}

const publicUser = (u, viewerId) => ({
  id: u.id,
  nick: u.nick,
  title: u.title || TITLES[0],
  online: isOnline(u.id),
  game: presenceOf(u.id)?.game || null,
  roomId: presenceOf(u.id)?.roomId || null,
  lastSeen: presenceOf(u.id)?.lastSeen || u.lastSeen || u.createdAt,
  isMe: u.id === viewerId,
});

/* ---------------- дружба ---------------- */
const findByNick = (nick) => {
  const lower = String(nick || "").trim().toLowerCase();
  return Object.values(store.db.users).find((u) => u.nickLower === lower) || null;
};

function linkBetween(aId, bId) {
  return (
    store.db.friendships.find(
      (f) => (f.a === aId && f.b === bId) || (f.a === bId && f.b === aId)
    ) || null
  );
}

function friendsOf(userId) {
  return store.db.friendships
    .filter((f) => f.status === "accepted" && (f.a === userId || f.b === userId))
    .map((f) => store.db.users[f.a === userId ? f.b : f.a])
    .filter(Boolean);
}

function requestsOf(userId) {
  const incoming = store.db.friendships
    .filter((f) => f.status === "pending" && f.b === userId)
    .map((f) => ({ id: f.id, user: publicUser(store.db.users[f.a], userId), createdAt: f.createdAt }))
    .filter((r) => r.user);
  const outgoing = store.db.friendships
    .filter((f) => f.status === "pending" && f.a === userId)
    .map((f) => ({ id: f.id, user: publicUser(store.db.users[f.b], userId), createdAt: f.createdAt }))
    .filter((r) => r.user);
  return { incoming, outgoing };
}

/* ---------------- события наружу (WebSocket) ---------------- */
let bus = { sendTo() {}, broadcast() {} };
const setBus = (next) => {
  bus = next;
};

function notifyFriendsOf(userId, message) {
  friendsOf(userId).forEach((friend) => bus.sendTo(friend.id, message));
}

function notifyPresence(user) {
  const payload = {
    type: "friend:presence",
    user: publicUser(user, null),
  };
  notifyFriendsOf(user.id, payload);
}

/* ---------------- rate limit ---------------- */
const attempts = new Map();
function rateLimited(key, limit = 8, windowMs = 60_000) {
  const now = Date.now();
  const rec = attempts.get(key);
  if (!rec || now - rec.start > windowMs) {
    attempts.set(key, { start: now, count: 1 });
    return false;
  }
  rec.count += 1;
  return rec.count > limit;
}

/* ---------------- хелперы ответа ---------------- */
const json = (res, status, body, headers = {}) => {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...headers,
  });
  res.end(data);
};

const fail = (res, status, message) => json(res, status, { error: message });

async function readJson(req, limit = 32 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error("payload"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("json"));
      }
    });
    req.on("error", reject);
  });
}

/* ============================================================
   Маршруты
   ============================================================ */
async function handle(req, res, url) {
  const { pathname } = url;
  const method = req.method;

  if (!pathname.startsWith("/api/")) return false;

  const ip = req.socket.remoteAddress || "?";
  const me = userByToken(req);

  /* ---------- проверка сессии (200 даже без входа) ---------- */
  if (pathname === "/api/auth/session" && method === "GET") {
    return json(res, 200, { authorized: !!me, me: me ? publicUser(me, me.id) : null }), true;
  }

  /* ---------- регистрация ---------- */
  if (pathname === "/api/auth/register" && method === "POST") {
    if (rateLimited(`reg:${ip}`, 10, 60_000)) return fail(res, 429, "Слишком много попыток. Подожди минуту."), true;
    const body = await readJson(req).catch(() => null);
    if (!body) return fail(res, 400, "Неверный запрос"), true;

    const nick = String(body.nick || "").trim();
    const password = String(body.password || "");
    const title = TITLES.includes(body.title) ? body.title : TITLES[0];

    if (!NICK_RE.test(nick)) return fail(res, 400, "Ник: 2–18 символов, буквы, цифры, «_», «.», «-»"), true;
    if (password.length < 6) return fail(res, 400, "Пароль минимум 6 символов"), true;
    if (findByNick(nick)) return fail(res, 409, "Этот ник уже занят"), true;

    const { salt, hash } = hashPassword(password);
    const id = uid();
    const user = {
      id,
      nick,
      nickLower: nick.toLowerCase(),
      salt,
      hash,
      title,
      bio: "",
      createdAt: nowIso(),
      lastSeen: nowIso(),
      equipped: {},
      favorites: [],
    };
    store.db.users[id] = user;
    store.save();

    const token = issueToken(user);
    return (
      json(
        res,
        201,
        { me: publicUser(user, id), token: "cookie", friends: [], requests: { incoming: [], outgoing: [] } },
        { "set-cookie": sessionCookie(token) }
      ),
      true
    );
  }

  /* ---------- вход ---------- */
  if (pathname === "/api/auth/login" && method === "POST") {
    if (rateLimited(`login:${ip}`, 12, 60_000)) return fail(res, 429, "Слишком много попыток. Подожди минуту."), true;
    const body = await readJson(req).catch(() => null);
    if (!body) return fail(res, 400, "Неверный запрос"), true;

    const user = findByNick(body.nick);
    if (!user || !verifyPassword(String(body.password || ""), user.salt, user.hash)) {
      return fail(res, 401, "Ник или пароль не подошли"), true;
    }
    user.lastSeen = nowIso();
    store.save();
    const token = issueToken(user);
    return (
      json(
        res,
        200,
        {
          me: publicUser(user, user.id),
          friends: friendsOf(user.id).map((f) => publicUser(f, user.id)),
          requests: requestsOf(user.id),
        },
        { "set-cookie": sessionCookie(token) }
      ),
      true
    );
  }

  /* ---------- выход ---------- */
  if (pathname === "/api/auth/logout" && method === "POST") {
    const token = parseCookies(req)[COOKIE];
    if (token) {
      delete store.db.tokens[tokenHash(token)];
      store.save();
    }
    return json(res, 200, { ok: true }, { "set-cookie": `${COOKIE}=; Path=/; Max-Age=0` }), true;
  }

  /* ---------- всё остальное требует входа ---------- */
  if (!me) return fail(res, 401, "Нужно войти в аккаунт"), true;

  if (pathname === "/api/me" && method === "GET") {
    touchPresence(me.id);
    // текущая комната: нужна клиентам на резервном опросе, чтобы состав игроков не отставал
    const myp = presence.get(me.id);
    let session = null;
    if (myp && myp.game) {
      const mates = friendsOf(me.id)
        .filter((f) => presenceOf(f.id)?.roomId === myp.roomId)
        .map((f) => publicUser(f, me.id));
      session = { roomId: myp.roomId, game: myp.game, members: [publicUser(me, me.id), ...mates] };
    }
    return (
      json(res, 200, {
        me: publicUser(me, me.id),
        profile: { nick: me.nick, title: me.title, bio: me.bio || "" },
        equipped: me.equipped || {},
        favorites: me.favorites || [],
        friends: friendsOf(me.id).map((f) => publicUser(f, me.id)),
        requests: requestsOf(me.id),
        titles: TITLES,
        session,
      }),
      true
    );
  }

  if (pathname === "/api/me" && method === "PATCH") {
    const body = await readJson(req).catch(() => null);
    if (!body) return fail(res, 400, "Неверный запрос"), true;
    if (typeof body.title === "string") {
      if (!TITLES.includes(body.title)) return fail(res, 400, "Неизвестный титул"), true;
      me.title = body.title;
    }
    if (typeof body.bio === "string") me.bio = body.bio.slice(0, 180);
    store.save();
    return json(res, 200, { ok: true, profile: { nick: me.nick, title: me.title, bio: me.bio } }), true;
  }

  /* экипировка и избранное — синхронизация с сервером */
  if (pathname === "/api/me/state" && method === "PUT") {
    const body = await readJson(req).catch(() => null);
    if (!body) return fail(res, 400, "Неверный запрос"), true;
    if (body.equipped && typeof body.equipped === "object") {
      const clean = {};
      ["hat", "face", "top", "bottom", "shoes", "back"].forEach((slot) => {
        const v = body.equipped[slot];
        clean[slot] = typeof v === "string" ? v.slice(0, 40) : null;
      });
      me.equipped = clean;
    }
    if (Array.isArray(body.favorites)) {
      me.favorites = body.favorites.filter((x) => typeof x === "string").slice(0, 300);
    }
    store.save();
    return json(res, 200, { ok: true }), true;
  }

  /* ---------- поиск игроков ---------- */
  if (pathname === "/api/users/search" && method === "GET") {
    const q = String(url.searchParams.get("q") || "").trim().toLowerCase();
    if (q.length < 2) return json(res, 200, { users: [] }), true;
    const users = Object.values(store.db.users)
      .filter((u) => u.id !== me.id && u.nickLower.includes(q))
      .slice(0, 8)
      .map((u) => {
        const link = linkBetween(me.id, u.id);
        return {
          ...publicUser(u, me.id),
          relation: link ? (link.status === "accepted" ? "friend" : link.a === me.id ? "outgoing" : "incoming") : "none",
        };
      });
    return json(res, 200, { users }), true;
  }

  /* ---------- заявка в друзья ---------- */
  if (pathname === "/api/friends/request" && method === "POST") {
    if (rateLimited(`req:${me.id}`, 20, 60_000)) return fail(res, 429, "Слишком часто"), true;
    const body = await readJson(req).catch(() => null);
    const target = findByNick(body?.nick);
    if (!target) return fail(res, 404, "Игрок с таким ником не найден"), true;
    if (target.id === me.id) return fail(res, 400, "Это твой собственный ник"), true;

    const existing = linkBetween(me.id, target.id);
    if (existing) {
      if (existing.status === "accepted") return fail(res, 409, "Вы уже друзья"), true;
      if (existing.a === me.id) return fail(res, 409, "Заявка уже отправлена"), true;
      // встречная заявка — сразу принимаем
      existing.status = "accepted";
      existing.acceptedAt = nowIso();
      store.save();
      bus.sendTo(target.id, { type: "friend:accepted", user: publicUser(me, null) });
      bus.sendTo(me.id, { type: "friend:accepted", user: publicUser(target, null) });
      return json(res, 200, { ok: true, status: "accepted" }), true;
    }

    const link = {
      id: uid(),
      a: me.id,
      b: target.id,
      status: "pending",
      requestedBy: me.id,
      createdAt: nowIso(),
    };
    store.db.friendships.push(link);
    store.save();
    bus.sendTo(target.id, { type: "friend:request", user: publicUser(me, null), requestId: link.id });
    return json(res, 201, { ok: true, status: "pending" }), true;
  }

  /* ---------- ответ на заявку ---------- */
  if (pathname === "/api/friends/respond" && method === "POST") {
    const body = await readJson(req).catch(() => null);
    const link = store.db.friendships.find((f) => f.id === body?.requestId);
    if (!link || link.status !== "pending" || link.b !== me.id) {
      return fail(res, 404, "Заявка не найдена"), true;
    }
    if (body.accept) {
      link.status = "accepted";
      link.acceptedAt = nowIso();
      store.save();
      const other = store.db.users[link.a];
      bus.sendTo(link.a, { type: "friend:accepted", user: publicUser(me, null) });
      bus.sendTo(me.id, { type: "friend:accepted", user: publicUser(other, null) });
      return json(res, 200, { ok: true, status: "accepted" }), true;
    }
    store.db.friendships = store.db.friendships.filter((f) => f.id !== link.id);
    store.save();
    bus.sendTo(link.a, { type: "friend:declined", user: publicUser(me, null) });
    return json(res, 200, { ok: true, status: "declined" }), true;
  }

  /* ---------- удалить друга / отменить заявку ---------- */
  if (pathname.startsWith("/api/friends/") && method === "DELETE") {
    const targetId = pathname.split("/").pop();
    const link = linkBetween(me.id, targetId);
    if (!link) return fail(res, 404, "Связи нет"), true;
    store.db.friendships = store.db.friendships.filter((f) => f.id !== link.id);
    store.save();
    bus.sendTo(targetId, { type: "friend:removed", user: publicUser(me, null) });
    return json(res, 200, { ok: true }), true;
  }

  /* ---------- сессия: во что играю ---------- */
  if (pathname === "/api/session/start" && method === "POST") {
    const body = await readJson(req).catch(() => null);
    const game = String(body?.game || "").slice(0, 40);
    const roomId = String(body?.roomId || crypto.randomBytes(4).toString("hex")).slice(0, 40);
    if (!game) return fail(res, 400, "Не указана игра"), true;

    let p = presence.get(me.id);
    if (!p) {
      p = { sockets: new Set(), game: null, roomId: null, since: Date.now(), lastSeen: Date.now() };
      presence.set(me.id, p);
    }
    p.game = game;
    p.roomId = roomId;
    p.since = Date.now();
    store.save();
    notifyPresence(me);

    const members = friendsOf(me.id)
      .filter((f) => presenceOf(f.id)?.roomId === roomId && presenceOf(f.id)?.game === game)
      .map((f) => publicUser(f, me.id));
    return json(res, 200, { roomId, game, members: [publicUser(me, me.id), ...members] }), true;
  }

  if (pathname === "/api/session/join" && method === "POST") {
    const body = await readJson(req).catch(() => null);
    const friend = store.db.users[String(body?.friendId || "")];
    if (!friend || !linkBetween(me.id, friend.id) || linkBetween(me.id, friend.id).status !== "accepted") {
      return fail(res, 404, "Это не твой друг"), true;
    }
    const fp = presenceOf(friend.id);
    if (!fp || !fp.game) return fail(res, 409, "Друг сейчас не в игре"), true;

    let p = presence.get(me.id);
    if (!p) {
      p = { sockets: new Set(), game: null, roomId: null, since: Date.now(), lastSeen: Date.now() };
      presence.set(me.id, p);
    }
    p.game = fp.game;
    p.roomId = fp.roomId;
    p.since = Date.now();
    store.save();
    notifyPresence(me);

    const members = friendsOf(me.id)
      .filter((f) => presenceOf(f.id)?.roomId === fp.roomId)
      .map((f) => publicUser(f, me.id));

    bus.sendTo(friend.id, { type: "session:joined", user: publicUser(me, null), roomId: fp.roomId, game: fp.game });
    return json(res, 200, { roomId: fp.roomId, game: fp.game, members: [publicUser(me, me.id), ...members] }), true;
  }

  if (pathname === "/api/session/leave" && method === "POST") {
    const p = presenceOf(me.id);
    if (p) {
      p.game = null;
      p.roomId = null;
    }
    store.save();
    notifyPresence(me);
    return json(res, 200, { ok: true }), true;
  }

  return fail(res, 404, "Неизвестный запрос"), true;
}

module.exports = {
  handle,
  userByToken,
  setBus,
  presence,
  isOnline,
  publicUser,
  friendsOf,
  TITLES,
  NICK_RE,
  sessionCookie,
  COOKIE,
};
