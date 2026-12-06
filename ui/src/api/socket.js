import { io } from "socket.io-client";

const envBaseUrl = import.meta.env.VITE_API_URL || "";
const useDevProxy =
  import.meta.env.DEV &&
  typeof window !== "undefined" &&
  window.location.protocol === "https:" &&
  envBaseUrl.startsWith("http://");

const socket = useDevProxy
  ? io({
      transports: ["websocket", "polling"],
    })
  : io(envBaseUrl, {
      transports: ["websocket", "polling"],
    });

export default socket;
