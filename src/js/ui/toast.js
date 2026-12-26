/* ============================================================
   Morblox — всплывающие уведомления (тосты)
   ============================================================ */

import { icon } from "../icons.js";

const root = () => document.getElementById("toastRoot");

export function toast(message, { type = "info", iconName = "check", duration = 2600 } = {}) {
  const host = root();
  if (!host) return;

  const el = document.createElement("div");
  el.className = `toast toast--${type}`;
  el.innerHTML = `<span class="toast-ico">${icon(iconName, { width: 13 })}</span><span>${message}</span>`;
  host.appendChild(el);

  // не даём тостам копиться бесконечно
  while (host.children.length > 3) host.firstElementChild.remove();

  const remove = () => {
    el.classList.add("is-out");
    setTimeout(() => el.remove(), 260);
  };

  const timer = setTimeout(remove, duration);
  el.addEventListener("click", () => {
    clearTimeout(timer);
    remove();
  });
}
