import { io } from "socket.io-client";
const BASEURL = import.meta.env.VITE_API_URL;

const socket = io(BASEURL, {
  transports: ["websocket", "polling"],
});

export default socket;