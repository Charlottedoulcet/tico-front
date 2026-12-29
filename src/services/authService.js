import { api } from "./api";

export const login = async (credentials) => {
  const res = await api.post("/login", credentials);
  const body = res.data;
  return {
    token: res.headers["authorization"]?.replace(/^Bearer\s+/i, ""),
    user: {
      id: body.userId,
      name: body.name,
      email: body.email,
      roles: body.roles,
    },
  };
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
