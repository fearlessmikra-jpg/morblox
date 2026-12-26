/* ============================================================
   Morblox — Друзья (настоящий список с сервера)

   Данные приходят из GET /api/me и живут в netState.
   Заявки, статусы «онлайн / во что играет» прилетают по WebSocket,
   поэтому экран обновляется сам, без перезагрузки.
   ============================================================ */

import { friendsApi, sessionApi } from "../api.js";
import { friendList, netState, onNet, refreshAccount, setSession } from "../net.js";
import { icon } from "../icons.js";
import { sfx } from "../ui/sfx.js";
import { toast } from "../ui/toast.js";

const viewState = {
  filter: "all",
  query: "",
  found: [],
  searching: false,
  pending: new Set(),
};

const NICK_RE = /^[A-Za-zА-Яа-яЁё0-9_.\-]{2,18}$/;
const LOBBY_GAME = "Лобби Morblox";

const initial = (nick) => String(nick || "?").trim().charAt(0).toUpperCase();

/** Меняет HTML только если он реально изменился — без мигания и перезапуска анимаций */
function setHtml(el, html) {
  if (!el) return;
  if (el.__html === html) return;
  el.__html = html;
  el.innerHTML = html;
}

function ago(iso) {
  if (!iso) return "давно";
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff) || diff < 0) return "недавно";
  const min = Math.floor(diff / 60000);
  if (min < 1) return "только что";
  if (min < 60) return `${min} ${min === 1 ? "минуту" : min < 5 ? "минуты" : "минут"} назад`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} ${h === 1 ? "час" : h < 5 ? "часа" : "часов"} назад`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? "день" : d < 5 ? "дня" : "дней"} назад`;
}

function statusOf(user) {
  if (user.online && user.roomId) return { text: `Играет: ${user.game || LOBBY_GAME}`, online: true, inGame: true };
  if (user.online) return { text: "В лаунчере", online: true, inGame: false };
  return { text: `Был(а) в сети ${ago(user.lastSeen)}`, online: false, inGame: false };
}

/* ---------------- строки списка ---------------- */

function friendRow(f, i) {
  const st = statusOf(f);
  const busy = viewState.pending.has(f.id);
  return /* html */ `
  <article class="friend-line ${st.online ? "is-online" : ""}" data-friend-row="${f.id}" style="animation-delay:${i * 22}ms">
    <span class="avatar-circle avatar-circle--sm friend-ava">${initial(f.nick)}</span>
    <div class="fr-main">
      <div class="fr-name">${f.nick}<span class="badge badge--soft">${f.title || "Новичок"}</span></div>
      <div class="fr-status"><span class="dot ${st.online ? "dot--online" : ""}"></span>${st.text}</div>
    </div>
    <div class="fr-actions">
      ${
        st.inGame
          ? `<button class="btn btn--primary btn--sm" data-join-friend="${f.id}" ${busy ? "disabled" : ""}>
               ${icon("gamepad", { width: 14 })} <span class="fr-invite-label">Подключиться</span>
             </button>`
          : `<span class="fr-hint">${st.online ? "не в игре" : ""}</span>`
      }
      <button class="btn btn--quiet btn--sm" data-remove-friend="${f.id}" title="Удалить из друзей">
        ${icon("trash", { width: 14 })}
      </button>
    </div>
  </article>`;
}

function requestRow(r) {
  return /* html */ `
  <article class="friend-line is-request" data-request-row="${r.id}">
    <span class="avatar-circle avatar-circle--sm friend-ava">${initial(r.user.nick)}</span>
    <div class="fr-main">
      <div class="fr-name">${r.user.nick}<span class="badge badge--soft">${r.user.title || "Новичок"}</span></div>
      <div class="fr-status"><span class="dot dot--online"></span>хочет добавить тебя в друзья</div>
    </div>
    <div class="fr-actions">
      <button class="btn btn--primary btn--sm" data-accept-request="${r.id}">${icon("check", { width: 14 })} Принять</button>
      <button class="btn btn--quiet btn--sm" data-decline-request="${r.id}" title="Отклонить">${icon("close", { width: 14 })}</button>
    </div>
  </article>`;
}

function outgoingRow(r) {
  return /* html */ `
  <div class="side-line" data-outgoing-row="${r.id}">
    ${icon("rotate", { width: 15 })}
    <span><b>${r.user.nick}</b> — заявка отправлена ${ago(r.createdAt)}</span>
  </div>`;
}

/* ---------------- поиск по нику ---------------- */

function searchResultRow(u) {
  const rel = u.relation;
  let action;
  if (u.isMe) action = `<span class="badge badge--soft">это ты</span>`;
  else if (rel === "friend") action = `<span class="badge badge--soft">${icon("check", { width: 12 })} уже друг</span>`;
  else if (rel === "outgoing") action = `<span class="badge badge--soft">заявка отправлена</span>`;
  else if (rel === "incoming")
    action = `<button class="btn btn--primary btn--sm" data-accept-from="${u.id}">${icon("check", { width: 13 })} Принять</button>`;
  else
    action = `<button class="btn btn--primary btn--sm" data-add-result="${u.nick}">${icon("plus", { width: 13 })} Заявка</button>`;

  return /* html */ `
  <div class="suggest-row" data-found-row="${u.nick}">
    <span class="avatar-circle avatar-circle--sm friend-ava">${initial(u.nick)}</span>
    <span class="sr-main">
      <span class="sr-name">${u.nick}</span>
      <span class="sr-meta"><span class="dot ${u.online ? "dot--online" : ""}"></span>${
    u.online ? (u.roomId ? `играет: ${u.game || LOBBY_GAME}` : "онлайн") : "оффлайн"
  } · ${u.title || "Новичок"}</span>
    </span>
    ${action}
  </div>`;
}

function searchResultsHtml() {
  if (viewState.searching) {
    return `<div class="empty empty--soft">${icon("rotate", { width: 22 })}<span>Ищем игрока…</span></div>`;
  }
  const q = viewState.query.trim();
  if (!q) return `<div class="field-hint">Введи ник — сервер найдёт игрока, и ты отправишь заявку.</div>`;
  if (!viewState.found.length) {
    return `<div class="empty empty--soft">${icon("user", { width: 24 })}<span>Ник «${q}» не найден. Проверь написание — ник чувствителен к регистру только в отображении.</span></div>`;
  }
  return viewState.found.map(searchResultRow).join("");
}

/* ---------------- сам экран ---------------- */

export default {
  id: "friends",

  render() {
    return /* html */ `
    <div class="wardrobe-head">
      <div>
        <h1>Друзья <span class="count-pill" data-friends-count>0</span></h1>
        <div class="sub" data-friends-sub>подключаемся к серверу…</div>
      </div>
      <div class="wardrobe-actions">
        <button class="btn btn--ghost btn--sm" data-create-room>${icon("gamepad", { width: 15 })} Открыть комнату</button>
        <button class="btn btn--primary btn--sm" data-focus-add>${icon("plus", { width: 15 })} Добавить друга</button>
      </div>
    </div>

    <div class="session-bar" data-session-bar hidden></div>

    <div class="friends-layout">
      <section class="panel friends-main">
        <div class="friends-toolbar">
          <label class="item-search">
            ${icon("search", { width: 14 })}
            <input type="search" data-friend-search placeholder="Поиск по друзьям…" autocomplete="off" />
          </label>
          <div class="chip-scroll" data-friend-filters>
            <button class="chip is-active" data-friend-filter="all">Все</button>
            <button class="chip" data-friend-filter="online">Онлайн</button>
            <button class="chip" data-friend-filter="game">В игре</button>
          </div>
        </div>

        <div data-requests-block></div>
        <div class="friend-list" data-friend-list></div>
      </section>

      <aside class="friends-side">
        <div class="settings-group" data-add-group>
          <div class="settings-group-head">Добавить по нику</div>
          <div class="friends-add">
            <label class="field">
              <span class="field-label">Ник в Morblox</span>
              <input class="input" maxlength="18" data-friend-name placeholder="например, BlockyPilot"
                autocomplete="off" spellcheck="false" />
              <span class="field-hint">2–18 символов: буквы, цифры, «_», «.», «-»</span>
            </label>
            <button class="btn btn--primary btn--sm" data-friend-submit>${icon("plus", { width: 14 })} Отправить заявку</button>
          </div>
          <div class="search-results" data-search-results></div>
        </div>

        <div class="settings-group">
          <div class="settings-group-head">Мои заявки</div>
          <div class="settings-side-body" data-outgoing-list></div>
        </div>

        <div class="settings-group friends-note">
          <div class="settings-group-head">${icon("globe", { width: 13 })} Связь с сервером</div>
          <div class="settings-side-body">
            <div class="side-line" data-net-line>${icon("globe", { width: 15 })}<span>…</span></div>
            <div class="side-line">${icon("lock", { width: 15 })}<span>Аккаунт, друзья и образ хранятся на сервере Morblox — заходи с любого устройства.</span></div>
          </div>
        </div>
      </aside>
    </div>`;
  },

  mount(root) {
    const q = (sel) => root.querySelector(sel);

    /* ---------- отрисовка частей ---------- */
    const paintHead = () => {
      const total = netState.friends.size;
      const online = friendList().filter((f) => f.online).length;
      q("[data-friends-count]").textContent = String(total);
      q("[data-friends-sub]").textContent = total
        ? `${online} онлайн · ${netState.requests.incoming.length} заявок в друзья`
        : "пока пусто — добавь друга по нику справа";
      const line = q("[data-net-line]");
      if (line) {
        line.innerHTML = netState.connected
          ? `${icon("check", { width: 15 })}<span>Соединение активно — статусы обновляются сразу.</span>`
          : `${icon("rotate", { width: 15 })}<span>Переподключаемся к серверу…</span>`;
      }
    };

    const paintRequests = () => {
      const list = netState.requests.incoming;
      setHtml(q("[data-requests-block]"), list.length
        ? `<div class="requests-block">
             <div class="requests-title">Заявки в друзья <span class="count-pill">${list.length}</span></div>
             ${list.map(requestRow).join("")}
           </div>`
        : "");
    };

    const paintOutgoing = () => {
      const list = netState.requests.outgoing;
      setHtml(
        q("[data-outgoing-list]"),
        list.length
          ? list.map(outgoingRow).join("")
          : `<div class="side-line">${icon("info", { width: 15 })}<span>Отправленных заявок нет.</span></div>`
      );
    };

    const visibleFriends = () => {
      const query = viewState.query.trim().toLowerCase();
      return friendList().filter((f) => {
        if (viewState.filter === "online" && !f.online) return false;
        if (viewState.filter === "game" && !(f.online && f.roomId)) return false;
        if (!query) return true;
        return f.nick.toLowerCase().includes(query);
      });
    };

    const paintList = () => {
      const list = visibleFriends();
      setHtml(
        q("[data-friend-list]"),
        list.length
          ? list.map(friendRow).join("")
          : `<div class="empty">${icon("friends", { width: 30 })}<span>${
              netState.friends.size
                ? "Никого не нашлось. Измени фильтр или поиск."
                : "Друзей пока нет. Напиши ник друга справа и отправь заявку — она придёт ему мгновенно."
            }</span></div>`
      );
    };

    const paintSession = () => {
      const bar = q("[data-session-bar]");
      const s = netState.session;
      const btn = q("[data-create-room]");
      if (s) {
        bar.hidden = false;
        setHtml(bar, `
          <span class="dot dot--online"></span>
          <span class="sb-text">Ты в комнате <b>${s.game}</b> · код <b class="mono">${s.roomId}</b>
            ${s.members?.length ? `· ${s.members.length} ${s.members.length === 1 ? "игрок" : "игроков"}` : ""}</span>
          <button class="btn btn--quiet btn--sm" data-leave-room>Выйти из комнаты</button>`);
        btn.disabled = true;
      } else {
        bar.hidden = true;
        setHtml(bar, "");
        btn.disabled = false;
      }
    };

    const paintResults = () => {
      setHtml(q("[data-search-results]"), searchResultsHtml());
    };

    const paintAll = () => {
      paintHead();
      paintRequests();
      paintOutgoing();
      paintList();
      paintSession();
      paintResults();
    };

    /* ---------- действия с сервером ---------- */
    const reload = async () => {
      try {
        await refreshAccount();
      } catch (err) {
        if (err.status !== 401) console.warn("[Morblox] друзья не обновились:", err.message);
      }
      paintAll();
    };

    const sendRequest = async (nick) => {
      const clean = String(nick || "").trim();
      if (!NICK_RE.test(clean)) {
        sfx.error();
        toast("Ник: 2–18 символов, буквы, цифры, «_ . -»", { type: "error", iconName: "info" });
        return false;
      }
      try {
        const res = await friendsApi.request(clean);
        await reload();
        if (res.status === "accepted") {
          sfx.ok();
          toast(`${clean} тоже отправил(а) заявку — вы теперь друзья`, { type: "success", iconName: "friends" });
        } else {
          sfx.ok();
          toast(`Заявка отправлена: ${clean}`, { type: "success", iconName: "check" });
        }
        return true;
      } catch (err) {
        sfx.error();
        toast(err.message || "Не удалось отправить заявку", { type: "error", iconName: "info" });
        return false;
      }
    };

    const respond = async (requestId, accept) => {
      try {
        await friendsApi.respond(requestId, accept);
        await reload();
        if (accept) {
          sfx.ok();
          toast("Заявка принята — игрок в списке друзей", { type: "success", iconName: "friends" });
        } else {
          sfx.unequip();
          toast("Заявка отклонена", { iconName: "close" });
        }
      } catch (err) {
        sfx.error();
        toast(err.message || "Не получилось ответить на заявку", { type: "error", iconName: "info" });
      }
    };

    const joinFriend = async (friendId) => {
      viewState.pending.add(friendId);
      paintList();
      try {
        const res = await sessionApi.join(friendId);
        setSession({ roomId: res.roomId, game: res.game, members: res.members || [] });
        sfx.ok();
        toast(`Подключился: ${res.game} · комната ${res.roomId}`, { type: "success", iconName: "gamepad", duration: 3600 });
        paintSession();
      } catch (err) {
        sfx.error();
        toast(err.message || "Друг сейчас не в игре", { type: "error", iconName: "info" });
      } finally {
        viewState.pending.delete(friendId);
        paintList();
      }
    };

    const removeFriend = async (friendId) => {
      const user = netState.friends.get(friendId);
      try {
        await friendsApi.remove(friendId);
        await reload();
        sfx.unequip();
        toast(`${user?.nick || "Игрок"} удалён из друзей`, { iconName: "trash" });
      } catch (err) {
        sfx.error();
        toast(err.message || "Не удалось удалить друга", { type: "error", iconName: "info" });
      }
    };

    const createRoom = async () => {
      try {
        const res = await sessionApi.start(LOBBY_GAME);
        setSession({ roomId: res.roomId, game: res.game, members: res.members || [] });
        sfx.ok();
        toast(`Комната открыта: ${res.roomId}. Друзья увидят её в списке.`, { type: "success", iconName: "globe", duration: 4200 });
        paintSession();
      } catch (err) {
        sfx.error();
        toast(err.message || "Не удалось открыть комнату", { type: "error", iconName: "info" });
      }
    };

    const leaveRoom = async () => {
      try {
        await sessionApi.leave();
      } catch (err) {
        console.warn(err);
      }
      setSession(null);
      sfx.close();
      toast("Вышел из комнаты", { iconName: "close" });
      paintSession();
    };

    const search = async () => {
      const query = viewState.query.trim();
      if (query.length < 2) {
        viewState.found = [];
        paintResults();
        return;
      }
      viewState.searching = true;
      paintResults();
      try {
        const { users } = await friendsApi.search(query);
        if (viewState.query.trim() !== query) return;
        viewState.found = users || [];
      } catch (err) {
        viewState.found = [];
        if (err.status !== 401) console.warn("[Morblox] поиск не удался:", err.message);
      } finally {
        viewState.searching = false;
        paintResults();
      }
    };

    /* ---------- обработчики ---------- */
    const nameInput = q("[data-friend-name]");
    const searchInput = q("[data-friend-search]");

    q("[data-focus-add]").addEventListener("click", () => {
      q("[data-add-group]").scrollIntoView({ block: "nearest", behavior: "smooth" });
      nameInput.focus();
    });

    q("[data-friend-submit]").addEventListener("click", async () => {
      const ok = await sendRequest(nameInput.value);
      if (ok) nameInput.value = "";
    });

    nameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        q("[data-friend-submit]").click();
      }
    });

    let searchTimer = null;
    nameInput.addEventListener("input", () => {
      clearTimeout(searchTimer);
      viewState.query = nameInput.value;
      searchTimer = setTimeout(search, 260);
    });

    let listTimer = null;
    searchInput.addEventListener("input", () => {
      clearTimeout(listTimer);
      listTimer = setTimeout(() => {
        viewState.query = searchInput.value;
        paintList();
      }, 120);
    });

    q("[data-friend-filters]").addEventListener("click", (e) => {
      const chip = e.target.closest("[data-friend-filter]");
      if (!chip) return;
      viewState.filter = chip.dataset.friendFilter;
      q("[data-friend-filters]")
        .querySelectorAll("[data-friend-filter]")
        .forEach((c) => c.classList.toggle("is-active", c === chip));
      sfx.select();
      paintList();
    });

    root.addEventListener("click", (e) => {
      const accept = e.target.closest("[data-accept-request]");
      if (accept) return void respond(accept.dataset.acceptRequest, true);

      const decline = e.target.closest("[data-decline-request]");
      if (decline) return void respond(decline.dataset.declineRequest, false);

      const join = e.target.closest("[data-join-friend]");
      if (join) return void joinFriend(join.dataset.joinFriend);

      const remove = e.target.closest("[data-remove-friend]");
      if (remove) return void removeFriend(remove.dataset.removeFriend);

      const addResult = e.target.closest("[data-add-result]");
      if (addResult) return void sendRequest(addResult.dataset.addResult);

      const acceptFrom = e.target.closest("[data-accept-from]");
      if (acceptFrom) {
        const req = netState.requests.incoming.find((r) => r.user?.id === acceptFrom.dataset.acceptFrom);
        if (req) return void respond(req.id, true);
        toast("Заявка уже обработана", { iconName: "info" });
        return void reload();
      }

      if (e.target.closest("[data-leave-room]")) return void leaveRoom();
    });

    q("[data-create-room]").addEventListener("click", createRoom);

    /* ---------- живые обновления ---------- */
    const off = onNet(() => {
      if (!root.isConnected) {
        off();
        return;
      }
      paintAll();
    });

    paintAll();
    reload();
  },

  refresh(root) {
    if (!root.isConnected) return;
    /* экран сам себя перерисовывает по WebSocket-событиям */
  },
};
