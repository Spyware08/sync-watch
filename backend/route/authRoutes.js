import express from "express";
import {
  getAuthStatus,
  getMe,
  googleAuth,
  login,
  register,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

router.get("/status", getAuthStatus);
router.post("/register", register);
router.post("/login", login);
router.post("/google", googleAuth);
router.get("/me", requireAuth, getMe);

export default router;
