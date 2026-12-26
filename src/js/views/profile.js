/* ============================================================
   Morblox — экран «Профиль»: ник, титул, био
   ============================================================ */

import { SLOT_IDS, TITLES } from "../config.js";
import { friendCount } from "../net.js";
import { isServerMode } from "../state.js";
import { ITEMS } from "../catalog.js";
import { icon } from "../icons.js";
import { setProfile } from "../state.js";
import { sfx } from "../ui/sfx.js";
import { toast } from "../ui/toast.js";

const NICK_RE = /^[A-Za-zА-Яа-яЁё0-9_.-]{2,18}$/;

export default {
  id: "profile",

  render(state) {
    const { profile, equipped, stats, account } = state;
    const equippedCount = SLOT_IDS.filter((s) => equipped[s]).length;
    const linked = isServerMode();
    const accountId = account?.id ? String(account.id).slice(0, 6).toUpperCase() : "—";

    return /* html */ `
    <div class="profile-layout">
      <div>
        <div class="panel">
          <div class="profile-hero">
            <span class="avatar-circle avatar-circle--xl" data-initial>${profile.nick.charAt(0).toUpperCase()}</span>
            <div class="ph-meta">
              <h1 data-live-nick>${profile.nick}</h1>
              <span class="ph-title" data-live-title>${icon("sparkle", { width: 12 })} ${profile.title}</span>
            </div>
            <button class="btn btn--ghost btn--sm" data-nav="avatar">Аватар</button>
          </div>

          <div class="form-grid">
            <label class="field">
              <span class="field-label">Ник</span>
              <input class="input" id="nickInput" maxlength="18" value="${profile.nick}"
                autocomplete="off" spellcheck="false" ${linked ? "readonly" : ""} />
              <span class="field-hint">${
                linked ? "Ник закреплён за аккаунтом на сервере — его видно в заявках в друзья" : "2–18 символов: буквы, цифры, «_», «.», «-»"
              }</span>
            </label>

            <div class="field">
              <span class="field-label">Титул</span>
              <div class="title-chips" data-title-chips>
                ${TITLES.map(
                  (t) => `<button class="chip ${t === profile.title ? "is-active" : ""}" data-title="${t}">${t}</button>`
                ).join("")}
              </div>
              <span class="field-hint">Показывается рядом с ником в списке друзей</span>
            </div>

            <label class="field">
              <span class="field-label">О себе</span>
              <textarea class="input" id="bioInput" maxlength="180"
                placeholder="Пара слов о себе…">${profile.bio}</textarea>
              <span class="field-hint">До 180 символов</span>
            </label>
          </div>

          <div class="form-actions">
            <button class="btn btn--primary" data-save-profile>${icon("check", { width: 15 })} Сохранить</button>
            <button class="btn btn--quiet" data-reset-form>Сбросить изменения</button>
            <span class="muted" style="margin-left:auto;font-size:11.5px">${
              linked ? "титул и «о себе» сохраняются на сервере" : "сохраняется локально"
            }</span>
          </div>
        </div>
      </div>

      <aside>
        <div class="panel">
          <div class="side-card-title"><span>статистика</span></div>
          <div class="stat-grid">
            <div class="stat-box"><b>${ITEMS.length}</b><span>предметов</span></div>
            <div class="stat-box"><b class="mono">∞</b><span>морблоксов</span></div>
            <div class="stat-box"><b>${friendCount()}</b><span>друзей</span></div>
            <div class="stat-box"><b>${equippedCount}/${SLOT_IDS.length}</b><span>надето</span></div>
          </div>
        </div>

        <div class="panel">
          <div class="side-card-title"><span>аккаунт</span></div>
          <div class="equip-line"><span class="el-slot">ID</span><span class="el-name mono">MBX-${accountId}</span></div>
          <div class="equip-line"><span class="el-slot">Аккаунт</span><span class="el-name">${
            linked ? "сервер Morblox" : "локальный"
          }</span></div>
          <div class="equip-line"><span class="el-slot">Баланс</span><span class="el-name">∞ морблоксов</span></div>
          <div class="equip-line"><span class="el-slot">Примерок</span><span class="el-name">${stats.itemsTried || 0}</span></div>
        </div>
      </aside>
    </div>`;
  },

  mount(root, state) {
    const nickInput = root.querySelector("#nickInput");
    const bioInput = root.querySelector("#bioInput");
    const chips = root.querySelector("[data-title-chips]");
    const liveNick = root.querySelector("[data-live-nick]");
    const liveTitle = root.querySelector("[data-live-title]");
    const initial = root.querySelector("[data-initial]");

    let selectedTitle = state.profile.title;

    chips.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-title]");
      if (!chip) return;
      selectedTitle = chip.dataset.title;
      chips.querySelectorAll("[data-title]").forEach((c) => c.classList.toggle("is-active", c === chip));
      liveTitle.innerHTML = `${icon("sparkle", { width: 12 })} ${selectedTitle}`;
    });

    nickInput.addEventListener("input", () => {
      const value = nickInput.value.trim();
      liveNick.textContent = value || "—";
      initial.textContent = (value.charAt(0) || "M").toUpperCase();
    });

    const save = () => {
      const nick = nickInput.value.trim();
      if (!nickInput.readOnly && !NICK_RE.test(nick)) {
        sfx.error();
        toast("Ник: 2–18 символов, буквы, цифры, «_ . -»", { type: "error", iconName: "info" });
        nickInput.focus();
        nickInput.animate?.(
          [{ transform: "translateX(0)" }, { transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "translateX(0)" }],
          { duration: 220 }
        );
        return;
      }
      setProfile({ nick, title: selectedTitle, bio: bioInput.value.trim().slice(0, 180) });
      sfx.ok();
      toast("Профиль обновлён", { type: "success", iconName: "check" });
    };

    root.querySelector("[data-save-profile]").addEventListener("click", save);
    root.querySelector("[data-reset-form]").addEventListener("click", () => {
      nickInput.value = state.profile.nick;
      bioInput.value = state.profile.bio;
      selectedTitle = state.profile.title;
      chips.querySelectorAll("[data-title]").forEach((c) =>
        c.classList.toggle("is-active", c.dataset.title === selectedTitle)
      );
      liveNick.textContent = state.profile.nick;
      liveTitle.innerHTML = `${icon("sparkle", { width: 12 })} ${selectedTitle}`;
      initial.textContent = state.profile.nick.charAt(0).toUpperCase();
      toast("Изменения отменены", { iconName: "info" });
    });

    [nickInput, bioInput].forEach((el) =>
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          save();
        }
      })
    );
  },

  refresh(root, state) {
    root.querySelectorAll("[data-live-nick]").forEach((el) => (el.textContent = state.profile.nick));
    root.querySelector("[data-initial]").textContent = state.profile.nick.charAt(0).toUpperCase();
  },
};
