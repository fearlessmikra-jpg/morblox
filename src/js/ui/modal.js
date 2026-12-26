/* ============================================================
   Morblox — модальные окна
   ============================================================ */

import { icon } from "../icons.js";

const host = () => document.getElementById("modalRoot");

let activeClose = null;

export function openModal({ title, subtitle = "", body = "", footer = "", onMount, onClose, width } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "modal-scrim";
  wrap.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" ${width ? `style="width:min(${width}px,100%)"` : ""}>
      <button class="icon-btn modal-close" data-close aria-label="Закрыть">${icon("close", { width: 17 })}</button>
      <div class="modal-head"><h3>${title}</h3></div>
      ${subtitle ? `<p class="modal-sub">${subtitle}</p>` : ""}
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-foot">${footer}</div>` : ""}
    </div>`;

  const close = () => {
    if (!wrap.isConnected) return;
    wrap.classList.add("is-closing");
    setTimeout(() => wrap.remove(), 220);
    document.removeEventListener("keydown", onKey);
    if (activeClose === close) activeClose = null;
    onClose?.();
  };

  const onKey = (e) => {
    if (e.key === "Escape") close();
  };

  wrap.addEventListener("click", (e) => {
    if (e.target === wrap || e.target.closest("[data-close]")) close();
  });

  document.addEventListener("keydown", onKey);
  host().appendChild(wrap);
  activeClose = close;

  onMount?.(wrap, close);

  // фокус на первое поле
  const firstInput = wrap.querySelector("input, textarea, button.btn--primary");
  setTimeout(() => firstInput?.focus({ preventScroll: true }), 120);

  return { el: wrap, close };
}

export function closeActiveModal() {
  activeClose?.();
}
