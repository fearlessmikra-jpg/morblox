/* ============================================================
   Morblox — плавный экран загрузки лаунчера
   ============================================================ */

import { LOADING_TIPS } from "./config.js";

const STEPS = [
  { at: 0, text: "Запуск лаунчера…" },
  { at: 16, text: "Проверка обновлений…" },
  { at: 34, text: "Загрузка ассетов гардероба…" },
  { at: 55, text: "Инициализация 3D-сцены…" },
  { at: 74, text: "Подключение к серверам Morblox…" },
  { at: 90, text: "Почти готово…" },
  { at: 100, text: "Добро пожаловать!" },
];

const DURATION = 3000;

export function runLoader({ onDone } = {}) {
  const loader = document.getElementById("loader");
  const bar = document.getElementById("loaderBar");
  const pctEl = document.getElementById("loaderPct");
  const statusEl = document.getElementById("loaderStatus");
  const tipEl = document.getElementById("loaderTip");

  if (!loader) {
    onDone?.();
    return;
  }

  document.documentElement.classList.add("is-loading");

  const start = performance.now();
  let lastStep = -1;
  let tipIndex = 0;
  let finished = false;

  /* смена совета */
  const tipTimer = setInterval(() => {
    if (finished) return;
    tipIndex = (tipIndex + 1) % LOADING_TIPS.length;
    tipEl.style.opacity = "0";
    setTimeout(() => {
      tipEl.textContent = LOADING_TIPS[tipIndex];
      tipEl.style.opacity = "1";
    }, 220);
  }, 2600);

  tipEl.textContent = LOADING_TIPS[0];
  tipEl.style.transition = "opacity .22s ease";

  const finish = () => {
    if (finished) return;
    finished = true;
    clearInterval(tipTimer);

    bar.style.width = "100%";
    pctEl.textContent = "100%";
    statusEl.textContent = "Добро пожаловать!";

    setTimeout(() => {
      loader.classList.add("is-hidden");
      document.documentElement.classList.remove("is-loading");
      onDone?.();
      setTimeout(() => loader.remove(), 1100);
    }, 420);
  };

  /* можно пропустить кликом */
  const skip = () => finish();
  loader.addEventListener("pointerdown", skip, { once: true });

  function frame(now) {
    const t = Math.min(1, (now - start) / DURATION);
    // быстрый старт, мягкое замедление к концу
    const progress = Math.min(100, 100 * (1 - Math.pow(1 - t, 1.75)));

    bar.style.width = `${progress.toFixed(1)}%`;
    pctEl.textContent = `${Math.round(progress)}%`;

    let step = 0;
    STEPS.forEach((s, i) => {
      if (progress >= s.at) step = i;
    });

    if (step !== lastStep) {
      lastStep = step;
      statusEl.classList.add("is-swapping");
      setTimeout(() => {
        statusEl.textContent = STEPS[step].text;
        statusEl.classList.remove("is-swapping");
      }, 140);
    }

    if (t < 1) requestAnimationFrame(frame);
    else finish();
  }

  requestAnimationFrame(frame);
}
