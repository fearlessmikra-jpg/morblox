/* ============================================================
   Morblox — экран Home
   ============================================================ */

import { CONTINUE_PLAYING, GAMES, SLOTS } from "../config.js";
import { friendList } from "../net.js";
import { ITEMS } from "../catalog.js";
import { gameCard, friendCard } from "../ui/cards.js";
import { icon, itemGlyph } from "../icons.js";
import { viewer } from "../three/viewer.js";

const gameById = (id) => GAMES.find((g) => g.id === id);

const friendsSig = (list) =>
  list
    .map((f) => `${f.id}|${f.online ? 1 : 0}|${f.game || ""}|${f.roomId || ""}`)
    .join(";");

/** блок «Друзья» на главной: перерисовывается только при реальном изменении */
function friendsBlock(friends) {
  const playing = friends.filter((f) => f.online && f.roomId);
  const sub = friends.length
    ? `${friends.filter((f) => f.online).length} онлайн${playing.length ? ` · ${playing.length} в игре` : ""}`
    : "пока никого — добавь по нику";

  return /* html */ `
    <section class="section" data-home-friends data-sig="${friendsSig(friends)}">
      <div class="section-head">
        <h2>Друзья</h2>
        <span class="sub">${sub}</span>
        <div class="row gap-8" style="margin-left:auto">
          <button class="btn btn--quiet btn--sm" data-add-friend>Добавить в друзья +</button>
          <button class="btn btn--ghost btn--sm" data-nav="friends">Все друзья</button>
        </div>
      </div>
      ${
        friends.length
          ? `<div class="friend-row">${friends.slice(0, 8).map(friendCard).join("")}</div>`
          : `<div class="catalog-empty">
              <div class="catalog-empty-art">${icon("friends", { width: 30 })}</div>
              <div class="catalog-empty-text">
                <b>Здесь появятся твои друзья</b>
                <span>Нажми «Добавить в друзья» и введи ник — заявка уйдёт на сервер Morblox, а друг увидит её сразу.</span>
              </div>
            </div>`
      }
    </section>`;
}



export default {
  id: "home",

  render(state) {
    const { profile } = state;
    const continueGames = CONTINUE_PLAYING.map(gameById).filter(Boolean);
    const friends = friendList();

    return /* html */ `
    <div class="home-grid">
      <section class="hero">
        <div class="hero-blocks"><i></i><i></i><i></i><i></i><i></i><i></i></div>

        <div class="hero-content">
          <span class="hero-eyebrow">
            <span class="dot dot--online"></span>
            лаунчер · ${ITEMS.length} предметов · beta
          </span>

          <h1>Привет, <em data-pp-nick>${profile.nick}</em>.<br />Наши игры — в одном месте.</h1>

          <p>
            Morblox — это наш собственный лаунчер: собирай аватар, примеряй вещи из гардероба
            и запускай игры, которые мы добавляем каждую неделю.
          </p>

          <div class="hero-actions">
            <button class="btn btn--primary" data-nav="discover">Смотреть игры</button>
            <button class="btn btn--ghost" data-nav="wardrobe">Открыть гардероб</button>
          </div>
        </div>

        <div class="hero-art" aria-hidden="true">
          ${["hat", "face", "top", "shoes"]
            .map((id, i) => {
              const slot = SLOTS.find((s) => s.id === id);
              const tints = [
                ["#e9f0ff", "#2f6bff"],
                ["#e6f7ef", "#0f9a55"],
                ["#fff3e2", "#c8871f"],
                ["#f1ecff", "#7c4dff"],
              ][i];
              return `<span class="ha-tile" style="--tint:${tints[0]};--ink:${tints[1]}">${itemGlyph(
                slot?.glyph || "cube",
                { depth: true, color: tints[1] }
              )}</span>`;
            })
            .join("")}
        </div>
      </section>

      <aside class="profile-panel">
        <div class="stage-3d" data-stage="home">
          <span class="stage-label">твой аватар</span>
          <span class="stage-hint only-hover">потяни, чтобы повернуть</span>
        </div>
        <div class="profile-panel-foot">
          <div class="pp-name" data-pp-nick>${profile.nick}</div>
          <div class="pp-title" data-pp-title>${profile.title}</div>

          <div class="pp-stats">
            <div class="pp-stat"><b>${ITEMS.length}</b><span>предметов</span></div>
            <div class="pp-stat"><b class="mono">∞</b><span>морблоксов</span></div>
            <div class="pp-stat"><b>${friends.length}</b><span>друзей</span></div>
          </div>

          <div class="row gap-8" style="margin-top:16px">
            <button class="btn btn--ghost btn--sm" data-nav="avatar">Настроить аватар</button>
            <button class="btn btn--accent btn--sm" data-nav="wardrobe">Гардероб</button>
          </div>
        </div>
      </aside>
    </div>

    ${
      continueGames.length
        ? `<section class="section">
      <div class="section-head">
        <h2>Продолжить</h2>
        <span class="sub">вы недавно играли</span>
      </div>
      <div class="card-row">${continueGames.map(gameCard).join("")}</div>
    </section>`
        : ""
    }

    <section class="section">
      <div class="section-head">
        <h2>Игры Morblox</h2>
        <span class="sub">${GAMES.length ? `${GAMES.length} игр в каталоге` : "каталог готов к запуску"}</span>
        <button class="btn btn--quiet btn--sm" style="margin-left:auto" data-nav="discover">
          Каталог →
        </button>
      </div>
      ${
        GAMES.length
          ? `<div class="game-grid">${GAMES.slice(0, 6).map(gameCard).join("")}</div>`
          : `<div class="catalog-empty">
              <div class="catalog-empty-art">${icon("cube", { width: 30 })}</div>
              <div class="catalog-empty-text">
                <b>Скоро здесь будут наши игры</b>
                <span>Платформа, каталог и гардероб уже готовы — игры зальём отдельным шагом.</span>
              </div>
            </div>`
      }
    </section>

    ${friendsBlock(friends)}`;
  },

  mount(root) {
    viewer.mount(root.querySelector('[data-stage="home"]'));

    // лёгкий параллакс «блоков» в герое
    const hero = root.querySelector(".hero");
    if (hero && window.matchMedia("(hover: hover)").matches) {
      hero.addEventListener("pointermove", (e) => {
        const r = hero.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        hero.style.setProperty("--px", px.toFixed(3));
        hero.style.setProperty("--py", py.toFixed(3));
      });
      hero.addEventListener("pointerleave", () => {
        hero.style.setProperty("--px", 0);
        hero.style.setProperty("--py", 0);
      });
    }
  },

  refresh(root, state) {
    root.querySelectorAll("[data-pp-nick]").forEach((el) => (el.textContent = state.profile.nick));
    root.querySelectorAll("[data-pp-title]").forEach((el) => (el.textContent = state.profile.title));

    // друзья обновляем только если реально что-то изменилось —
    // иначе на каждом опросе дёргались карточки и 3D-сцена
    const block = root.querySelector("[data-home-friends]");
    if (!block) return;
    const friends = friendList();
    if (block.dataset.sig === friendsSig(friends)) return;
    block.outerHTML = friendsBlock(friends).trim();
  },
};
