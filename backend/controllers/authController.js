import bcrypt from "bcryptjs";
import { getDbStatus } from "../config/db.js";
import {
  getSupabaseConfig,
  verifySupabaseAccessToken,
} from "../config/supabase.js";
import { signAuthToken } from "../middleware/auth.js";
import User from "../models/User.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const register = async (req, res) => {
  try {
    const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const rawEmail =
      typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!rawName || rawName.length < 2) {
      return res.status(400).json({
        message: "Name must be at least 2 characters",
      });
    }

    if (!EMAIL_PATTERN.test(rawEmail)) {
      return res.status(400).json({
        message: "Please enter a valid email address",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters",
      });
    }

    const existing = await User.findByEmail(rawEmail);

    if (existing) {
      return res.status(409).json({
        message: "An account with this email already exists",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const createdUser = await User.create({
      name: rawName.slice(0, 100),
      email: rawEmail,
      passwordHash,
    });

    const user = User.sanitize(createdUser);
    const token = signAuthToken(user);

    return res.status(201).json({
      message: "Account created successfully",
      user,
      token,
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        message: "An account with this email already exists",
      });
    }

    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || "Registration failed",
    });
  }
};

export const login = async (req, res) => {
  try {
    const rawEmail =
      typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!EMAIL_PATTERN.test(rawEmail) || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const row = await User.findByEmail(rawEmail);

    if (!row) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    if (!row.password_hash) {
      return res.status(401).json({
        message:
          "This account uses Google Sign-In. Please continue with Google.",
      });
    }

    const isValid = await bcrypt.compare(password, row.password_hash);

    if (!isValid) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const user = User.sanitize(row);
    const token = signAuthToken(user);

    return res.status(200).json({
      message: "Logged in successfully",
      user,
      token,
    });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || "Login failed",
    });
  }
};

export const getMe = async (req, res) => {
  try {
    const row = await User.findById(req.user.id);

    if (!row) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    return res.status(200).json({
      user: User.sanitize(row),
    });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || "Failed to load user",
    });
  }
};

export const googleAuth = async (req, res) => {
  try {
    const accessToken =
      typeof req.body?.accessToken === "string"
        ? req.body.accessToken.trim()
        : "";

    if (!accessToken) {
      return res.status(400).json({
        message: "Google access token is required",
      });
    }

    const supabaseUser = await verifySupabaseAccessToken(accessToken);
    const rawEmail =
      typeof supabaseUser?.email === "string"
        ? supabaseUser.email.trim().toLowerCase()
        : "";

    if (!rawEmail) {
      return res.status(400).json({
        message: "Google account did not return a verified email address",
      });
    }

    const metadata = supabaseUser.user_metadata || {};
    const candidateName =
      typeof metadata.full_name === "string" && metadata.full_name.trim()
        ? metadata.full_name.trim()
        : typeof metadata.name === "string" && metadata.name.trim()
          ? metadata.name.trim()
          : rawEmail.split("@")[0];

    const safeName =
      candidateName.length >= 2
        ? candidateName.slice(0, 100)
        : "SyncWatch User";

    const avatarUrl =
      typeof metadata.avatar_url === "string" && metadata.avatar_url.trim()
        ? metadata.avatar_url.trim()
        : typeof metadata.picture === "string" && metadata.picture.trim()
          ? metadata.picture.trim()
          : null;

    const dbUser = await User.findOrCreateGoogleUser({
      name: safeName,
      email: rawEmail,
      avatarUrl,
    });

    const user = User.sanitize(dbUser);
    const token = signAuthToken(user);

    return res.status(200).json({
      message: "Signed in with Google",
      user,
      token,
    });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || "Google sign-in failed",
    });
  }
};

export const getAuthStatus = (req, res) => {
  return res.status(200).json({
    db: getDbStatus(),
    supabase: getSupabaseConfig(),
  });
};
