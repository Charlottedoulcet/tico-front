import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 15000,
  withCredentials: true,
});

// The CSRF value lives in memory only. It is fetched lazily on the first unsafe
// request and dropped after login/logout, so the next unsafe request fetches a fresh one.
let csrfToken = null;
let csrfPending = null;
// Bumped on every reset, so a /csrf response that started before it is not cached.
let csrfGeneration = 0;

export const resetCsrfToken = () => {
  csrfToken = null;
  csrfPending = null;
  csrfGeneration += 1;
};

const loadCsrfToken = () => {
  if (!csrfPending) {
    const generation = csrfGeneration;
    const pending = api
      .get("/api/auth/csrf", { csrfGeneration: generation })
      .then((res) => {
        if (generation === csrfGeneration) csrfToken = res.data.token;
        return res.data.token;
      })
      .finally(() => {
        if (csrfPending === pending) csrfPending = null;
      });
    csrfPending = pending;
  }
  return csrfPending;
};

const sessionChanged = () => {
  const error = new axios.CanceledError("Session changed while the request was waiting");
  error.friendlyMessage = "La sesión ha cambiado. Repita la acción.";
  return error;
};

// A write that waited across a login/logout is cancelled: it must never be sent with another session.
const getCsrfToken = async () => {
  if (csrfToken) return csrfToken;
  const generation = csrfGeneration;
  try {
    const token = await loadCsrfToken();
    if (generation === csrfGeneration) return token;
  } catch (error) {
    if (generation === csrfGeneration) throw error;
  }
  throw sessionChanged();
};

const UNSAFE_METHODS = ["post", "put", "patch", "delete"];
const CSRF_EXEMPT = ["/login", "/api/activation/", "/api/auth/password/"];

api.interceptors.request.use(async (config) => {
  const url = config.url ?? "";
  // Remember which session this request belongs to (a /csrf request already carries it).
  config.csrfGeneration ??= csrfGeneration;
  const needsCsrf = UNSAFE_METHODS.includes((config.method ?? "get").toLowerCase()) && !CSRF_EXEMPT.some((prefix) => url.startsWith(prefix));
  if (needsCsrf) {
    config.headers["X-CSRF-TOKEN"] = await getCsrfToken();
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    const serverMessage = error.response?.data?.mensaje || "Ocurrió un error inesperado";
    error.friendlyMessage = serverMessage;

    if (error.code === "ECONNABORTED") {
      error.friendlyMessage = "El servidor está tardando demasiado. Inténtelo de nuevo en unos segundos.";
      return Promise.reject(error);
    }
    if (error.code === "ERR_NETWORK") {
      error.friendlyMessage = "Problema de conexión. Compruebe su conexión a internet o si el servidor está caído.";
      return Promise.reject(error);
    }

    // A late answer of an old session (any request, including /csrf) must not redirect the user who just logged in.
    // It still carries its friendlyMessage, so the page that made the request can show it.
    const generation = error.config?.csrfGeneration;
    if (generation !== undefined && generation !== csrfGeneration) return Promise.reject(error);

    const isLoginRequest = error.config?.url?.includes("/login");
    // /me answers 401 when there is no session: that is a normal state, not a reason to redirect.
    const isMeRequest = error.config?.url?.includes("/api/auth/me");
    // Public pages and their endpoints must not be interrupted by an old session cookie.
    const isPublicPage = ["/activation", "/reset-password"].includes(window.location.pathname);
    const isPublicRequest = CSRF_EXEMPT.some((prefix) => (error.config?.url ?? "").startsWith(prefix));
    if (error.response?.status === 401 && !isLoginRequest && !isMeRequest && !isPublicPage && !isPublicRequest) {
      window.location.href = "/login?expired=1";
    }
    // Un 403 no siempre significa que la sesión o el rol hayan caducado: el
    // backend también lo usa para reglas de negocio puntuales (p. ej. "no
    // eres el creador de este ticket"), en cuyo caso la sesión sigue siendo
    // válida y solo hay que mostrar el mensaje, no expulsar al usuario.
    // Solo forzamos logout cuando el backend marca explícitamente el 403
    // como de sesión/rol (code: "SESSION_FORBIDDEN").
    if (error.response?.status === 403 && !isLoginRequest && error.response?.data?.code === "SESSION_FORBIDDEN") {
      window.location.href = "/login?roleChanged=1";
    }
    return Promise.reject(error);
  },
);
