import jwt from "jsonwebtoken";

const FALLBACK_SECRET = "sync-watch-dev-jwt-secret";

export function getJwtSecret() {
  return process.env.JWT_SECRET || FALLBACK_SECRET;
}

export function signAuthToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    getJwtSecret(),
    { expiresIn: "7d" }
  );
}

export function verifyAuthToken(token) {
  const payload = jwt.verify(token, getJwtSecret());
  return {
    id: payload.id,
    email: payload.email,
    name: payload.name,
  };
}

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const [scheme, token] = authHeader.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({
      message: "Authentication required",
    });
  }

  try {
    req.user = verifyAuthToken(token);
    return next();
  } catch {
    return res.status(401).json({
      message: "Invalid or expired session token",
    });
  }
}
