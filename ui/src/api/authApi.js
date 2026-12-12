import api from "./axios";

export const registerApi = (payload) => {
  return api.post("/auth/register", payload);
};

export const loginApi = (payload) => {
  return api.post("/auth/login", payload);
};

export const googleAuthApi = (accessToken) => {
  return api.post("/auth/google", { accessToken });
};

export const getMeApi = () => {
  return api.get("/auth/me");
};

export const getAuthStatusApi = () => {
  return api.get("/auth/status");
};
