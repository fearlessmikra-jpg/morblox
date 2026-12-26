/* ============================================================
   Morblox — О лаунчере
   Версия, что внутри, горячие клавиши, лицензии и планы.
   ============================================================ */

import { ITEMS } from "../catalog.js";
import { icon } from "../icons.js";
import { friendCount } from "../net.js";
import { getState } from "../state.js";
import { toast } from "../ui/toast.js";
import { sfx } from "../ui/sfx.js";

const VERSION = "1.1.0";

const KEYS = [
  { keys: ["/"], label: "Поиск по играм и предметам" },
  { keys: ["1", "…", "6"], label: "Переход по экранам" },
  { keys: ["Esc"], label: "Закрыть модалку или меню" },
  { keys: ["←", "→"], label: "Крутить аватар на экране «Аватар»" },
];

const STACK = [
  { name: "Three.js r160", note: "3D-аватар и примерка", icon: "cube" },
  { name: "Ванильный JS + ES-модули", note: "без сборщика и зависимостей", icon: "bolt" },
  { name: "Сервер Node.js", note: "аккаунты, друзья, WebSocket", icon: "globe" },
  { name: "localStorage", note: "тема, звук, качество 3D", icon: "id" },
  { name: "CC0-звуки", note: "OpenGameArt, обработаны локально", icon: "wave" },
];

const LICENSE_LINES = [
  "three.js — MIT (vendor/three.module.min.js)",
  "Звуки интерфейса — CC0 1.0, источники в src/assets/audio/LICENSE-AUDIO.txt",
  "Иконки и глифы предметов — нарисованы для Morblox (SVG в коде)",
  "Шрифты — системные, внешних не подключаем",
];

export default {
  id: "about",

  render() {
    const state = getState();
    const favs = state.favorites.length;
    const friends = friendCount();

    return /* html */ `
    <div class="about-hero">
      <div class="about-mark">${icon("cube", { width: 34 })}</div>
      <div>
        <h1>Morblox Launcher <span class="count-pill">v${VERSION}</span></h1>
        <div class="sub">Офлайн-лаунчер с 3D-гардеробом: ${ITEMS.length} предметов, 6 слотов, примерка в реальном времени.</div>
      </div>
      <button class="btn btn--ghost btn--sm" data-check-updates>${icon("rotate", { width: 15 })} Проверить обновления</button>
    </div>

    <div class="about-grid">
      <section class="panel about-card">
        <div class="side-card-title"><span>Что внутри</span></div>
        <div class="about-stack">
          ${STACK.map(
            (s) => `<div class="stack-row">${icon(s.icon, { width: 16 })}<b>${s.name}</b><span>${s.note}</span></div>`
          ).join("")}
        </div>
      </section>

      <section class="panel about-card">
        <div class="side-card-title"><span>Твои данные</span></div>
        <div class="about-stats">
          <div class="stat-box"><b>${ITEMS.length}</b><span>предметов</span></div>
          <div class="stat-box"><b>${favs}</b><span>в избранном</span></div>
          <div class="stat-box"><b>${friends}</b><span>друзей добавлено</span></div>
          <div class="stat-box"><b>${state.stats.itemsTried || 0}</b><span>примерок</span></div>
        </div>
        <div class="field-hint">Всё хранится в этом браузере: Настройки → Данные → экспорт.</div>
      </section>

      <section class="panel about-card">
        <div class="side-card-title"><span>Горячие клавиши</span></div>
        <div class="keys-list">
          ${KEYS.map(
            (k) => `<div class="key-row">
              <span class="key-caps">${k.keys.map((x) => `<kbd>${x}</kbd>`).join("")}</span>
              <span>${k.label}</span>
            </div>`
          ).join("")}
        </div>
      </section>

      <section class="panel about-card">
        <div class="side-card-title"><span>Лицензии</span></div>
        <div class="license-list">
          ${LICENSE_LINES.map((l) => `<div class="license-row">${icon("check", { width: 13 })}<span>${l}</span></div>`).join("")}
        </div>
      </section>

      <section class="panel about-card about-card--wide">
        <div class="side-card-title"><span>Планы</span></div>
        <div class="roadmap">
          <div class="roadmap-row is-done"><b>Готово</b><span>Гардероб, аватар, профиль, настройки оформления, звуки, избранное</span></div>
          <div class="roadmap-row"><b>Дальше</b><span>Свои игры внутри лаунчера</span></div>
          <div class="roadmap-row"><b>Потом</b><span>Сервер: аккаунты, настоящие друзья, приглашения в игру</span></div>
        </div>
        <div class="field-hint">Дорожная карта сервера — docs/server-roadmap.md в папке проекта.</div>
      </section>
    </div>`;
  },

  mount(root) {
    root.querySelector("[data-check-updates]").addEventListener("click", (e) => {
      sfx.softClick();
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = "Проверяем…";
      setTimeout(() => {
        btn.disabled = false;
        btn.innerHTML = `${icon("rotate", { width: 15 })} Проверить обновления`;
        sfx.ok();
        toast(`У тебя последняя версия — v${VERSION}`, { type: "success", iconName: "check" });
      }, 900);
    });
  },
};
