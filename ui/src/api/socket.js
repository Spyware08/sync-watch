import { io } from "socket.io-client";

const envBaseUrl = import.meta.env.VITE_API_URL || "";
const useDevProxy =
  import.meta.env.DEV &&
  typeof window !== "undefined" &&
  window.location.protocol === "https:" &&
  envBaseUrl.startsWith("http://");

const socketOptions = {
  autoConnect: false,
  transports: ["websocket", "polling"],
};

const socket = useDevProxy
  ? io(socketOptions)
  : io(envBaseUrl, socketOptions);

export function connectSocket(token) {
  if (!token) return;

  const currentToken = socket.auth?.token || "";
  if (socket.connected && currentToken === token) {
    return;
  }

  socket.auth = { token };

  if (socket.connected) {
    socket.disconnect();
  }
  socket.connect();
}

export function disconnectSocket() {
  socket.auth = {};
  if (socket.connected || socket.active) {
    socket.disconnect();
  }
}

export default socket;
