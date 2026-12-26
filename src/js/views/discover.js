/* ============================================================
   Morblox — «Обзор»: каталог наших игр
   ============================================================ */

import { GAMES } from "../config.js";
import { gameCard } from "../ui/cards.js";
import { icon } from "../icons.js";

const state = { tag: "Все", query: "" };

const TAGS = ["Все", ...new Set(GAMES.flatMap((g) => g.tags))];

function list() {
  const q = state.query.trim().toLowerCase();
  return GAMES.filter((g) => {
    if (state.tag !== "Все" && !g.tags.includes(state.tag)) return false;
    if (!q) return true;
    return g.name.toLowerCase().includes(q) || g.desc.toLowerCase().includes(q);
  });
}

export default {
  id: "discover",

  render() {
    const games = list();

    return /* html */ `
    <div class="section-head" style="margin-bottom:16px">
      <h2 style="font-size:24px">Обзор игр</h2>
      <span class="sub">${GAMES.length ? `${GAMES.length} игр в каталоге` : "скоро добавим наши игры"}</span>
    </div>

    ${
      !GAMES.length
        ? `<div class="catalog-empty catalog-empty--big">
            <div class="catalog-empty-art">${icon("cube", { width: 38 })}</div>
            <div class="catalog-empty-text">
              <b>Каталог пока пустой</b>
              <span>Мы убрали демо-игры: здесь появятся только наши. Платформа, гардероб
              и профиль уже работают — заходи и настраивай аватар.</span>
            </div>
            <div class="catalog-empty-actions">
              <button class="btn btn--accent" data-nav="wardrobe">${icon("hanger", { width: 15 })} Открыть гардероб</button>
              <button class="btn btn--ghost" data-suggest>${icon("plus", { width: 15 })} Предложить игру</button>
            </div>
          </div>`
        : ""
    }

    ${
      GAMES.length
        ? `    <div class="discover-filters">
      ${TAGS.map(
        (tag) => `<button class="chip ${state.tag === tag ? "is-active" : ""}" data-tag="${tag}">${tag}</button>`
      ).join("")}
      <label class="item-search" style="margin-left:auto">
        ${icon("search", { width: 14 })}
        <input type="search" data-game-search placeholder="Поиск игры…" value="${state.query}" autocomplete="off" />
      </label>
    </div>

    <div class="game-grid" data-games>
      ${
        games.length
          ? games.map(gameCard).join("")
          : `<div class="empty">${icon("search", { width: 30 })}<span>Игр не нашлось — попробуй другой фильтр.</span></div>`
      }
    </div>

`
        : ""
    }

    ${
      GAMES.length
        ? `<div class="section" style="margin-top:34px">
      <div class="panel" style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
        <div style="flex:1;min-width:220px">
          <h3>Твоя игра может быть здесь</h3>
          <div class="field-hint" style="margin-top:6px">
            Morblox — платформа для наших игр: загружай свою, и она появится в каталоге у всех.
          </div>
        </div>
        <button class="btn btn--accent" data-suggest>${icon("plus", { width: 15 })} Предложить игру</button>
      </div>
    </div>`
        : ""
    }`;
  },

  mount(root, state_) {
    const grid = root.querySelector("[data-games]");

    const rerender = () => {
      const games = list();
      grid.innerHTML = games.length
        ? games.map(gameCard).join("")
        : `<div class="empty">${icon("search", { width: 30 })}<span>Игр не нашлось — попробуй другой фильтр.</span></div>`;
    };

    root.querySelector(".discover-filters")?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-tag]");
      if (!chip) return;
      state.tag = chip.dataset.tag;
      root.querySelectorAll("[data-tag]").forEach((c) => c.classList.toggle("is-active", c === chip));
      rerender();
    });

    let timer;
    root.querySelector("[data-game-search]")?.addEventListener("input", (e) => {
      const value = e.target.value;
      clearTimeout(timer);
      timer = setTimeout(() => {
        state.query = value;
        rerender();
      }, 110);
    });

    root.querySelectorAll("[data-suggest]").forEach((b) =>
      b.addEventListener("click", () => document.dispatchEvent(new CustomEvent("morblox:suggest-game")))
    );
  },
};

export { state as discoverState };
