import express from "express";
import http from "http";
import cors from "cors";
import dotenv from "dotenv";
import { Server } from "socket.io";
import "./config/cloudinary.js";
import setupWatchRoomSocket from "./socket/watchRoomSocket.js";
import videoRoutes from "./route/videoRoutes.js";

dotenv.config();

const app = express();
const server = http.createServer(app);

app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "DELETE"],
  })
);

app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "Sync Watch backend is running",
  });
});

app.use("/api/videos", videoRoutes);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL,
    methods: ["GET", "POST", "DELETE"],
  },
});

setupWatchRoomSocket(io);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});