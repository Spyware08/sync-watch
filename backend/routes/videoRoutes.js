import express from "express";
import upload from "../middleware/upload.js";
import {
  uploadVideo,
  getVideos,
} from "../controllers/videoController.js";

const router = express.Router();

router.post("/upload", upload.single("video"), uploadVideo);

router.get("/", getVideos);

export default router;