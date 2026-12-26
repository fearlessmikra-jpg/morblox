/* ============================================================
   Morblox — состояние игрока.

   Источник правды для аккаунта — сервер (ник, титул, био,
   экипировка, избранное). В localStorage остаются только
   локальные настройки: тема, звук, качество 3D.
   ============================================================ */

import { account } from "./api.js";
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, SLOT_IDS } from "./config.js";

const STORAGE_KEY = "morblox.save.v1";

/** аккаунт привязан к серверу → правки уходят в API */
let serverMode = false;
/** последний профиль с сервера: нужен, чтобы «сброс» не стирал аккаунт */
let serverProfile = null;

const defaults = () => ({
  profile: { ...DEFAULT_PROFILE },
  equipped: SLOT_IDS.reduce((acc, id) => ((acc[id] = null), acc), {}),
  settings: { ...DEFAULT_SETTINGS },
  stats: { itemsTried: 0, sessions: 1 },
  favorites: [],
  account: null,
  updatedAt: Date.now(),
});

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults();
    const parsed = JSON.parse(raw);
    const base = defaults();
    return {
      ...base,
      profile: { ...base.profile, ...(parsed.profile || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) },
      equipped: { ...base.equipped, ...(parsed.equipped || {}) },
      stats: { ...base.stats, ...(parsed.stats || {}) },
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
    };
  } catch (err) {
    console.warn("[Morblox] не удалось прочитать сохранение:", err);
    return defaults();
  }
}

let state = load();
const listeners = new Set();

/* ---------- запись локально ---------- */
function writeLocal() {
  try {
    state.updatedAt = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("[Morblox] не удалось сохранить:", err);
  }
}

/* ---------- запись на сервер (экипировка + избранное) ---------- */
let pushTimer = null;
function pushToServer(delay = 400) {
  if (!serverMode) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    account
      .saveState({ equipped: state.equipped, favorites: state.favorites })
      .catch((err) => console.warn("[Morblox] не удалось сохранить образ на сервере:", err.message));
  }, delay);
}

function persist({ push = true } = {}) {
  writeLocal();
  if (push) pushToServer();
}

function notify(type, detail) {
  listeners.forEach((fn) => fn(state, { type, detail }));
}

/* ---------- публичное API ---------- */

export const getState = () => state;

export const isServerMode = () => serverMode;

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Универсальное обновление: мутатор получает draft-объект состояния */
export function update(mutator, { type = "update", silent = false, detail, push = true } = {}) {
  mutator(state);
  persist({ push });
  if (!silent) notify(type, detail);
  return state;
}

/**
 * Привязка к аккаунту с сервера: профиль, образ, избранное.
 * @param {object} payload ответ GET /api/me
 */
export function hydrate(payload) {
  const { me, profile, equipped, favorites } = payload || {};
  serverMode = true;

  state.profile = {
    ...state.profile,
    nick: profile?.nick || me?.nick || state.profile.nick,
    title: profile?.title || me?.title || state.profile.title,
    bio: profile?.bio || "",
  };
  serverProfile = { ...state.profile };

  SLOT_IDS.forEach((slot) => {
    state.equipped[slot] = equipped?.[slot] || null;
  });

  state.favorites = Array.isArray(favorites) ? favorites.slice() : [];
  state.account = me ? { id: me.id, createdAt: me.createdAt, lastSeen: me.lastSeen } : null;

  persist({ push: false });
  notify("hydrate");
  return state;
}

export function setProfile(patch, meta) {
  const next = update((s) => Object.assign(s.profile, patch), { type: "profile", push: false, ...meta });
  if (serverMode) {
    serverProfile = { ...serverProfile, ...patch };
    account
      .updateProfile({ title: next.profile.title, bio: next.profile.bio })
      .catch((err) => console.warn("[Morblox] профиль не сохранился:", err.message));
  }
  return next;
}

export function setSetting(key, value) {
  return update((s) => (s.settings[key] = value), { type: "settings", detail: key, push: false });
}

export function equipItem(item) {
  return update(
    (s) => {
      s.equipped[item.slot] = item.id;
      s.stats.itemsTried = (s.stats.itemsTried || 0) + 1;
    },
    { type: "equipped", detail: item }
  );
}

export function unequipSlot(slot) {
  return update((s) => (s.equipped[slot] = null), { type: "equipped", detail: { slot } });
}

export function toggleEquip(item) {
  const isOn = state.equipped[item.slot] === item.id;
  return isOn ? unequipSlot(item.slot) : equipItem(item);
}

/* ---------- избранное ---------- */

export const isFavorite = (id) => state.favorites.includes(id);

export function toggleFavorite(id) {
  const on = isFavorite(id);
  update(
    (s) => {
      s.favorites = on ? s.favorites.filter((x) => x !== id) : [id, ...s.favorites];
    },
    { type: "favorites", detail: { id, on: !on } }
  );
  return !on;
}

export function clearFavorites() {
  update((s) => (s.favorites = []), { type: "favorites", detail: { cleared: true } });
}

export function resetAll() {
  const keepSettings = { ...state.settings };
  state = defaults();
  state.settings = keepSettings;
  if (serverProfile) state.profile = { ...serverProfile };
  try {
    localStorage.removeItem(STORAGE_KEY);
    writeLocal();
  } catch (err) {
    console.warn(err);
  }
  notify("reset");
  pushToServer(0);
  return state;
}

export const isEquipped = (item) => state.equipped[item.slot] === item.id;
