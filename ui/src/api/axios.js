import axios from "axios";

const envBaseUrl = import.meta.env.VITE_API_URL || "";
const useDevProxy =
  import.meta.env.DEV &&
  typeof window !== "undefined" &&
  window.location.protocol === "https:" &&
  envBaseUrl.startsWith("http://");

const BASEURL = useDevProxy ? "" : envBaseUrl;

export const AUTH_TOKEN_STORAGE_KEY = "syncwatch_auth_token";

const api = axios.create({
  baseURL: `${BASEURL}/api`,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Ignore storage errors
  }
  return config;
});

export default api;
