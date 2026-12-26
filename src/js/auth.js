/* ============================================================
   Morblox — экран входа и регистрации.
   Показывается один раз: пока нет сессии на сервере.
   ============================================================ */

import { account } from "./api.js";
import { LOGO_SVG, icon } from "./icons.js";

const TITLES = ["Новобранец", "Исследователь", "Строитель", "Первопроходец", "Архитектор"];

const NICK_RE = /^[A-Za-zА-Яа-яЁё0-9_.\-]{2,18}$/;

function el(html) {
  const wrap = document.createElement("div");
  wrap.innerHTML = html.trim();
  return wrap.firstElementChild;
}

function render(mode, { nick = "", title = TITLES[0] } = {}) {
  const isRegister = mode === "register";

  return el(/* html */ `
  <div class="auth" id="authGate">
    <div class="auth-bg"></div>

    <div class="auth-shell">
      <section class="auth-side">
        <div class="auth-brand">
          <span class="logo-mark">${LOGO_SVG}</span>
          <span class="brand-name">MORBLOX</span>
        </div>

        <h1>${isRegister ? "Создай аккаунт<br>и заходи" : "С возвращением"}</h1>
        <p class="auth-lead">
          Ник, титул и аватар хранятся на сервере — заходи с любого устройства
          и добавляй настоящих друзей по нику.
        </p>

        <ul class="auth-points">
          <li>${icon("friends", { width: 16 })}<span>Друзья по нику: заявка → принял → вы в списке</span></li>
          <li>${icon("globe", { width: 16 })}<span>Статус «онлайн» и «во что играет» в реальном времени</span></li>
          <li>${icon("hanger", { width: 16 })}<span>Гардероб и избранное привязаны к аккаунту</span></li>
          <li>${icon("lock", { width: 16 })}<span>Пароль хранится только в виде scrypt-хэша</span></li>
        </ul>

        <div class="auth-foot">Morblox Launcher · сервер запущен локально · данные в server/data/db.json</div>
      </section>

      <section class="auth-card">
        <div class="auth-tabs">
          <button class="auth-tab ${isRegister ? "is-active" : ""}" data-auth-mode="register">Создать аккаунт</button>
          <button class="auth-tab ${!isRegister ? "is-active" : ""}" data-auth-mode="login">Войти</button>
        </div>

        <form class="auth-form" novalidate>
          <label class="field">
            <span class="field-label">Ник</span>
            <input class="input" name="nick" maxlength="18" autocomplete="username"
              value="${nick.replace(/"/g, "&quot;")}" placeholder="например, BlockyPilot" />
            <span class="field-hint">${isRegister ? "2–18 символов: буквы, цифры, «_», «.», «-»" : "Твой ник в Morblox"}</span>
          </label>

          <label class="field">
            <span class="field-label">Пароль</span>
            <input class="input" name="password" type="password" maxlength="72"
              autocomplete="${isRegister ? "new-password" : "current-password"}" placeholder="минимум 6 символов" />
          </label>

          ${
            isRegister
              ? `<label class="field">
                  <span class="field-label">Повтори пароль</span>
                  <input class="input" name="confirm" type="password" maxlength="72" autocomplete="new-password" placeholder="ещё раз" />
                </label>
                <div class="field">
                  <span class="field-label">Титул</span>
                  <div class="auth-titles">
                    ${TITLES.map(
                      (t) => `<button type="button" class="chip ${t === title ? "is-active" : ""}" data-auth-title="${t}">${t}</button>`
                    ).join("")}
                  </div>
                  <span class="field-hint">Можно поменять позже в профиле</span>
                </div>`
              : ""
          }

          <div class="auth-error" data-auth-error hidden>
            <span data-auth-error-text></span>
            <button class="btn btn--quiet btn--sm" type="button" data-auth-retry hidden>Повторить</button>
          </div>

          <button class="btn btn--primary auth-submit" type="submit" data-auth-submit>
            ${isRegister ? `${icon("plus", { width: 15 })} Создать аккаунт` : `${icon("check", { width: 15 })} Войти`}
          </button>

          <div class="auth-note">
            ${isRegister ? "Аккаунт создаётся на твоём сервере Morblox — без почты и телефона." : "Нет аккаунта? Переключись на «Создать аккаунт»."}
          </div>
        </form>
      </section>
    </div>
  </div>`);
}

export function showAuthGate({ mode = "register", notice = "", onRetry, onDone } = {}) {
  document.documentElement.classList.add("is-auth");
  let state = { mode, nick: "", title: TITLES[0] };

  const mount = () => {
    const gate = render(state.mode, state);
    document.body.appendChild(gate);

    const errorEl = gate.querySelector("[data-auth-error]");
    const form = gate.querySelector(".auth-form");
    const nickInput = form.querySelector('[name="nick"]');

    gate.querySelectorAll("[data-auth-mode]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state = { ...state, mode: btn.dataset.authMode, nick: nickInput.value };
        gate.remove();
        mount();
      })
    );

    gate.querySelectorAll("[data-auth-title]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.title = btn.dataset.authTitle;
        gate.querySelectorAll("[data-auth-title]").forEach((b) => b.classList.toggle("is-active", b === btn));
      })
    );

    const showError = (text) => {
      const label = errorEl.querySelector("[data-auth-error-text]");
      if (label) label.textContent = text;
      else errorEl.textContent = text;
      errorEl.hidden = false;
      form.animate?.(
        [{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(5px)" }, { transform: "translateX(0)" }],
        { duration: 220 }
      );
    };

    const submit = async (event) => {
      event.preventDefault();
      errorEl.hidden = true;

      const nick = nickInput.value.trim();
      const password = form.querySelector('[name="password"]').value;

      if (!NICK_RE.test(nick)) return showError("Ник: 2–18 символов, буквы, цифры, «_», «.», «-»");
      if (password.length < 6) return showError("Пароль минимум 6 символов");

      if (state.mode === "register") {
        const confirm = form.querySelector('[name="confirm"]').value;
        if (password !== confirm) return showError("Пароли не совпадают");
      }

      const btn = gate.querySelector("[data-auth-submit]");
      btn.disabled = true;
      btn.classList.add("is-busy");

      try {
        const res =
          state.mode === "register"
            ? await account.register(nick, password, state.title)
            : await account.login(nick, password);
        gate.classList.add("is-done");
        setTimeout(() => {
          gate.remove();
          document.documentElement.classList.remove("is-auth");
          onDone?.(res);
        }, 220);
      } catch (err) {
        btn.disabled = false;
        btn.classList.remove("is-busy");
        showError(err.message || "Не получилось. Попробуй ещё раз");
        if (err.status === 409 && state.mode === "register") nickInput.focus();
      }
    };

    const retryBtn = errorEl.querySelector("[data-auth-retry]");
    if (notice) {
      showError(notice);
      if (onRetry && retryBtn) {
        retryBtn.hidden = false;
        retryBtn.addEventListener("click", () => {
          gate.remove();
          document.documentElement.classList.remove("is-auth");
          onRetry();
        });
      }
    }

    form.addEventListener("submit", submit);
    setTimeout(() => nickInput.focus(), 60);
  };

  mount();
}
