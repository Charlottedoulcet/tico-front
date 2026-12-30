import { api, resetCsrfToken } from "./api";

const toUser = (body) => ({
  id: body.userId,
  name: body.name,
  email: body.email,
  roles: body.roles,
});

export const login = async (credentials) => {
  const res = await api.post("/login", credentials);
  // A new session needs a new CSRF value: it is fetched again on the next unsafe request.
  resetCsrfToken();
  return { user: toUser(res.data) };
};

export const fetchCurrentUser = async () => {
  const res = await api.get("/api/auth/me");
  return toUser(res.data);
};

export const logout = async () => {
  try {
    await api.post("/api/auth/logout");
  } finally {
    resetCsrfToken();
  }
};

export const activateAccount = async (data) => {
  const res = await api.post("/api/activation/activate", data);
  return res.data;
};

export const resendActivationCode = async (email) => {
  const res = await api.post("/api/activation/resend", { email });
  return res.data;
};

export const requestPasswordReset = async (email) => {
  const res = await api.post("/api/auth/password/request", { email });
  return res.data;
};

export const confirmPasswordReset = async (data) => {
  const res = await api.post("/api/auth/password/confirm", data);
  return res.data;
};
