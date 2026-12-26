/* ============================================================
   Morblox — тонкий клиент HTTP API сервера.
   Куки сессии уходят автоматически (same-origin, HttpOnly).
   ============================================================ */

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export const STATIC_PREVIEW =
  "Похоже, превью открыто без сервера: страница пришла как статика, а запросы к /api/* " +
  "до Node не доходят. Обнови превью (⟳ «Preview project») или нажми «Повторить».";

/** Понятные тексты вместо «Ошибка 405» */
function friendlyError(status, data, path) {
  const apiMessage = data && data.error;
  if (status === 405) return STATIC_PREVIEW;
  if (status === 404 && !apiMessage) return STATIC_PREVIEW;
  if (apiMessage) return apiMessage;
  if (status === 502 || status === 503 || status === 504) return "Сервер Morblox перезапускается. Попробуй через пару секунд.";
  return `Ошибка ${status} (${path})`;
}

async function call(method, path, body) {
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new ApiError("Сервер недоступен", 0);
  }

  const text = await res.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
      if (data && typeof data === "object") Object.defineProperty(data, "__object", { value: true });
    } catch {
      data = {};
    }
  }
  if (!res.ok) throw new ApiError(friendlyError(res.status, data, path), res.status);

  // статический хостинг отдаёт index.html с кодом 200 вместо JSON
  if (!data.__object) {
    const looksHtml = /^\s*</.test(text);
    if (looksHtml) throw new ApiError(STATIC_PREVIEW, 0);
  }
  return data;
}

export const api = {
  get: (path) => call("GET", path),
  post: (path, body) => call("POST", path, body),
  patch: (path, body) => call("PATCH", path, body),
  put: (path, body) => call("PUT", path, body),
  del: (path) => call("DELETE", path),
};

export { ApiError };

/* ---------------- аккаунт ---------------- */
export const account = {
  session: () => api.get("/api/auth/session"),
  me: () => api.get("/api/me"),
  register: (nick, password, title) => api.post("/api/auth/register", { nick, password, title }),
  login: (nick, password) => api.post("/api/auth/login", { nick, password }),
  logout: () => api.post("/api/auth/logout"),
  updateProfile: (patch) => api.patch("/api/me", patch),
  saveState: (state) => api.put("/api/me/state", state),
};

/* ---------------- друзья ---------------- */
export const friendsApi = {
  search: (q) => api.get(`/api/users/search?q=${encodeURIComponent(q)}`),
  request: (nick) => api.post("/api/friends/request", { nick }),
  respond: (requestId, accept) => api.post("/api/friends/respond", { requestId, accept }),
  remove: (userId) => api.del(`/api/friends/${userId}`),
  list: () => api.get("/api/me"),
};

/* ---------------- сессии/игры ---------------- */
export const sessionApi = {
  join: (friendId) => api.post("/api/session/join", { friendId }),
  start: (game, roomId) => api.post("/api/session/start", { game, roomId }),
  leave: () => api.post("/api/session/leave"),
};
