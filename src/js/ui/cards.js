/* ============================================================
   Morblox — переиспользуемые карточки (игры, друзья)
   ============================================================ */

import { icon, UI } from "../icons.js";

const num = (n) => n.toLocaleString("ru-RU");

export function gameCard(game) {
  const badge =
    game.badge === "new"
      ? `<span class="badge badge--new">Новинка</span>`
      : game.badge === "live"
      ? `<span class="badge badge--live">Хайп</span>`
      : "";

  return /* html */ `
  <article class="game-card" data-game="${game.id}">
    <div class="game-art" style="--art-1:${game.c1};--art-2:${game.c2}">
      <span class="art-blob art-blob--1"></span>
      <span class="art-blob art-blob--2"></span>
      <span class="art-iso"></span>
      <div class="game-glyph"><svg viewBox="0 0 24 24" width="72" height="72" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round">${UI[game.glyph] || UI.cube}</svg></div>
      <span class="art-fade"></span>
      <div class="game-top">${badge}</div>
    </div>
    <div class="game-info">
      <div class="gi-meta">
        <div class="game-name">${game.name}</div>
        <div class="game-players"><span class="dot dot--online"></span>${num(game.players)} играют</div>
      </div>
      <button class="game-play" data-play="${game.id}" aria-label="Играть в ${game.name}">
        ${icon("play", { width: 13 })}
      </button>
    </div>
  </article>`;
}

export function friendCard(friend, i = 0) {
  const nick = friend.nick || friend.name || "Игрок";
  const initial = nick.trim().charAt(0).toUpperCase();
  const status = friend.online
    ? friend.roomId
      ? `играет: ${friend.game || "лобби"}`
      : "в лаунчере"
    : "оффлайн";

  return /* html */ `
  <button class="friend-card" data-nav="friends" title="${nick} — открыть друзей"
    style="animation: fadeUp var(--dur-3) var(--ease) both; animation-delay:${i * 30}ms">
    <span class="avatar-circle avatar-circle--sm">${initial}</span>
    <span style="min-width:0">
      <span class="fc-name" style="display:block">${nick}</span>
      <span class="fc-status"><span class="dot ${friend.online ? "dot--online" : ""}"></span>${status}</span>
    </span>
  </button>`;
}
