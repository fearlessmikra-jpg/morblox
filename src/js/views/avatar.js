/* ============================================================
   Morblox — экран «Аватар»
   ============================================================ */

import { SLOTS, SLOT_IDS } from "../config.js";
import { ITEM_BY_ID, ITEMS } from "../catalog.js";
import { icon, itemGlyph } from "../icons.js";
import { setSetting } from "../state.js";
import { viewer } from "../three/viewer.js";
import { wardrobeState } from "./wardrobe.js";
import { toast } from "../ui/toast.js";

function slotRow(slot, state) {
  const item = state.equipped[slot.id] ? ITEM_BY_ID.get(state.equipped[slot.id]) : null;
  return /* html */ `
    <button class="slot-row" data-open-slot="${slot.id}">
      <span class="slot-ico" style="${item ? `color:${item.color}` : ""}">${itemGlyph(slot.glyph)}</span>
      <span class="sr-meta">
        <span class="sr-slot">${slot.label}</span>
        <span class="sr-name ${item ? "" : "is-empty"}" data-slot-name="${slot.id}">${item ? item.name : "ничего не надето"}</span>
      </span>
      <span class="sr-arrow">${icon("chevron", { width: 16 })}</span>
    </button>`;
}

export default {
  id: "avatar",

  render(state) {
    const equippedCount = SLOT_IDS.filter((s) => state.equipped[s]).length;
    const auto = state.settings.autorotate !== false;

    return /* html */ `
    <div class="avatar-layout">
      <div class="avatar-stage-card">
        <div class="stage-3d" data-stage="avatar">
          <span class="stage-label">аватар · ${equippedCount} из ${SLOT_IDS.length} слотов</span>
          <span class="stage-hint">потяни, чтобы повернуть</span>
        </div>
        <div class="avatar-bar">
          <button class="btn btn--ghost btn--sm" data-toggle-rotate>
            ${icon("rotate", { width: 15 })} Автоповорот: ${auto ? "вкл" : "выкл"}
          </button>
          <button class="btn btn--ghost btn--sm" data-reset-rotation>
            ${icon("cube", { width: 15 })} Сбросить ракурс
          </button>
          <span class="muted" style="margin-left:auto;font-size:12px">
            Всего в гардеробе: <b>${ITEMS.length}</b> предметов
          </span>
        </div>
      </div>

      <div>
        <div class="panel">
          <div class="side-card-title">
            <span>экипировка</span>
            <span>${equippedCount} / ${SLOT_IDS.length}</span>
          </div>
          <div class="slot-list">
            ${SLOTS.map((slot) => slotRow(slot, state)).join("")}
          </div>
        </div>

        <div class="panel">
          <div class="side-card-title"><span>внешний вид</span></div>
          <div class="field-hint" style="margin-bottom:14px">
            Нажми на слот, чтобы открыть гардероб с нужным фильтром. Примерка бесплатная —
            морблоксы у тебя бесконечные.
          </div>
          <div class="row gap-8">
            <button class="btn btn--accent btn--sm" data-nav="wardrobe">Открыть гардероб</button>
            <button class="btn btn--ghost btn--sm" data-nav="profile">Изменить профиль</button>
          </div>
        </div>
      </div>
    </div>`;
  },

  mount(root, state) {
    viewer.mount(root.querySelector('[data-stage="avatar"]'));

    root.querySelector("[data-toggle-rotate]").addEventListener("click", (e) => {
      const next = !(state.settings.autorotate !== false);
      setSetting("autorotate", next);
      viewer.applySettings(state.settings);
      e.currentTarget.innerHTML = `${icon("rotate", { width: 15 })} Автоповорот: ${next ? "вкл" : "выкл"}`;
      toast(next ? "Автоповорот включён" : "Автоповорот выключен", { iconName: "rotate" });
    });

    root.querySelector("[data-reset-rotation]").addEventListener("click", () => {
      viewer.targetYaw = -0.22;
      viewer.targetPitch = 0.04;
      toast("Ракурс сброшен", { iconName: "cube" });
    });

    root.querySelector(".slot-list").addEventListener("click", (e) => {
      const row = e.target.closest("[data-open-slot]");
      if (!row) return;
      wardrobeState.slot = row.dataset.openSlot;
      wardrobeState.query = "";
      document.dispatchEvent(new CustomEvent("morblox:navigate", { detail: { view: "wardrobe" } }));
    });
  },

  refresh(root, state) {
    SLOTS.forEach((slot) => {
      const nameEl = root.querySelector(`[data-slot-name="${slot.id}"]`);
      if (!nameEl) return;
      const item = state.equipped[slot.id] ? ITEM_BY_ID.get(state.equipped[slot.id]) : null;
      nameEl.textContent = item ? item.name : "ничего не надето";
      nameEl.classList.toggle("is-empty", !item);
      const ico = nameEl.closest(".slot-row")?.querySelector(".slot-ico");
      if (ico) ico.style.color = item ? item.color : "";
    });
  },
};
