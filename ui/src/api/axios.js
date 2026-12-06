import axios from "axios";

const envBaseUrl = import.meta.env.VITE_API_URL || "";
const useDevProxy =
  import.meta.env.DEV &&
  typeof window !== "undefined" &&
  window.location.protocol === "https:" &&
  envBaseUrl.startsWith("http://");

const BASEURL = useDevProxy ? "" : envBaseUrl;

const api = axios.create({
  baseURL: `${BASEURL}/api`,
  headers: {
    "Content-Type": "application/json",
  },
});

export default api;
