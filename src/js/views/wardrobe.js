/* ============================================================
   Morblox — гардероб 2.0
   450 предметов, рейл слотов, сортировка, редкости, случайный
   образ и модалка примерки с живой 3D-моделью.
   ============================================================ */

import { SLOTS, SLOT_IDS } from "../config.js";
import { ITEMS, ITEM_BY_ID, ITEMS_BY_SLOT, RARITY_LABEL, SLOT_COUNT, formatPrice } from "../catalog.js";
import { icon, itemGlyph } from "../icons.js";
import { getState, isFavorite, toggleEquip, toggleFavorite, update } from "../state.js";
import { toast } from "../ui/toast.js";
import { openModal } from "../ui/modal.js";
import { sfx } from "../ui/sfx.js";
import { viewer } from "../three/viewer.js";

const PAGE_SIZE = 56;

const viewState = {
  slot: "all",
  query: "",
  sort: "price-asc",
  rarity: "all",
  onlyEquipped: false,
  page: PAGE_SIZE,
};

const RARITY_RANK = { legend: 3, epic: 2, rare: 1, common: 0 };

const SORTS = [
  { id: "price-asc", label: "Цена ↑" },
  { id: "price-desc", label: "Цена ↓" },
  { id: "rarity", label: "Сначала редкие" },
  { id: "name", label: "По названию" },
];

const RARITIES = [
  { id: "all", label: "Все" },
  { id: "common", label: "Обычные" },
  { id: "rare", label: "Редкие" },
  { id: "epic", label: "Эпические" },
  { id: "legend", label: "Легендарные" },
];

const equippedMap = () => {
  const s = getState().equipped;
  return SLOT_IDS.reduce((acc, slot) => {
    acc[slot] = s[slot] ? ITEM_BY_ID.get(s[slot]) || null : null;
    return acc;
  }, {});
};

/* ---------------- карточка предмета ---------------- */
const RARITY_SHORT = { rare: "редкое", epic: "эпик", legend: "легенда" };
const RARITY_VAR = {
  common: "var(--r-common)",
  rare: "var(--r-rare)",
  epic: "var(--r-epic)",
  legend: "var(--r-legend)",
};

function itemCard(item, i) {
  const on = getState().equipped[item.slot] === item.id;
  const pip = RARITY_SHORT[item.rarity];

  return /* html */ `
    <button class="item-card ${on ? "is-equipped" : ""}" data-item="${item.id}"
      data-r="${item.rarity}" style="--d:${i % 18};--c:${item.color}"
      title="${item.name} · ${RARITY_LABEL[item.rarity]} · ${formatPrice(item.price)} M$">
      <span class="item-thumb" data-f="${item.finish}">
        <span class="thumb-glow"></span>
        <span class="thumb-shadow"></span>
        <span class="thumb-glyph">${itemGlyph(item.shape, { depth: true, color: item.color })}</span>
        <span class="finish-fx"></span>
        ${pip ? `<span class="item-pip" style="--pip:${RARITY_VAR[item.rarity]}"><i></i>${pip}</span>` : ""}
        <span class="item-fav ${isFavorite(item.id) ? "is-on" : ""}" data-fav="${item.id}"
          role="button" tabindex="-1" aria-label="В избранное"
          title="${isFavorite(item.id) ? "Убрать из избранного" : "В избранное"}">${icon("heart", { width: 14 })}</span>
        <span class="item-check">${icon("check", { width: 12 })}</span>
      </span>
      <span class="item-body">
        <span class="item-name">${item.name}</span>
        <span class="item-foot">
          <span class="item-price">${on ? "надето" : `${icon("coin", { width: 12 })}${formatPrice(item.price)}`}</span>
          <span class="item-cta">${on ? "снять" : "надеть"}</span>
        </span>
      </span>
    </button>`;
}

/* ---------------- фильтрация ---------------- */
function filteredItems() {
  const q = viewState.query.trim().toLowerCase();
  const equipped = getState().equipped;

  const list = ITEMS.filter((item) => {
    if (viewState.slot === "fav" && !isFavorite(item.id)) return false;
    if (viewState.slot !== "all" && viewState.slot !== "fav" && item.slot !== viewState.slot) return false;
    if (viewState.rarity !== "all" && item.rarity !== viewState.rarity) return false;
    if (viewState.onlyEquipped && equipped[item.slot] !== item.id) return false;
    if (!q) return true;
    return item.name.toLowerCase().includes(q) || item.shape.includes(q) || RARITY_LABEL[item.rarity].includes(q);
  });

  const sorted = [...list];
  switch (viewState.sort) {
    case "price-desc":
      sorted.sort((a, b) => b.price - a.price);
      break;
    case "rarity":
      sorted.sort((a, b) => RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] || b.price - a.price);
      break;
    case "name":
      sorted.sort((a, b) => a.name.localeCompare(b.name, "ru"));
      break;
    default:
      sorted.sort((a, b) => a.price - b.price);
  }
  return sorted;
}

function gridHtml(list) {
  if (!list.length) {
    if (viewState.slot === "fav") {
      return `<div class="empty">${icon("heart", { width: 30 })}<span>В избранном пока пусто. Нажми на сердечко у вещи — она появится здесь.</span></div>`;
    }
    return `<div class="empty">${icon("search", { width: 30 })}<span>Ничего не нашлось. Сбрось фильтры или поищи по-другому.</span></div>`;
  }
  return list.slice(0, viewState.page).map(itemCard).join("");
}

function railHtml() {
  const equipped = getState().equipped;
  const favs = getState().favorites.length;
  const items = [
    { id: "all", label: "Всё", glyph: "cube", count: ITEMS.length, filled: false },
    { id: "fav", label: "Избранное", glyph: "heart", count: favs, filled: false },
    ...SLOTS.map((slot) => ({
      id: slot.id,
      label: slot.short,
      glyph: slot.glyph,
      count: SLOT_COUNT[slot.id],
      filled: !!equipped[slot.id],
    })),
  ];

  return items
    .map(
      (it) => `
      <button class="rail-item ${viewState.slot === it.id ? "is-active" : ""}" data-slot="${it.id}" title="${it.label}">
        ${it.id === "fav" ? icon("heart", { width: 20 }) : itemGlyph(it.glyph)}
        <span>${it.label}</span>
        <span class="rail-count">${it.count}</span>
        ${it.filled ? `<span class="rail-dot"></span>` : ""}
      </button>`
    )
    .join("");
}

function miniSlotsHtml() {
  const equipped = getState().equipped;
  return SLOTS.map((slot) => {
    const item = equipped[slot.id] ? ITEM_BY_ID.get(equipped[slot.id]) : null;
    return `<button class="mini-slot ${item ? "is-filled" : ""}" data-mini-slot="${slot.id}"
      title="${item ? item.name : slot.label}" style="${item ? `color:${item.color}` : ""}">
      ${itemGlyph(slot.glyph)}
      <span>${slot.short}</span>
    </button>`;
  }).join("");
}

function equipLinesHtml() {
  const equipped = getState().equipped;
  return SLOTS.map((slot) => {
    const item = equipped[slot.id] ? ITEM_BY_ID.get(equipped[slot.id]) : null;
    return /* html */ `
      <div class="equip-line" data-equip-slot="${slot.id}" style="cursor:pointer">
        <span class="el-slot">${slot.short}</span>
        <span class="el-name ${item ? "" : "is-empty"}">${item ? item.name : "пусто"}</span>
        <span class="el-dot" style="${item ? `background:${item.color};border-color:${item.accent}` : ""}"></span>
      </div>`;
  }).join("");
}

/* ---------------- модалка примерки ---------------- */
function openItemModal(item) {
  const state = getState();
  const real = equippedMap();
  const preview = { ...real, [item.slot]: item };
  const slot = SLOTS.find((s) => s.id === item.slot);

  const rarityColor = {
    common: "var(--r-common)",
    rare: "var(--r-rare)",
    epic: "var(--r-epic)",
    legend: "var(--r-legend)",
  }[item.rarity];

  openModal({
    title: item.name,
    subtitle: `${slot?.label || ""} · ${item.finish === "metal" ? "металл" : item.finish === "fabric" ? "ткань" : item.finish === "glass" ? "стекло" : item.finish === "neon" ? "неон" : "пластик"}`,
    width: 540,
    body: /* html */ `
      <div class="stage-3d preview-stage" data-preview-stage>
        <span class="stage-label">примерка</span>
        <span class="stage-hint">потяни, чтобы повернуть</span>
      </div>
      <div class="item-meta">
        <div class="meta-row"><span>Редкость</span>
          <b class="rarity-tag"><i style="background:${rarityColor};box-shadow:0 0 8px ${rarityColor}"></i>${RARITY_LABEL[item.rarity]}</b>
        </div>
        <div class="meta-row"><span>Цена</span><b style="color:var(--gold)">${formatPrice(item.price)} M$</b>
        </div>
      </div>
      <div class="field-hint">Морблоксов у тебя бесконечное количество — примеряй сколько хочешь.</div>`,
    footer: `
      <button class="btn btn--quiet" data-random-outfit>${icon("sparkle", { width: 15 })} Случайный образ</button>
      <button class="btn btn--accent" data-equip-toggle>${icon("check", { width: 15 })} <span>Надеть</span></button>`,
    onMount: (wrap, close) => {
      const stage = wrap.querySelector("[data-preview-stage]");
      const btn = wrap.querySelector("[data-equip-toggle]");

      const syncBtn = () => {
        const on = getState().equipped[item.slot] === item.id;
        btn.querySelector("span").textContent = on ? "Снять" : "Надеть";
        btn.classList.toggle("btn--ghost", on);
        btn.classList.toggle("btn--accent", !on);
      };

      viewer.setEquipped(getState().equipped[item.slot] === item.id ? real : preview);
      requestAnimationFrame(() => viewer.mount(stage));
      syncBtn();

      btn.addEventListener("click", () => {
        const wasOn = getState().equipped[item.slot] === item.id;
        toggleEquip(item);
        if (wasOn) sfx.unequip();
        else sfx.equip();
        syncBtn();
        toast(wasOn ? `Снято: ${item.name}` : `Надето: ${item.name}`, {
          type: wasOn ? "info" : "success",
          iconName: wasOn ? "info" : "check",
        });
      });

      wrap.querySelector("[data-random-outfit]").addEventListener("click", () => {
        randomOutfit();
        close();
      });
    },
    onClose: () => {
      const stage = document.querySelector('[data-stage="wardrobe"]');
      viewer.setEquipped(equippedMap());
      if (stage) viewer.mount(stage);
    },
  });
}

/* ---------------- случайный образ ---------------- */
export function randomOutfit() {
  const next = {};
  SLOT_IDS.forEach((slot) => {
    const pool = ITEMS_BY_SLOT[slot];
    next[slot] = pool[Math.floor(Math.random() * pool.length)].id;
  });
  update((s) => Object.assign(s.equipped, next), { type: "equipped" });
  sfx.ok();
  toast("Случайный образ готов", { type: "success", iconName: "sparkle" });
}

/* ---------------- экран ---------------- */
export default {
  id: "wardrobe",

  render() {
    const list = filteredItems();
    const equippedCount = SLOT_IDS.filter((s) => getState().equipped[s]).length;

    return /* html */ `
    <div class="wardrobe-head">
      <div>
        <h1>Гардероб <span class="count-pill">${ITEMS.length}</span></h1>
        <div class="sub">Всё бесплатно — морблоксы бесконечные. Надето ${equippedCount} из ${SLOT_IDS.length}.</div>
      </div>
      <div class="wardrobe-actions">
        <button class="btn btn--ghost btn--sm" data-random-outfit>${icon("sparkle", { width: 15 })} Случайный образ</button>
        <button class="btn btn--quiet btn--sm" data-unequip-all>${icon("trash", { width: 15 })} Снять всё</button>
      </div>
    </div>

    <div class="wardrobe-body">
      <aside class="slot-rail" data-slot-rail>${railHtml()}</aside>

      <section class="wardrobe-main">
        <div class="wardrobe-toolbar">
          <div class="toolbar-row">
            <label class="item-search">
              ${icon("search", { width: 14 })}
              <input type="search" data-item-search placeholder="Поиск: худи, корона, неон…"
                value="${viewState.query.replace(/"/g, "&quot;")}" autocomplete="off" />
            </label>

            <div class="sort-select">
              <select data-sort>
                ${SORTS.map((s) => `<option value="${s.id}" ${viewState.sort === s.id ? "selected" : ""}>${s.label}</option>`).join("")}
              </select>
              ${icon("chevron", { width: 13 })}
            </div>

            <button class="chip ${viewState.onlyEquipped ? "is-active" : ""}" data-only-equipped>
              ${icon("check", { width: 13 })} Только надетое
            </button>

            <div class="result-line" style="margin-left:auto">
              <b data-result-count>${list.length}</b> предметов
            </div>
          </div>

          <div class="toolbar-row chip-scroll" data-rarity-filters>
            ${RARITIES.map(
              (r) => `<button class="chip ${viewState.rarity === r.id ? "is-active" : ""}" data-rarity="${r.id}">${r.label}</button>`
            ).join("")}
          </div>
        </div>

        <div class="item-grid" data-item-grid>${gridHtml(list)}</div>

        <div class="grid-more" data-grid-more ${list.length <= viewState.page ? "hidden" : ""}>
          <button class="btn btn--ghost btn--sm" data-load-more>Показать ещё</button>
          <span class="grid-progress" data-grid-progress>${Math.min(viewState.page, list.length)} из ${list.length}</span>
        </div>
      </section>

      <aside class="mannequin">
        <div class="stage-3d" data-stage="wardrobe">
          <span class="stage-label">твой аватар</span>
          <span class="stage-hint">потяни</span>
        </div>
        <div class="mannequin-body">
          <div class="mannequin-head">
            <span>надето</span>
            <span data-equipped-count>${equippedCount} / ${SLOT_IDS.length}</span>
          </div>
          <div class="mini-slots" data-mini-slots>${miniSlotsHtml()}</div>
          <div data-equip-lines>${equipLinesHtml()}</div>
          <div class="row gap-8" style="margin-top:14px">
            <span class="badge badge--gold">${icon("coin", { width: 12 })} ∞ M$</span>
            <button class="btn btn--ghost btn--sm" style="margin-left:auto" data-open-avatar>
              ${icon("user", { width: 14 })} Аватар
            </button>
          </div>
        </div>
      </aside>
    </div>`;
  },

  mount(root) {
    const stage = root.querySelector('[data-stage="wardrobe"]');
    viewer.mount(stage);

    const grid = root.querySelector("[data-item-grid]");
    const resultCount = root.querySelector("[data-result-count]");
    const lines = root.querySelector("[data-equip-lines]");
    const miniSlots = root.querySelector("[data-mini-slots]");
    const countEl = root.querySelector("[data-equipped-count]");
    const rail = root.querySelector("[data-slot-rail]");
    const moreWrap = root.querySelector("[data-grid-more]");
    const moreBtn = root.querySelector("[data-load-more]");
    const progressEl = root.querySelector("[data-grid-progress]");

    const refreshMeta = () => {
      const state = getState();
      const count = SLOT_IDS.filter((s) => state.equipped[s]).length;
      if (countEl) countEl.textContent = `${count} / ${SLOT_IDS.length}`;
      if (lines) lines.innerHTML = equipLinesHtml();
      if (miniSlots) miniSlots.innerHTML = miniSlotsHtml();
      if (rail) rail.innerHTML = railHtml();
      root.querySelectorAll("[data-slot]").forEach(() => {});
    };

    const updateMore = (list) => {
      const shown = Math.min(viewState.page, list.length);
      if (resultCount) resultCount.textContent = list.length;
      if (progressEl) progressEl.textContent = `${shown} из ${list.length}`;
      if (moreWrap) moreWrap.hidden = shown >= list.length;
      if (moreBtn) moreBtn.textContent = `Показать ещё ${Math.min(PAGE_SIZE, list.length - shown)}`;
    };

    const rerenderGrid = (keepScroll = false) => {
      viewState.page = PAGE_SIZE;
      const list = filteredItems();
      grid.innerHTML = gridHtml(list);
      updateMore(list);
      if (!keepScroll) root.closest(".viewport")?.scrollTo({ top: 0, behavior: "smooth" });
    };

    // догрузка порциями — не держим 450 карточек в DOM
    const loadMore = () => {
      const list = filteredItems();
      const next = Math.min(viewState.page + PAGE_SIZE, list.length);
      if (next <= viewState.page) return;
      const chunk = list.slice(viewState.page, next);
      grid.insertAdjacentHTML("beforeend", chunk.map((item, i) => itemCard(item, viewState.page + i)).join(""));
      viewState.page = next;
      updateMore(list);
    };

    moreBtn?.addEventListener("click", () => {
      sfx.softClick();
      loadMore();
    });

    // бесконечная лента: подгружаем, когда кнопка подходит к экрану
    if ("IntersectionObserver" in window) {
      const sentinel = document.createElement("div");
      sentinel.style.cssText = "height:1px;width:100%";
      moreWrap?.after(sentinel);
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting) && moreWrap && !moreWrap.hidden) loadMore();
        },
        { root: document.getElementById("viewport"), rootMargin: "700px 0px" }
      );
      io.observe(sentinel);
    }

    const setSlot = (slot) => {
      viewState.slot = slot;
      rail.querySelectorAll("[data-slot]").forEach((b) =>
        b.classList.toggle("is-active", b.dataset.slot === slot)
      );
      rerenderGrid();
    };

    /* рейл слотов */
    rail.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-slot]");
      if (!btn) return;
      sfx.select();
      setSlot(btn.dataset.slot);
    });

    /* фильтры редкости */
    root.querySelector("[data-rarity-filters]").addEventListener("click", (e) => {
      const chip = e.target.closest("[data-rarity]");
      if (!chip) return;
      viewState.rarity = chip.dataset.rarity;
      root.querySelectorAll("[data-rarity]").forEach((c) => c.classList.toggle("is-active", c === chip));
      rerenderGrid();
    });

    /* поиск */
    let searchTimer;
    root.querySelector("[data-item-search]").addEventListener("input", (e) => {
      const value = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        viewState.query = value;
        rerenderGrid(true);
      }, 120);
    });

    /* сортировка */
    root.querySelector("[data-sort]").addEventListener("change", (e) => {
      viewState.sort = e.target.value;
      rerenderGrid(true);
    });

    /* только надетое */
    root.querySelector("[data-only-equipped]").addEventListener("click", (e) => {
      viewState.onlyEquipped = !viewState.onlyEquipped;
      e.currentTarget.classList.toggle("is-active", viewState.onlyEquipped);
      rerenderGrid(true);
    });

    /* наведение — живая примерка на манекене */
    const canHover = window.matchMedia("(hover: hover)").matches;
    let hoverTimer = null;
    let previewing = false;

    const restoreAvatar = () => {
      clearTimeout(hoverTimer);
      if (!previewing) return;
      previewing = false;
      viewer.setEquipped(equippedMap());
    };

    grid.addEventListener("pointerover", (e) => {
      if (!canHover) return;
      const card = e.target.closest("[data-item]");
      if (!card) return;
      const item = ITEM_BY_ID.get(card.dataset.item);
      if (!item) return;

      clearTimeout(hoverTimer);
      if (getState().equipped[item.slot] === item.id) {
        restoreAvatar();
        return;
      }

      const source = card;
      hoverTimer = setTimeout(() => {
        if (!source.isConnected) return;
        viewer.setEquipped({ ...equippedMap(), [item.slot]: item });
        previewing = true;
      }, 120);
    });

    grid.addEventListener("pointerout", (e) => {
      const card = e.target.closest("[data-item]");
      if (!card) return;
      if (e.relatedTarget && card.contains(e.relatedTarget)) return;
      restoreAvatar();
    });

    /* избранное: сердечко на карточке */
    grid.addEventListener("click", (e) => {
      const fav = e.target.closest("[data-fav]");
      if (fav) {
        e.preventDefault();
        e.stopPropagation();
        const id = fav.dataset.fav;
        const on = toggleFavorite(id);
        fav.classList.toggle("is-on", on);
        fav.setAttribute("title", on ? "Убрать из избранного" : "В избранное");
        sfx.softClick();
        if (viewState.slot === "fav") rerenderGrid(true);
        else if (rail) rail.innerHTML = railHtml();
        return;
      }
      const card = e.target.closest("[data-item]");
      if (!card) return;
      const item = ITEM_BY_ID.get(card.dataset.item);
      if (!item) return;
      sfx.click();
      previewing = false;
      openItemModal(item);
    });

    /* случайный образ и «снять всё» */
    root.querySelectorAll("[data-random-outfit]").forEach((btn) =>
      btn.addEventListener("click", () => randomOutfit())
    );

    root.querySelector("[data-unequip-all]").addEventListener("click", () => {
      update((s) => SLOT_IDS.forEach((slot) => (s.equipped[slot] = null)), { type: "equipped" });
      sfx.unequip();
      toast("Аватар раздет — как в первый день", { type: "info", iconName: "info" });
    });

    /* быстрые переходы по слотам */
    [miniSlots, lines].forEach((host) =>
      host.addEventListener("click", (e) => {
        const el = e.target.closest("[data-mini-slot], [data-equip-slot]");
        if (!el) return;
        const slot = el.dataset.miniSlot || el.dataset.equipSlot;
        viewState.query = "";
        viewState.rarity = "all";
        viewState.onlyEquipped = false;
        const search = root.querySelector("[data-item-search]");
        if (search) search.value = "";
        root.querySelectorAll("[data-rarity]").forEach((c) => c.classList.toggle("is-active", c.dataset.rarity === "all"));
        setSlot(slot);
        sfx.select();
      })
    );

    root.querySelector("[data-open-avatar]").addEventListener("click", () => {
      document.dispatchEvent(new CustomEvent("morblox:navigate", { detail: { view: "avatar" } }));
    });

    this._sync = { grid, resultCount, lines, miniSlots, countEl, rail };

    /** синхронизация сердечек без перерисовки сетки */
    this._syncFav = () => {
      grid.querySelectorAll("[data-fav]").forEach((el) => {
        el.classList.toggle("is-on", isFavorite(el.dataset.fav));
      });
    };
  },

  refresh(root, state, detail) {
    if (!this._sync) return;
    const { grid, lines, miniSlots, countEl, rail, resultCount } = this._sync;

    if (lines) lines.innerHTML = equipLinesHtml();
    if (miniSlots) miniSlots.innerHTML = miniSlotsHtml();
    if (rail) rail.innerHTML = railHtml();
    if (countEl) countEl.textContent = `${SLOT_IDS.filter((s) => state.equipped[s]).length} / ${SLOT_IDS.length}`;

    /* состояние карточек без перерисовки */
    if (grid) {
      grid.querySelectorAll("[data-item]").forEach((card) => {
        const item = ITEM_BY_ID.get(card.dataset.item);
        if (!item) return;
        const on = state.equipped[item.slot] === item.id;
        card.classList.toggle("is-equipped", on);
        const priceEl = card.querySelector(".item-price");
        if (priceEl) {
          priceEl.innerHTML = on ? "надето" : `${icon("coin", { width: 12 })}${formatPrice(item.price)}`;
        }
        const cta = card.querySelector(".item-cta");
        if (cta) cta.textContent = on ? "снять" : "надеть";
      });
      this._syncFav?.();

      if (viewState.onlyEquipped) {
        viewState.page = PAGE_SIZE;
        const list = filteredItems();
        grid.innerHTML = gridHtml(list);
        if (resultCount) resultCount.textContent = list.length;
      }
    }
  },
};

export { viewState as wardrobeState };
