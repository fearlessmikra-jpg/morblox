/* ============================================================
   Morblox — экран «Настройки»
   ============================================================ */

import { ITEMS } from "../catalog.js";
import { icon } from "../icons.js";
import { getState, isServerMode, resetAll, setSetting, update } from "../state.js";
import { openModal } from "../ui/modal.js";
import { sfx } from "../ui/sfx.js";
import { toast } from "../ui/toast.js";

const ACCENTS = [
  { id: "ink", color: "#15181c", label: "Графит" },
  { id: "blue", color: "#1b6ff0", label: "Синий" },
  { id: "violet", color: "#6b46f2", label: "Фиолетовый" },
  { id: "green", color: "#129a55", label: "Зелёный" },
  { id: "orange", color: "#e7781c", label: "Оранжевый" },
  { id: "pink", color: "#e04a8b", label: "Розовый" },
];

const choiceRow = (key, name, desc, options, current) => /* html */ `
  <div class="setting-row">
    <div class="setting-meta">
      <div class="setting-name">${name}</div>
      <div class="setting-desc">${desc}</div>
    </div>
    <div class="segmented">
      ${options
        .map(
          (o) =>
            `<button data-choice-key="${key}" data-choice-value="${o.id}" class="${
              current === o.id ? "is-active" : ""
            }">${o.label}</button>`
        )
        .join("")}
    </div>
  </div>`;

function toggleRow(key, name, desc, on) {
  return /* html */ `
    <div class="setting-row">
      <div class="setting-meta">
        <div class="setting-name">${name}</div>
        <div class="setting-desc">${desc}</div>
      </div>
      <button class="switch ${on ? "is-on" : ""}" data-setting="${key}"
        role="switch" aria-checked="${on}" aria-label="${name}"></button>
    </div>`;
}


/* ---------------- экспорт / импорт сохранения ---------------- */
function exportSave() {
  try {
    const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `morblox-save-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    sfx.ok();
    toast("Сохранение скачано", { type: "success", iconName: "download" });
  } catch (err) {
    console.warn(err);
    sfx.error();
    toast("Не удалось скачать сохранение", { type: "error", iconName: "info" });
  }
}

function importSave(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      if (!data || typeof data !== "object" || !data.profile) throw new Error("bad file");
      update((s) => {
        // на сервере профиль и образ — источник правды, их импортом не перебиваем
        if (!isServerMode() && data.profile) Object.assign(s.profile, data.profile);
        Object.assign(s.settings, data.settings || {});
        if (!isServerMode() && data.equipped) Object.assign(s.equipped, data.equipped);
        if (!isServerMode() && Array.isArray(data.favorites)) s.favorites = data.favorites;
        if (data.stats) Object.assign(s.stats, data.stats);
      }, { type: "import" });
      sfx.ok();
      toast("Сохранение загружено", { type: "success", iconName: "upload" });
      document.dispatchEvent(new CustomEvent("morblox:rerender"));
    } catch (err) {
      console.warn("[Morblox] импорт не удался:", err);
      sfx.error();
      toast("Файл не похож на сохранение Morblox", { type: "error", iconName: "info" });
    }
  };
  reader.readAsText(file);
}

export default {
  id: "settings",

  render(state) {
    const s = state.settings;
    const liteSetting = s.lite === true ? true : s.lite === false ? false : null;

    return /* html */ `
    <div class="wardrobe-head">
      <div>
        <h1>Настройки</h1>
        <div class="sub">Звук, интерфейс и графика — всё сохраняется в этом браузере.</div>
      </div>
      <div class="wardrobe-actions">
        <span class="badge badge--gold">${icon("coin", { width: 12 })} ∞ M$</span>
      </div>
    </div>

    <div class="settings-layout">
      <div class="settings-main">

      <div class="settings-group">
        <div class="settings-group-head">Оформление</div>

        ${choiceRow(
          "darkTheme",
          "Тема",
          "Светлая как в Roblox или тёмная для вечера",
          [
            { id: "light", label: "Светлая" },
            { id: "dark", label: "Тёмная" },
          ],
          s.darkTheme ? "dark" : "light"
        )}

        <div class="setting-row">
          <div class="setting-meta">
            <div class="setting-name">Акцентный цвет</div>
            <div class="setting-desc">Кнопки, активные вкладки, выделение</div>
          </div>
          <div class="swatches">
            ${ACCENTS.map(
              (a) =>
                `<button class="swatch ${s.accent === a.id ? "is-active" : ""}"
                  style="--sw:${a.color}" title="${a.label}"
                  data-choice-key="accent" data-choice-value="${a.id}"
                  aria-label="${a.label}"></button>`
            ).join("")}
          </div>
        </div>

        ${choiceRow(
          "bg",
          "Фон приложения",
          "Можно оставить чистым или добавить объём",
          [
            { id: "soft", label: "Ровный" },
            { id: "gradient", label: "Градиент" },
            { id: "grid", label: "Сетка" },
            { id: "warm", label: "Тёплый" },
          ],
          s.bg || "soft"
        )}

        ${choiceRow(
          "radius",
          "Скругление",
          "От строгих углов до «пилюль»",
          [
            { id: "sm", label: "Малый" },
            { id: "md", label: "Средний" },
            { id: "lg", label: "Крупный" },
          ],
          s.radius || "md"
        )}

        ${choiceRow(
          "depth",
          "Объём и тени",
          "Насколько сильно элементы выступают над фоном",
          [
            { id: "soft", label: "Мягко" },
            { id: "normal", label: "Обычно" },
            { id: "deep", label: "Глубоко" },
          ],
          s.depth || "normal"
        )}

        ${choiceRow(
          "panels",
          "Панели",
          "Плотные или полупрозрачное «стекло»",
          [
            { id: "solid", label: "Плотные" },
            { id: "glass", label: "Стекло" },
          ],
          s.panels || "solid"
        )}

        ${choiceRow(
          "density",
          "Плотность",
          "Сколько предметов видно в гардеробе сразу",
          [
            { id: "compact", label: "Плотно" },
            { id: "normal", label: "Обычно" },
            { id: "cozy", label: "Просторно" },
          ],
          s.density || "normal"
        )}
      </div>

      <div class="settings-group">
        <div class="settings-group-head">Звук</div>
        ${toggleRow("sfx", "Звуки интерфейса", "Клики, примерка вещей, уведомления", s.sfx)}
        ${toggleRow("music", "Музыка лаунчера", "Тихий эмбиент на фоне — цикл 40 секунд", s.music)}
        <div class="setting-row">
          <div class="setting-meta">
            <div class="setting-name">Проверить звуки</div>
            <div class="setting-desc">Клики, выбор, примерка — короткий тест</div>
          </div>
          <button class="btn btn--ghost btn--sm" data-test-sfx>${icon("wave", { width: 14 })} Прослушать</button>
        </div>
      </div>

      <div class="settings-group">
        <div class="settings-group-head">Интерфейс</div>
        ${toggleRow("reduceMotion", "Уменьшить анимации", "Меньше движения, если это мешает", s.reduceMotion)}
        <div class="setting-row">
          <div class="setting-meta">
            <div class="setting-name">Язык интерфейса</div>
            <div class="setting-desc">Локализация лаунчера</div>
          </div>
          <select class="input" style="width:170px;height:38px" data-setting-select="language">
            <option value="ru" ${s.language === "ru" ? "selected" : ""}>Русский</option>
            <option value="en" ${s.language === "en" ? "selected" : ""}>English (demo)</option>
          </select>
        </div>
      </div>

      <div class="settings-group">
        <div class="settings-group-head">Производительность</div>

        <div class="setting-row">
          <div class="setting-meta">
            <div class="setting-name">Облегчённый режим</div>
            <div class="setting-desc">
              Выключает «жидкое стекло», тени, отражения и часть эффектов.
              Если на телефоне всё равно подтормаживает — включи принудительно.
            </div>
          </div>
          <div class="segmented" data-lite>
            <button data-lite-value="auto" class="${liteSetting === null ? "is-active" : ""}">Авто</button>
            <button data-lite-value="on" class="${liteSetting === true ? "is-active" : ""}">Вкл</button>
            <button data-lite-value="off" class="${liteSetting === false ? "is-active" : ""}">Выкл</button>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-meta">
            <div class="setting-name">Текущий режим</div>
            <div class="setting-desc" data-lite-state>—</div>
          </div>
        </div>
      </div>

      <div class="settings-group">
        <div class="settings-group-head">3D и графика</div>
        ${toggleRow("shadows", "Тени в сцене", "Мягкие тени аватара на подиуме", s.shadows)}
        ${toggleRow("autorotate", "Автоповорот аватара", "Медленно крутить модель без действий", s.autorotate)}
        <div class="setting-row">
          <div class="setting-meta">
            <div class="setting-name">Качество рендера</div>
            <div class="setting-desc">Плотность пикселей. Выше — чётче, но тяжелее</div>
          </div>
          <input class="range" type="range" min="0.5" max="2" step="0.1"
            value="${s.quality}" data-range="quality" />
          <span class="setting-value" data-range-value="quality">${Number(s.quality).toFixed(1)}×</span>
        </div>
      </div>

      <div class="settings-group">
        <div class="settings-group-head">Данные</div>
        <div class="setting-row">
          <div class="setting-meta">
            <div class="setting-name">Сбросить настройки</div>
            <div class="setting-desc">Вернуть значения по умолчанию, профиль останется</div>
          </div>
          <button class="btn btn--ghost btn--sm" data-reset-settings>Сбросить</button>
        </div>
        <div class="setting-row">
          <div class="setting-meta">
            <div class="setting-name">Экспорт сохранения</div>
            <div class="setting-desc">Скачать профиль, экипировку, избранное и настройки в JSON</div>
          </div>
          <div class="row gap-8">
            <button class="btn btn--ghost btn--sm" data-export-save>${icon("download", { width: 14 })} Скачать</button>
            <button class="btn btn--ghost btn--sm" data-import-save>${icon("upload", { width: 14 })} Загрузить</button>
            <input type="file" accept="application/json,.json" data-import-file hidden />
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-meta">
            <div class="setting-name">Полный сброс</div>
            <div class="setting-desc">Профиль, экипировка и настройки — всё как в первый запуск</div>
          </div>
          <button class="btn btn--danger btn--sm" data-reset-all>${icon("trash", { width: 14 })} Удалить данные</button>
        </div>
      </div>

      <div class="settings-group">
        <div class="settings-group-head">О лаунчере</div>
        <div class="setting-row">
          <div class="setting-meta">
            <div class="setting-name">Morblox Launcher</div>
            <div class="setting-desc">Версия 1.0.0 · Three.js r160 · ${ITEMS.length} предметов в гардеробе</div>
          </div>
          <span class="badge badge--gold">beta</span>
        </div>
        <div class="setting-row">
          <div class="setting-meta">
            <div class="setting-name">Состояние сохранения</div>
            <div class="setting-desc">Данные лежат в localStorage браузера</div>
          </div>
          <button class="btn btn--quiet btn--sm" data-clear-hint>Подробнее</button>
        </div>
      </div>

      </div>

      <aside class="settings-side">
        <div class="settings-group">
          <div class="settings-group-head">Что даёт облегчённый режим</div>
          <div class="settings-side-body">
            <div class="side-line">${icon("bolt", { width: 15 })}<span>Меньше теней и анимаций — плавная прокрутка на телефоне</span></div>
            <div class="side-line">${icon("cube", { width: 15 })}<span>3D рисуется только при повороте аватара — в покое не грузит</span></div>
            <div class="side-line">${icon("hanger", { width: 15 })}<span>Гардероб: карточки рисуются только на экране</span></div>
            <div class="side-line">${icon("sparkle", { width: 15 })}<span>Проще карточки — гардероб листается без рывков</span></div>
          </div>
        </div>

        <div class="settings-group">
          <div class="settings-group-head">Если всё ещё тормозит</div>
          <div class="settings-side-body">
            <div class="field-hint">
              Включи облегчённый режим принудительно и опусти «Качество рендера» до 0.7×.
              Настройки сохраняются в этом браузере.
            </div>
            <button class="btn btn--ghost btn--sm" data-lite-hard>${icon("bolt", { width: 14 })} Включить максимум экономии</button>
          </div>
        </div>
      </aside>
    </div>`;
  },

  mount(root, state) {
    const fileInput = root.querySelector("[data-import-file]");
    fileInput?.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      if (file) importSave(file);
      fileInput.value = "";
    });

    const liteStateEl = root.querySelector("[data-lite-state]");
    const syncLiteState = (value) => {
      if (!liteStateEl) return;
      const map = {
        auto: "Автоматически — режим подстраивается под устройство",
        on: "Включён принудительно: без стекла, теней и отражений",
        off: "Выключен: полные эффекты и максимальное качество",
      };
      liteStateEl.textContent = map[value] ?? map.auto;
    };
    syncLiteState(
      state.settings.lite === true ? "on" : state.settings.lite === false ? "off" : "auto"
    );

    root.addEventListener("click", (e) => {
      if (e.target.closest("[data-test-sfx]")) {
        const seq = ["click", "select", "toggle", "equip", "success"];
        seq.forEach((name, i) => setTimeout(() => sfx[name]?.(), i * 320));
        toast("Так звучит интерфейс", { type: "info", iconName: "wave" });
        return;
      }
      if (e.target.closest("[data-export-save]")) {
        exportSave();
        return;
      }
      if (e.target.closest("[data-import-save]")) {
        root.querySelector("[data-import-file]")?.click();
        return;
      }

      const choice = e.target.closest("[data-choice-value]");
      if (choice) {
        const key = choice.dataset.choiceKey;
        const value = choice.dataset.choiceValue;
        if (key === "darkTheme") setSetting("darkTheme", value === "dark");
        else setSetting(key, value);
        root
          .querySelectorAll(`[data-choice-key="${key}"]`)
          .forEach((b) => b.classList.toggle("is-active", b === choice));
        sfx.softClick();
        return;
      }

      const sw = e.target.closest("[data-setting]");
      if (sw) {
        const key = sw.dataset.setting;
        const next = !(state.settings[key] !== false);
        setSetting(key, next);
        sw.classList.toggle("is-on", next);
        sw.setAttribute("aria-checked", String(next));
        sfx.toggle();
        toast(next ? "Включено" : "Выключено", { iconName: next ? "check" : "info" });
        return;
      }

      if (e.target.closest("[data-lite-hard]")) {
        setSetting("lite", true);
        setSetting("shadows", false);
        setSetting("quality", 0.7);
        setSetting("blur", false);
        root.querySelectorAll("[data-lite-value]").forEach((b) =>
          b.classList.toggle("is-active", b.dataset.liteValue === "on")
        );
        root.querySelectorAll("[data-setting]").forEach((sw) => {
          if (sw.dataset.setting === "shadows" || sw.dataset.setting === "blur") {
            sw.classList.remove("is-on");
            sw.setAttribute("aria-checked", "false");
          }
        });
        const range = root.querySelector("[data-range='quality']");
        if (range) range.value = "0.7";
        const rangeValue = root.querySelector("[data-range-value='quality']");
        if (rangeValue) rangeValue.textContent = "0.7×";
        syncLiteState("on");
        sfx.ok();
        toast("Максимальная экономия включена", { type: "success", iconName: "bolt" });
        return;
      }

      const liteBtn = e.target.closest("[data-lite-value]");
      if (liteBtn) {
        const value = liteBtn.dataset.liteValue;
        const next = value === "auto" ? null : value === "on";
        setSetting("lite", next);
        sfx.toggle();
        root.querySelectorAll("[data-lite-value]").forEach((b) =>
          b.classList.toggle("is-active", b === liteBtn)
        );
        syncLiteState(value);
        toast(
          next === null
            ? "Режим графики: авто"
            : next
            ? "Включён облегчённый режим"
            : "Облегчённый режим выключен",
          { iconName: "bolt" }
        );
        return;
      }

      if (e.target.closest("[data-reset-settings]")) {
        update(
          (s) => {
            s.settings = {
              sfx: true,
              music: true,
              shadows: true,
              autorotate: true,
              blur: true,
              reduceMotion: false,
              quality: 1,
              lite: null,
              language: "ru",
            };
          },
          { type: "settings" }
        );
        document.dispatchEvent(new CustomEvent("morblox:rerender"));
        toast("Настройки сброшены", { iconName: "check" });
        return;
      }

      if (e.target.closest("[data-reset-all]")) {
        openModal({
          title: "Удалить все данные?",
          subtitle: "Профиль, ник, титул, экипировка и настройки вернутся к значениям по умолчанию.",
          body: `<div class="field-hint">Это действие нельзя отменить.</div>`,
          footer: `<button class="btn btn--quiet" data-close>Отмена</button>
                   <button class="btn btn--danger" data-confirm>Удалить</button>`,
          onMount: (modal, close) => {
            modal.querySelector("[data-confirm]").addEventListener("click", () => {
              resetAll();
              close();
              toast("Данные удалены, добро пожаловать заново", { type: "success", iconName: "check" });
            });
          },
        });
        return;
      }

      if (e.target.closest("[data-clear-hint]")) {
        toast("Прогресс хранится локально: очистка кэша браузера его сбросит", {
          iconName: "info",
        });
      }
    });

    const range = root.querySelector("[data-range='quality']");
    const rangeValue = root.querySelector("[data-range-value='quality']");
    range?.addEventListener("input", () => {
      const value = Number(range.value);
      rangeValue.textContent = `${value.toFixed(1)}×`;
      setSetting("quality", value);
    });
    range?.addEventListener("change", () => toast("Качество рендера обновлено", { iconName: "sliders" }));

    root.querySelector("[data-setting-select='language']")?.addEventListener("change", (e) => {
      setSetting("language", e.target.value);
      toast(e.target.value === "ru" ? "Язык: Русский" : "Language: English (демо)", {
        iconName: "globe",
      });
    });
  },
};
