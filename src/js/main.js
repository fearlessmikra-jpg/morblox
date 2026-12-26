/* ============================================================
   Morblox — точка входа

   1. Загрузчик лаунчера.
   2. Проверяем сессию на сервере (GET /api/auth/session).
   3. Нет сессии → экран «Создать аккаунт» / «Войти».
   4. Есть сессия → подтягиваем профиль, образ, друзей,
      поднимаем WebSocket и запускаем интерфейс.

   Сервер — это папка server/ в этом же проекте (Node.js).
   Клиент обращается к нему по тем же адресам: /api/* и /ws.
   ============================================================ */

import { account } from "./api.js";
import { appReady, initApp } from "./app.js";
import { runLoader } from "./loader.js";
import { setFriends, setRequests, startNet } from "./net.js";
import { hydrate } from "./state.js";
import { showAuthGate } from "./auth.js";
import { toast } from "./ui/toast.js";

const SERVER_DOWN =
  "Нет связи с сервером Morblox. Он живёт в папке server/ этого проекта — " +
  "обнови превью (⟳) или нажми «Повторить».";

/** применяем данные аккаунта и включаем живую сеть */
function enterAccount(payload) {
  hydrate(payload);
  setFriends(payload.friends || []);
  setRequests(payload.requests || { incoming: [], outgoing: [] });
  startNet();
  appReady();
}

function openGate(notice, onRetry) {
  showAuthGate({
    mode: "register",
    notice,
    onRetry,
    onDone: async (res) => {
      // свежий снимок аккаунта: профиль, образ, избранное, друзья
      let payload;
      try {
        payload = await account.me();
      } catch {
        payload = {
          me: res.me,
          profile: { nick: res.me.nick, title: res.me.title, bio: res.bio || "" },
          equipped: res.equipped || {},
          favorites: res.favorites || [],
          friends: res.friends || [],
          requests: res.requests || { incoming: [], outgoing: [] },
        };
      }
      enterAccount(payload);
      toast(`Добро пожаловать, ${payload.me.nick}!`, { type: "success", iconName: "sparkle", duration: 3200 });
    },
  });
}

/** Проверяем сессию и либо входим в лаунчер, либо показываем экран входа */
async function startSession({ gateAlreadyOpen = false } = {}) {
  try {
    const session = await account.session();
    if (!session.authorized) {
      openGate(gateAlreadyOpen ? "" : "", () => startSession({ gateAlreadyOpen: true }));
      return;
    }
    enterAccount(await account.me());
  } catch (err) {
    console.warn("[Morblox] сервер недоступен:", err.message);
    openGate(SERVER_DOWN, () => startSession({ gateAlreadyOpen: true }));
  }
}

async function boot() {
  initApp();

  const app = document.getElementById("app");

  runLoader({
    onDone: async () => {
      app.classList.add("is-booted");
      app.setAttribute("aria-hidden", "false");
      await startSession();
    },
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
