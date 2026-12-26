/* ============================================================
   Morblox — ядро приложения: навигация, меню, топбар, модалки
   ============================================================ */

import { DRAWER_NAV, GAMES, SLOT_IDS, TABS } from "./config.js";
import { ITEM_BY_ID, ITEMS } from "./catalog.js";
import { LOGO_SVG, UI as UI_PATHS, icon } from "./icons.js";
import { account, friendsApi } from "./api.js";
import { friendCount, netState, onNet, refreshAccount, stopNet } from "./net.js";
import { getState, subscribe } from "./state.js";
import { viewer } from "./three/viewer.js";
import { toast } from "./ui/toast.js";
import { openModal } from "./ui/modal.js";
import { initSfx, setMusicEnabled, setSfxEnabled, sfx } from "./ui/sfx.js";

import home from "./views/home.js";
import discover, { discoverState } from "./views/discover.js";
import wardrobe, { wardrobeState } from "./views/wardrobe.js";
import avatar from "./views/avatar.js";
import profile from "./views/profile.js";
import settings from "./views/settings.js";
import friends from "./views/friends.js";
import about from "./views/about.js";

const VIEWS = { home, discover, wardrobe, avatar, profile, settings, friends, about };

/** порядок экранов для горячих клавиш 1…6 */
const HOTKEY_ORDER = ["home", "discover", "wardrobe", "avatar", "profile", "friends"];

let current = null;
const $ = (sel) => document.querySelector(sel);

const equippedMap = (state) =>
  SLOT_IDS.reduce((acc, slot) => {
    acc[slot] = state.equipped[slot] ? ITEM_BY_ID.get(state.equipped[slot]) || null : null;
    return acc;
  }, {});

const gameById = (id) => GAMES.find((g) => g.id === id);

/* ============================================================
   Логотипы
   ============================================================ */
function initLogos() {
  $("#loaderLogo")?.insertAdjacentHTML("beforeend", LOGO_SVG);
  $("#brandLogo")?.insertAdjacentHTML("beforeend", LOGO_SVG);
}

/* ============================================================
   Топбар и меню
   ============================================================ */
function buildTabs() {
  const tabs = $("#tabs");
  tabs.innerHTML =
    `<span class="tab-indicator" aria-hidden="true"></span>` +
    TABS.map(
      (t) => `<button class="tab" data-nav="${t.view}" role="tab">${t.label}</button>`
    ).join("");
}

/* Плавно двигаем «пилюлю» под активной вкладкой */
function moveTabIndicator() {
  const tabs = $("#tabs");
  const indicator = tabs?.querySelector(".tab-indicator");
  const active = tabs?.querySelector(".tab.is-active");
  if (!tabs || !indicator) return;

  if (!active) {
    indicator.style.opacity = "0";
    return;
  }

  indicator.style.opacity = "1";
  indicator.style.width = `${active.offsetWidth}px`;
  indicator.style.transform = `translateX(${active.offsetLeft - 4}px)`;
}

function buildDrawer() {
  const nav = $("#drawerNav");
  let index = 0;
  nav.innerHTML = DRAWER_NAV.map(
    (group) => `
      <div class="drawer-group-label">${group.group}</div>
      ${group.items
        .map(
          (item) => `
          <button class="drawer-item" data-nav="${item.view}" style="--i:${index++}">
            ${icon(item.icon, { width: 18 })}
            <span class="d-label">${item.label}</span>
            ${
              item.view === "friends"
                ? `<span class="d-hint" data-drawer-friends>${friendsCount()}</span>`
                : item.hint
                ? `<span class="d-hint">${item.hint}</span>`
                : ""
            }
          </button>`
        )
        .join("")}`
  ).join("");
}

/** сколько друзей на сервере */
function friendsCount() {
  return friendCount();
}

function updateChrome(state = getState()) {
  const { nick, title } = state.profile;
  const initial = (nick.trim().charAt(0) || "M").toUpperCase();

  const setText = (sel, value) => {
    const el = $(sel);
    if (el) el.textContent = value;
  };

  const friendsHint = document.querySelector("[data-drawer-friends]");
  if (friendsHint) friendsHint.textContent = String(friendsCount());

  setText("#topNick", nick);
  setText("#topTitle", title);
  setText("#drawerNick", nick);
  setText("#drawerTitle", title);
  setText("#topAvatar", initial);
  setText("#drawerAvatar", initial);

  paintConnection();

  document.querySelectorAll("#tabs .tab").forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.nav === current);
    tab.setAttribute("aria-selected", String(tab.dataset.nav === current));
  });
  requestAnimationFrame(moveTabIndicator);
  document.querySelectorAll("#drawerNav .drawer-item").forEach((item) => {
    item.classList.toggle("is-active", item.dataset.nav === current);
  });
}

/* ============================================================
   3D-наклон карточек игр под курсором
   ============================================================ */
function initTilt() {
  if (!window.matchMedia("(hover: hover)").matches) return;
  if (document.documentElement.classList.contains("reduce-motion")) return;

  const viewport = $("#viewport");
  if (!viewport) return;

  viewport.addEventListener("pointermove", (e) => {
    const card = e.target.closest(".game-card");
    if (!card) return;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform =
      `translateY(-6px) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 8).toFixed(2)}deg)`;
  });

  viewport.addEventListener("pointerout", (e) => {
    const card = e.target.closest(".game-card");
    if (!card) return;
    if (e.relatedTarget && card.contains(e.relatedTarget)) return;
    card.style.transform = "";
  });
}

/* ============================================================
   Меню-«шторка»
   ============================================================ */
function openDrawer() {
  $("#drawer").classList.add("is-open");
  $("#drawer").setAttribute("aria-hidden", "false");
  $("#scrim").classList.add("is-visible");
  $("#menuBtn").classList.add("is-open");
  $("#menuBtn").setAttribute("aria-expanded", "true");
  sfx.open();
}

function closeDrawer() {
  $("#drawer").classList.remove("is-open");
  $("#drawer").setAttribute("aria-hidden", "true");
  $("#scrim").classList.remove("is-visible");
  $("#menuBtn").classList.remove("is-open");
  $("#menuBtn").setAttribute("aria-expanded", "false");
  sfx.close();
}

const toggleDrawer = () => ($("#drawer").classList.contains("is-open") ? closeDrawer() : openDrawer());

/* ============================================================
   Навигация между экранами
   ============================================================ */
export function navigate(id, { force = false, silent = false } = {}) {
  if (!VIEWS[id]) id = "home";

  closeDrawer();

  if (current === id && !force) {
    updateChrome();
    return;
  }

  const previous = current ? document.getElementById(`view-${current}`) : null;
  if (previous) previous.classList.remove("is-active", "is-entering");

  current = id;
  const el = document.getElementById(`view-${id}`);
  el.innerHTML = VIEWS[id].render(getState());
  el.classList.add("is-active", "is-entering");

  // даём анимации проиграть и убираем класс, чтобы её можно было повторить
  clearTimeout(el._enterTimer);
  el._enterTimer = setTimeout(() => el.classList.remove("is-entering"), 900);

  VIEWS[id].mount?.(el, getState(), { navigate });

  $("#viewport").scrollTo({ top: 0, behavior: "auto" });
  updateChrome();

  if (!silent) sfx.nav();
}

function rerenderCurrent() {
  if (!current) return;
  navigate(current, { force: true, silent: true });
}

/* ============================================================
   Настройки → интерфейс и 3D
   ============================================================ */
/* Слабые устройства: тач + маленький экран + мало ядер/памяти */
export function detectLowDevice() {
  const coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  const small = Math.min(window.innerWidth, window.innerHeight) < 820;
  const lowRam = (navigator.deviceMemory || 8) <= 2;
  return coarse || small || lowRam;
}

/** Облегчённый режим: настройка игрока или авто-детект */
export function isLiteMode(state = getState()) {
  const value = state.settings.lite;
  if (value === true || value === false) return value;
  return detectLowDevice();
}

/** Ставим классы темы до первого рендера 3D */
export function applyLiteClass(state = getState()) {
  const lite = isLiteMode(state);
  document.documentElement.classList.toggle("perf-low", lite);
  document.documentElement.classList.toggle("no-blur", state.settings.blur === false || lite);
  return lite;
}

function applySettings(state = getState()) {
  const s = state.settings;
  const lite = applyLiteClass(state);
  // игрок явно попросил полный режим — снимаем ультра-экономию и «фотографию» 3D
  if (s.lite === false) {
    document.documentElement.classList.remove("perf-ultra");
    viewer.unfreeze();
  }
  document.documentElement.classList.toggle("reduce-motion", s.reduceMotion === true);
  const root = document.documentElement;
  root.dataset.theme = s.darkTheme ? "dark" : "light";
  root.dataset.accent = s.accent || "ink";
  root.dataset.bg = s.bg || "soft";
  root.dataset.radius = s.radius || "md";
  root.dataset.depth = s.depth || "normal";
  root.dataset.density = s.density || "normal";
  root.dataset.panels = s.panels || "solid";
  setSfxEnabled(s.sfx !== false);
  setMusicEnabled(s.music === true);
  viewer.applySettings({ ...s, lite });
}

/* ============================================================
   Статус соединения с сервером
   ============================================================ */
export function paintConnection() {
  const el = $("#netStatus");
  if (!el) return;
  const on = netState.connected;
  const poll = netState.mode === "poll";
  el.classList.toggle("is-on", on);
  el.classList.toggle("is-off", !on);
  const label = el.querySelector(".conn-label");
  if (label) label.textContent = on ? (poll ? "сервер онлайн · опрос" : "сервер онлайн") : "нет связи";
  el.title = on
    ? poll
      ? "WebSocket в этой сети закрыт — данные обновляются опросом каждые 3 секунды"
      : "Соединение с сервером Morblox активно"
    : "Сервер недоступен — переподключаемся";
}

/* ============================================================
   Модалка «Добавить в друзья» — реальный поиск по нику
   ============================================================ */
function openFriendsModal() {
  const row = (u) => {
    const rel = u.relation;
    let action;
    if (u.isMe) action = `<span class="badge badge--soft">это ты</span>`;
    else if (rel === "friend") action = `<span class="badge badge--soft">уже друг</span>`;
    else if (rel === "outgoing") action = `<span class="badge badge--soft">заявка отправлена</span>`;
    else if (rel === "incoming") action = `<span class="badge badge--soft">хочет добавить тебя</span>`;
    else action = `<button class="btn btn--primary btn--sm" data-send="${u.nick}">Добавить</button>`;

    return `
      <div class="player-row" data-player="${u.nick}">
        <span class="avatar-circle avatar-circle--sm">${u.nick.charAt(0).toUpperCase()}</span>
        <div class="p-meta">
          <div class="p-name">${u.nick}</div>
          <div class="p-status">
            <span class="dot ${u.online ? "dot--online" : ""}"></span>
            ${u.online ? (u.roomId ? `играет: ${u.game || "лобби"}` : "онлайн") : "оффлайн"} · ${u.title || "Новичок"}
          </div>
        </div>
        ${action}
      </div>`;
  };

  openModal({
    title: "Добавить в друзья",
    subtitle: "Введи ник — заявка уйдёт на сервер Morblox и придёт игроку сразу",
    width: 520,
    body: `
      <label class="wardrobe-search" style="margin:0">
        ${icon("search", { width: 14 })}
        <input type="search" data-player-search2 placeholder="Ник игрока…" autocomplete="off" style="width:100%" />
      </label>
      <div data-player-list style="display:flex;flex-direction:column;gap:2px"></div>
      <div class="field-hint" data-player-hint>Начни вводить ник — покажем игроков с сервера.</div>`,
    footer: `<button class="btn btn--ghost" data-close>Закрыть</button>
             <button class="btn btn--primary" data-send-nick>${icon("plus", { width: 14 })} Отправить заявку</button>`,
    onMount: (wrap, close) => {
      const input = wrap.querySelector("[data-player-search2]");
      const list = wrap.querySelector("[data-player-list]");
      const hint = wrap.querySelector("[data-player-hint]");

      const runSearch = async () => {
        const query = input.value.trim();
        if (query.length < 2) {
          list.innerHTML = "";
          hint.textContent = "Начни вводить ник — покажем игроков с сервера.";
          return;
        }
        hint.textContent = "Ищем…";
        try {
          const { users } = await friendsApi.search(query);
          hint.textContent = users.length ? "Нажми «Добавить», чтобы отправить заявку." : `Ник «${query}» не найден.`;
          list.innerHTML = users.map(row).join("");
        } catch (err) {
          hint.textContent = err.message || "Поиск недоступен";
        }
      };

      const send = async (nick) => {
        const clean = String(nick || input.value || "").trim();
        if (clean.length < 2) return;
        try {
          const res = await friendsApi.request(clean);
          await refreshAccount();
          updateChrome();
          sfx.ok();
          toast(
            res.status === "accepted" ? `Вы теперь друзья: ${clean}` : `Заявка отправлена: ${clean}`,
            { type: "success", iconName: "check" }
          );
          runSearch();
          if (current === "friends") rerenderCurrent();
        } catch (err) {
          sfx.error();
          toast(err.message || "Не удалось отправить заявку", { type: "error", iconName: "info" });
        }
      };

      let timer = null;
      input.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(runSearch, 260);
      });
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          send(input.value);
        }
      });
      wrap.querySelector("[data-send-nick]").addEventListener("click", () => send(input.value));
      list.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-send]");
        if (btn) send(btn.dataset.send);
      });
      setTimeout(() => input.focus(), 60);
    },
  });
}

/* ============================================================
   Модалка игры
   ============================================================ */
function openGameModal(id) {
  const game = gameById(id);
  if (!game) return;

  openModal({
    title: game.name,
    subtitle: `${game.desc} · ${game.players.toLocaleString("ru-RU")} играют сейчас`,
    width: 520,
    body: `
      <div class="game-art" style="--art-1:${game.c1};--art-2:${game.c2};border-radius:14px;aspect-ratio:16/9">
        <div class="game-glyph"><svg viewBox="0 0 24 24" width="64" height="64" fill="none" stroke="currentColor" stroke-width="1.4">${
          UI_PATHS[game.glyph] || UI_PATHS.cube
        }</svg></div>
      </div>
      <div class="row gap-8" style="flex-wrap:wrap">
        ${game.tags.map((t) => `<span class="chip">${t}</span>`).join("")}
        <span class="badge badge--gold">beta</span>
      </div>
      <div class="field-hint">Игра из каталога Morblox. Запуск появится в следующем обновлении лаунчера.</div>`,
    footer: `
      <button class="btn btn--quiet" data-close>Позже</button>
      <button class="btn btn--accent" data-launch>${icon("play", { width: 14 })} Запустить</button>`,
    onMount: (wrap, close) => {
      wrap.querySelector("[data-launch]").addEventListener("click", (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.innerHTML = `${icon("rotate", { width: 14 })} Запуск…`;
        sfx.ok();
        setTimeout(() => {
          close();
          toast(`«${game.name}» появится в следующем обновлении`, {
            type: "gold",
            iconName: "sparkle",
            duration: 3200,
          });
        }, 1200);
      });
    },
  });
}

/* ============================================================
   Модалка «О лаунчере»
   ============================================================ */
function openAboutModal() {
  openModal({
    title: "Morblox Launcher",
    subtitle: "Наша платформа для игр — версия 1.0.0 (beta)",
    body: `
      <div class="field-hint" style="line-height:1.7">
        Morblox — это лаунчер, в который мы добавляем свои игры. Внутри: аватар в 3D,
        гардероб на ${ITEMS.length} предметов, профиль с ником и титулом, друзья и настройки.
      </div>
      <div class="equip-line"><span class="el-slot">Движок</span><span class="el-name">Three.js r160 + Canvas UI</span></div>
      <div class="equip-line"><span class="el-slot">Гардероб</span><span class="el-name">${ITEMS.length} предметов · 6 слотов</span></div>
      <div class="equip-line"><span class="el-slot">Игр</span><span class="el-name">${GAMES.length} в каталоге</span></div>
      <div class="equip-line"><span class="el-slot">Баланс</span><span class="el-name">∞ морблоксов у каждого</span></div>`,
    footer: `<button class="btn btn--primary" data-close>Понятно</button>`,
  });
}

/* ============================================================
   Предложить игру
   ============================================================ */
function openSuggestModal() {
  openModal({
    title: "Предложить игру",
    subtitle: "Расскажи, что добавить в каталог Morblox",
    width: 500,
    body: `
      <label class="field">
        <span class="field-label">Название</span>
        <input class="input" data-suggest-name placeholder="Например, Sky Parkour 2" />
      </label>
      <label class="field">
        <span class="field-label">Идея</span>
        <textarea class="input" data-suggest-desc placeholder="Пара предложений о геймплее…"></textarea>
      </label>`,
    footer: `<button class="btn btn--quiet" data-close>Отмена</button>
             <button class="btn btn--accent" data-send-suggest>Отправить</button>`,
    onMount: (wrap, close) => {
      wrap.querySelector("[data-send-suggest]").addEventListener("click", () => {
        const name = wrap.querySelector("[data-suggest-name]").value.trim();
        if (!name) {
          toast("Нужно название игры", { type: "error", iconName: "info" });
          return;
        }
        close();
        sfx.ok();
        toast(`«${name}» добавлено в очередь идей`, { type: "success", iconName: "check" });
      });
    },
  });
}

/* ============================================================
   Глобальный поиск
   ============================================================ */
function handleGlobalSearch(e) {
  if (e.key !== "Enter") return;
  const q = e.target.value.trim();
  if (!q) return;

  const inGames = GAMES.filter((g) => g.name.toLowerCase().includes(q.toLowerCase())).length;
  const inItems = ITEMS.filter((i) => i.name.toLowerCase().includes(q.toLowerCase())).length;

  if (inGames > 0 && inGames >= inItems) {
    discoverState.query = q;
    discoverState.tag = "Все";
    navigate("discover", { force: true });
    toast(`Поиск игр: «${q}»`, { iconName: "compass" });
  } else {
    wardrobeState.query = q;
    wardrobeState.slot = "all";
    navigate("wardrobe", { force: true });
    toast(`Поиск предметов: «${q}»`, { iconName: "hanger" });
  }
}

/* ============================================================
   Выход из аккаунта
   ============================================================ */
function confirmLogout() {
  openModal({
    title: "Выйти из аккаунта?",
    subtitle: "Данные останутся на сервере — сможешь войти снова с тем же ником",
    width: 440,
    body: `<div class="field-hint">Образ, избранное и друзья сохранятся. На этом устройстве останутся только настройки оформления.</div>`,
    footer: `<button class="btn btn--quiet" data-close>Остаться</button>
             <button class="btn btn--accent" data-do-logout>${icon("close", { width: 14 })} Выйти</button>`,
    onMount: (wrap) => {
      wrap.querySelector("[data-do-logout]").addEventListener("click", async () => {
        try {
          await account.logout();
        } catch (err) {
          console.warn("[Morblox] выход:", err.message);
        }
        stopNet();
        location.reload();
      });
    },
  });
}

/* ============================================================
   Живые события сервера: присутствие, заявки
   ============================================================ */
function bindNet() {
  onNet(({ type, detail }) => {
    paintConnection();

    if (type === "request:incoming" && detail.user) {
      sfx.ok();
      toast(`${detail.user.nick} хочет добавить тебя в друзья`, {
        type: "info",
        iconName: "friends",
        duration: 4200,
      });
    }

    if (type === "friend:accepted" && detail.user) {
      sfx.ok();
      toast(`${detail.user.nick} теперь у тебя в друзьях`, { type: "success", iconName: "check" });
    }

    if (type === "friend:declined" && detail.user) {
      toast(`${detail.user.nick} отклонил(а) заявку`, { iconName: "info" });
    }

    if (type === "friend:removed" && detail.user) {
      toast(`${detail.user.nick} больше не в друзьях`, { iconName: "info" });
    }

    if (type === "session:joined" && detail.user) {
      toast(`${detail.user.nick} подключился к комнате ${detail.roomId}`, { type: "success", iconName: "gamepad" });
    }

    updateChrome();

    // Экран «Друзья» обновляет себя сам (точечно). Главной достаточно
    // refresh(): он перерисовывает только блок друзей и не трогает 3D-сцену.
    if (current && type !== "net:open" && type !== "net:close") {
      const el = document.getElementById(`view-${current}`);
      if (el) VIEWS[current]?.refresh?.(el, getState(), { type, detail });
    }
  });
}

/* ============================================================
   Глобальные события
   ============================================================ */
function bindGlobalEvents() {
  document.addEventListener("click", (e) => {
    const nav = e.target.closest("[data-nav]");
    if (nav) {
      e.preventDefault();
      navigate(nav.dataset.nav);
      return;
    }

    if (e.target.closest("[data-add-friend]")) {
      openFriendsModal();
      return;
    }

    const play = e.target.closest("[data-play]");
    if (play) {
      openGameModal(play.dataset.play);
      return;
    }

    const card = e.target.closest("[data-game]");
    if (card) {
      openGameModal(card.dataset.game);
      return;
    }

    const friend = e.target.closest("[data-friend]");
    if (friend) {
      toast(`Профиль ${friend.dataset.friend}: сеть ещё в разработке`, { iconName: "user" });
      return;
    }

    // звук на интерактивных элементах
    const interactive = e.target.closest(
      ".btn, .tab, .chip, .icon-btn, .item-card, .slot-row, .friend-card, .card-thumb"
    );
    if (interactive) {
      if (interactive.classList.contains("tab") || interactive.classList.contains("chip")) sfx.select();
      else if (interactive.classList.contains("item-card")) sfx.click();
      else sfx.click();
    }
  });

  $("#logoutBtn")?.addEventListener("click", confirmLogout);

  $("#menuBtn").addEventListener("click", toggleDrawer);
  $("#drawerClose").addEventListener("click", closeDrawer);
  $("#scrim").addEventListener("click", closeDrawer);
  $("#addFriendBtn").addEventListener("click", openFriendsModal);
  $("#globalSearch").addEventListener("keydown", handleGlobalSearch);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if ($("#drawer").classList.contains("is-open")) closeDrawer();
    }
    const typing =
      document.activeElement &&
      (document.activeElement.tagName === "INPUT" ||
        document.activeElement.tagName === "TEXTAREA" ||
        document.activeElement.tagName === "SELECT");

    // быстрый поиск
    if (e.key === "/" && !typing) {
      e.preventDefault();
      $("#globalSearch").focus();
    }

    // 1…6 — переход по экранам
    if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && /^[1-6]$/.test(e.key)) {
      const target = HOTKEY_ORDER[Number(e.key) - 1];
      if (target) {
        e.preventDefault();
        navigate(target);
      }
    }
  });

  /* тихий звук наведения */
  let lastHover = 0;
  document.addEventListener("pointerover", (e) => {
    const el = e.target.closest(
      ".btn, .chip, .tab, .item-card, .slot-row, .game-card, .friend-card, .drawer-item, .icon-btn, .card-thumb"
    );
    if (!el) return;
    const now = performance.now();
    if (now - lastHover < 90) return;
    lastHover = now;
    sfx.hover();
  });

  document.addEventListener("morblox:navigate", (e) => navigate(e.detail?.view || "home"));
  document.addEventListener("morblox:rerender", rerenderCurrent);
  document.addEventListener("morblox:suggest-game", openSuggestModal);
  document.addEventListener("morblox:add-friend", openFriendsModal);

  // часы в меню
  const clock = () => {
    const el = $("#drawerClock");
    if (!el) return;
    const now = new Date();
    el.textContent = now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  };
  clock();
  setInterval(clock, 20000);
}

/* ============================================================
   Подписка на состояние
   ============================================================ */
function bindState() {
  subscribe((state, { type, detail }) => {
    updateChrome(state);
    applySettings(state);

    if (type === "equipped" || type === "reset") {
      viewer.setEquipped(equippedMap(state));
    }

    if (type === "reset") {
      current = null;
      navigate("home", { force: true, silent: true });
      return;
    }

    const el = current ? document.getElementById(`view-${current}`) : null;
    if (el) VIEWS[current]?.refresh?.(el, state, { type, detail });
  });
}

/* ============================================================
   Сторож fps: если даже облегчённого режима не хватает —
   включаем ультра-экономию сами
   ============================================================ */
function sampleFps(ms = 1400) {
  return new Promise((resolve) => {
    const gaps = [];
    let last = performance.now();
    const t0 = last;
    const step = (now) => {
      gaps.push(now - last);
      last = now;
      if (now - t0 < ms) {
        requestAnimationFrame(step);
      } else {
        gaps.shift();
        const avg = gaps.reduce((a, b) => a + b, 0) / Math.max(gaps.length, 1);
        resolve(avg > 0 ? 1000 / avg : 60);
      }
    };
    requestAnimationFrame(step);
  });
}

let perfWatchStarted = false;

export function startPerfWatch() {
  const settings = getState().settings;
  // игрок сам попросил полный режим — не вмешиваемся
  if (perfWatchStarted || settings.lite === false) return;
  perfWatchStarted = true;

  (async () => {
    await new Promise((r) => setTimeout(r, 1400));
    if ((await sampleFps()) >= 40) return; // всё ок, дальше не лезем
    if ((await sampleFps()) >= 40) return;

    document.documentElement.classList.add("perf-ultra");
    try {
      viewer.applySettings({ ...getState().settings, lite: true, quality: 0.7 });
      if (!viewer.interactive) viewer.freeze();
    } catch {
      /* 3D мог не подняться — не страшно */
    }
    toast("Включили максимальную экономию — так плавнее", { iconName: "bolt" });
  })();
}

/* ============================================================
   Инициализация
   ============================================================ */
export function initApp() {
  initSfx();
  applyLiteClass(getState());
  initLogos();
  buildTabs();
  buildDrawer();
  window.addEventListener("resize", moveTabIndicator);

  const state = getState();

  // прогреваем 3D-контекст, пока идёт анимация загрузки
  try {
    viewer.init();
    viewer.setEquipped(equippedMap(state));
  } catch (err) {
    console.warn("[Morblox] 3D недоступен:", err);
  }

  applySettings(state);
  bindGlobalEvents();
  bindNet();
  bindState();
  updateChrome(state);
}

export const appReady = () => {
  navigate("home", { silent: true });
  setTimeout(() => applySettings(getState()), 60);
  setTimeout(() => startPerfWatch(), 400);
};
