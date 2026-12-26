#!/usr/bin/env node
/* ============================================================
   Morblox — сервер лаунчера: статика + API + WebSocket.

   Запуск:  node server/index.js [--port 8000] [--bind 0.0.0.0]
   Без зависимостей: только стандартная библиотека Node 18+.
   ============================================================ */

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");

const store = require("./store");
const api = require("./api");
const ws = require("./ws");

const ROOT = path.join(__dirname, "..");

const args = process.argv.slice(2);
const argOf = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const PORT = Number(process.env.PORT || argOf("port", 8000));
const BIND = process.env.BIND || argOf("bind", "0.0.0.0");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

store.load();

/* ---------------- статика ---------------- */
function serveStatic(req, res, pathname) {
  const clean = decodeURIComponent(pathname.split("?")[0]);
  let rel = clean === "/" ? "index.html" : clean.replace(/^\/+/, "");
  let file = path.join(ROOT, rel);

  // защита от выхода за пределы проекта
  if (!file.startsWith(ROOT)) {
    res.writeHead(403).end("Forbidden");
    return;
  }

  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(ROOT, "index.html");
    if (!fs.existsSync(file)) {
      res.writeHead(404).end("Not found");
      return;
    }
  }

  const ext = path.extname(file).toLowerCase();
  const stat = fs.statSync(file);
  res.writeHead(200, {
    "content-type": MIME[ext] || "application/octet-stream",
    "content-length": stat.size,
    // без кэша: правки видны сразу
    "cache-control": "no-store, must-revalidate",
    "last-modified": stat.mtime.toUTCString(),
  });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(file).pipe(res);
}

/* ---------------- сервер ---------------- */
const server = http.createServer(async (req, res) => {
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  } catch {
    res.writeHead(400).end("Bad request");
    return;
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204, { allow: "GET,POST,PATCH,PUT,DELETE,HEAD" }).end();
    return;
  }

  try {
    if (url.pathname.startsWith("/api/")) {
      const handled = await api.handle(req, res, url);
      if (!handled) res.writeHead(404, { "content-type": "application/json" }).end('{"error":"Not found"}');
      return;
    }
    if (url.pathname === "/healthz") {
      res.writeHead(200, { "content-type": "application/json" }).end(
        JSON.stringify({ ok: true, users: Object.keys(store.db.users).length, uptime: process.uptime() })
      );
      return;
    }
    serveStatic(req, res, url.pathname);
  } catch (err) {
    console.error("[http]", err);
    if (!res.headersSent) res.writeHead(500, { "content-type": "application/json" });
    res.end('{"error":"Внутренняя ошибка сервера"}');
  }
});

/* ---------------- WebSocket: присутствие ---------------- */
let socketHub = null;

socketHub = ws.attach(server, {
  path: "/ws",
  authorize: (req) => api.userByToken(req),
  onConnection: (type, client) => {
    if (type !== "open") {
      const user = client?.ctx?.user;
      if (!user) return;
      const rec = api.presence.get(user.id);
      if (rec) {
        rec.sockets.delete(client);
        rec.lastSeen = Date.now();
        // комнату не сбрасываем сразу: через прокси Websocket может отваливаться,
        // а игрок остаётся в лаунчере (резервный опрос). Даём 90 секунд на переподключение.
        if (rec.sockets.size === 0) {
          clearTimeout(rec.clearTimer);
          rec.clearTimer = setTimeout(() => {
            if (rec.sockets.size > 0) return;
            rec.game = null;
            rec.roomId = null;
            const fresh = store.db.users[user.id];
            if (fresh) broadcastPresence(fresh);
          }, 90_000);
        }
        const fresh = store.db.users[user.id];
        if (fresh) {
          fresh.lastSeen = new Date().toISOString();
          store.save();
          broadcastPresence(fresh);
        }
      }
      return;
    }

    const user = client.ctx.user;
    let rec = api.presence.get(user.id);
    if (!rec) {
      rec = { sockets: new Set(), game: null, roomId: null, since: Date.now(), lastSeen: Date.now() };
      api.presence.set(user.id, rec);
    }
    clearTimeout(rec.clearTimer);
    rec.sockets.add(client);
    rec.lastSeen = Date.now();

    client.on("message", (text) => {
      let msg;
      try {
        msg = JSON.parse(text);
      } catch {
        return;
      }
      if (msg?.type === "ping") client.send({ type: "pong", t: Date.now() });
    });

    broadcastPresence(store.db.users[user.id]);
    client.send({ type: "hello", user: api.publicUser(store.db.users[user.id], user.id) });
  },
});

function broadcastPresence(user) {
  const payload = { type: "friend:presence", user: api.publicUser(user, null) };
  api.friendsOf(user.id).forEach((friend) => socketHub.sendTo(friend.id, payload));
}

api.setBus(socketHub);

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`[Morblox] порт ${PORT} уже занят — похоже, сервер уже запущен.`);
    console.error(`          открой http://localhost:${PORT} или останови второй процесс.`);
    process.exit(0);
  }
  console.error("[Morblox] сервер не смог стартовать:", err.message);
  process.exit(1);
});

server.listen(PORT, BIND, () => {
  const users = Object.keys(store.db.users).length;
  console.log(`Morblox server → http://${BIND}:${PORT}  (аккаунтов: ${users})`);
  console.log(`  данные: ${store.FILE}`);
  console.log(`  статика: ${ROOT}`);
  console.log(`  WS: /ws · API: /api/*`);
});
