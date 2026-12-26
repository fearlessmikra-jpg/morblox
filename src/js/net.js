/* ============================================================
   Morblox — живое соединение с сервером (WebSocket).

   Сервер присылает: присутствие друзей, заявки, приёмы заявок.
   Клиент рассылает события через CustomEvent("morblox:net").
   Переподключение — с нарастающей паузой.
   ============================================================ */

import { account, sessionApi } from "./api.js";

const listeners = new Set();
let socket = null;
let retry = 0;
let timer = null;
let closedByUs = false;
let restored = false;
let wsFailures = 0;
let pollTimer = null;
let wsWatchdog = null;

export const netState = {
  connected: false,
  /** "ws" — живой WebSocket, "poll" — резервный опрос по HTTP, "off" — нет связи */
  mode: "off",
  me: null,
  /** id -> { id, nick, title, online, game, roomId, lastSeen } */
  friends: new Map(),
  requests: { incoming: [], outgoing: [] },
  /** текущая игровая комната: { roomId, game, members } | null */
  session: null,
};

function emit(type, detail) {
  listeners.forEach((fn) => fn({ type, detail }));
  document.dispatchEvent(new CustomEvent("morblox:net", { detail: { type, ...detail } }));
}

export function onNet(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* ---------------- данные друзей ---------------- */
let friendsSig = "";
let requestsSig = "";

const sigFriends = (list) =>
  list
    .map((f) => `${f.id}|${f.nick}|${f.title || ""}|${f.online ? 1 : 0}|${f.game || ""}|${f.roomId || ""}`)
    .sort()
    .join(";");

const sigRequests = (r) =>
  `${(r?.incoming || []).map((x) => x.id).sort().join(",")}#${(r?.outgoing || []).map((x) => x.id).sort().join(",")}`;

/**
 * Обновляет список друзей. Если данные те же — событие не рассылается,
 * поэтому интерфейс не перерисовывается на каждом опросе и ничего не «дёргается».
 */
export function setFriends(list = []) {
  const clean = list || [];
  netState.friends.clear();
  clean.forEach((f) => netState.friends.set(f.id, f));
  const sig = sigFriends(clean);
  if (sig === friendsSig) return false;
  friendsSig = sig;
  emit("friends:list", { friends: friendList() });
  return true;
}

export function setRequests(requests) {
  const next = {
    incoming: requests?.incoming || [],
    outgoing: requests?.outgoing || [],
  };
  const sig = sigRequests(next);
  netState.requests = next;
  if (sig === requestsSig) return false;
  requestsSig = sig;
  emit("requests:list", { requests: netState.requests });
  return true;
}

export function friendById(id) {
  return netState.friends.get(id) || null;
}

export const friendList = () =>
  [...netState.friends.values()].sort((a, b) => {
    const rank = (u) => (u.online && u.roomId ? 0 : u.online ? 1 : 2);
    return rank(a) - rank(b) || a.nick.localeCompare(b.nick, "ru");
  });

const SESSION_KEY = "morblox.session.v1";

export function setSession(session) {
  netState.session = session || null;
  try {
    if (netState.session) {
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ roomId: netState.session.roomId, game: netState.session.game })
      );
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    /* localStorage может быть выключен — не критично */
  }
  emit("session:change", { session: netState.session });
}

/** После перезагрузки возвращаем игрока в его комнату (через сервер, не локально) */
async function restoreSession() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    saved = null;
  }
  if (!saved?.game || !saved?.roomId) return;
  try {
    const res = await sessionApi.start(saved.game, saved.roomId);
    setSession({ roomId: res.roomId, game: res.game, members: res.members || [] });
  } catch (err) {
    console.warn("[Morblox] не удалось вернуться в комнату:", err.message);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {}
  }
}

export const friendCount = () => netState.friends.size;
export const onlineCount = () => [...netState.friends.values()].filter((f) => f.online).length;

/** Перезапросить друзей и заявки с сервера (после действий) */
export async function refreshAccount() {
  const me = await account.me();
  setFriends(me.friends || []);
  setRequests(me.requests || { incoming: [], outgoing: [] });
  syncSessionFromPoll(me.session);
  return me;
}

/**
 * Резервный опрос приносит состав комнаты. Обновляем его только когда он реально
 * изменился — иначе каждые 3 с летело бы событие и экран бы дёргался.
 */
function syncSessionFromPoll(remote) {
  const cur = netState.session;
  if (!cur || !remote || cur.roomId !== remote.roomId) return;
  const ids = (list) => (list || []).map((u) => u && u.id).join("|");
  if (ids(cur.members) === ids(remote.members) && (cur.game || "") === (remote.game || "")) return;
  setSession({ ...cur, game: remote.game || cur.game, members: remote.members || cur.members });
}

function patchFriend(user) {
  if (!user || !user.id) return;
  if (user.isMe) return;
  const prev = netState.friends.get(user.id);
  if (!prev) return;
  const next = { ...prev, ...user };
  const changed =
    prev.online !== next.online ||
    (prev.game || "") !== (next.game || "") ||
    (prev.roomId || "") !== (next.roomId || "") ||
    prev.nick !== next.nick ||
    prev.title !== next.title;
  netState.friends.set(user.id, next);
  if (!changed) return;
  friendsSig = sigFriends([...netState.friends.values()]);
  emit("friends:presence", { user: next });
}

/* ---------------- резервный режим: опрос по HTTP ---------------- */
const POLL_MS = 3000;

function startPolling() {
  if (pollTimer) return;
  netState.mode = "poll";
  netState.connected = true;
  emit("net:open", { mode: "poll" });
  const tick = async () => {
    if (typeof document !== "undefined" && document.hidden) return;
    try {
      await refreshAccount();
      netState.connected = true;
    } catch (err) {
      if (err.status !== 401) {
        netState.connected = false;
        emit("net:close", {});
      }
    }
  };
  tick();
  pollTimer = setInterval(tick, POLL_MS);
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && pollTimer) tick();
    });
  }
}

function stopPolling() {
  if (!pollTimer) return;
  clearInterval(pollTimer);
  pollTimer = null;
}

/* ---------------- подключение ---------------- */
function connect() {
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;

  const proto = location.protocol === "https:" ? "wss" : "ws";
  try {
    socket = new WebSocket(`${proto}://${location.host}/ws`);
  } catch (err) {
    scheduleReconnect();
    return;
  }

  socket.addEventListener("open", () => {
    retry = 0;
    wsFailures = 0;
    clearTimeout(wsWatchdog);
    stopPolling();
    netState.connected = true;
    netState.mode = "ws";
    emit("net:open", { mode: "ws" });
  });

  socket.addEventListener("message", (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    handle(msg);
  });

  socket.addEventListener("close", () => {
    if (closedByUs) {
      netState.connected = false;
      netState.mode = "off";
      emit("net:close", {});
      return;
    }
    wsFailures += 1;
    // прокси без поддержки WebSocket → переходим на опрос, приложение остаётся живым
    if (wsFailures >= 2) startPolling();
    // пока идёт опрос, «связи нет» не показываем: данные всё равно обновляются
    if (!pollTimer) {
      netState.connected = false;
      netState.mode = "off";
      emit("net:close", {});
    }
    scheduleReconnect();
  });

  socket.addEventListener("error", () => {
    wsFailures += 1;
    try {
      socket.close();
    } catch {}
    if (wsFailures >= 2) startPolling();
  });
}

function scheduleReconnect() {
  clearTimeout(timer);
  retry += 1;
  // прокси без WebSocket: не долбим рукопожатие каждые пару секунд, опрос и так работает
  const delay = pollTimer ? 30000 : Math.min(15000, 800 * 2 ** Math.min(retry, 4));
  timer = setTimeout(connect, delay);
}

function handle(msg) {
  switch (msg.type) {
    case "hello":
      netState.me = msg.user;
      netState.connected = true;
      emit("net:hello", { user: msg.user });
      if (!restored) {
        restored = true;
        restoreSession();
      }
      break;

    case "friend:presence":
      patchFriend(msg.user);
      break;

    case "friend:request":
      netState.requests.incoming = [
        { id: msg.requestId, user: msg.user, createdAt: new Date().toISOString() },
        ...netState.requests.incoming.filter((r) => r.user?.id !== msg.user?.id),
      ];
      emit("request:incoming", { user: msg.user });
      emit("requests:list", { requests: netState.requests });
      break;

    case "friend:accepted": {
      if (msg.user?.id) {
        netState.requests.incoming = netState.requests.incoming.filter((r) => r.user?.id !== msg.user.id);
        netState.requests.outgoing = netState.requests.outgoing.filter((r) => r.user?.id !== msg.user.id);
        netState.friends.set(msg.user.id, { ...msg.user, online: msg.user.online ?? false });
        emit("friend:accepted", { user: netState.friends.get(msg.user.id) });
        emit("friends:list", { friends: friendList() });
        emit("requests:list", { requests: netState.requests });
      }
      break;
    }

    case "friend:declined":
      if (msg.user?.id) {
        netState.requests.outgoing = netState.requests.outgoing.filter((r) => r.user?.id !== msg.user.id);
        emit("friend:declined", { user: msg.user });
        emit("requests:list", { requests: netState.requests });
      }
      break;

    case "friend:removed":
      if (msg.user?.id) {
        netState.friends.delete(msg.user.id);
        emit("friend:removed", { user: msg.user });
        emit("friends:list", { friends: friendList() });
      }
      break;

    case "session:joined": {
      // друг подключился к комнате: обновляем его присутствие и состав своей комнаты
      const friend = netState.friends.get(msg.user?.id);
      if (friend) {
        netState.friends.set(friend.id, { ...friend, online: true, game: msg.game, roomId: msg.roomId });
        emit("friends:presence", { user: netState.friends.get(friend.id) });
      }
      if (netState.session && netState.session.roomId === msg.roomId) {
        const members = netState.session.members || [];
        if (!members.some((m) => m.id === msg.user.id)) {
          setSession({ ...netState.session, members: [...members, msg.user] });
        }
      }
      emit("session:joined", { user: msg.user, roomId: msg.roomId, game: msg.game });
      break;
    }

    case "pong":
      break;

    default:
      break;
  }
}

export function startNet() {
  closedByUs = false;
  connect();
  // если WebSocket не поднялся за 4 секунды (прокси его режет) — переходим на опрос
  clearTimeout(wsWatchdog);
  wsWatchdog = setTimeout(() => {
    if (netState.mode !== "ws") startPolling();
  }, 4000);
}

export function stopNet() {
  closedByUs = true;
  clearTimeout(timer);
  stopPolling();
  try {
    socket?.close();
  } catch {}
  socket = null;
  netState.connected = false;
}

export function pingNow() {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "ping" }));
}
