import pool, { query } from "../config/db.js";

export const USERS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS public.users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT,
    auth_provider VARCHAR(30) NOT NULL DEFAULT 'local',
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  ALTER TABLE public.users ALTER COLUMN password_hash DROP NOT NULL;
  ALTER TABLE public.users ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(30) NOT NULL DEFAULT 'local';
  ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
`;

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    authProvider: row.auth_provider || "local",
    avatarUrl: row.avatar_url || null,
    createdAt: row.created_at,
  };
}

export async function createUsersTable(executor = pool) {
  if (!executor) {
    throw new Error("Database pool is not configured.");
  }
  await executor.query(USERS_TABLE_SQL);
}

const User = {
  createTable: createUsersTable,
  sanitize: sanitizeUser,

  async findByEmail(email) {
    const result = await query(
      `SELECT id, name, email, password_hash, auth_provider, avatar_url, created_at
       FROM public.users
       WHERE email = $1
       LIMIT 1`,
      [email]
    );
    return result.rows[0] || null;
  },

  async findById(id) {
    const result = await query(
      `SELECT id, name, email, auth_provider, avatar_url, created_at
       FROM public.users
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    return result.rows[0] || null;
  },

  async create({
    name,
    email,
    passwordHash = null,
    authProvider = "local",
    avatarUrl = null,
  }) {
    const result = await query(
      `INSERT INTO public.users (name, email, password_hash, auth_provider, avatar_url)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, auth_provider, avatar_url, created_at`,
      [name, email, passwordHash, authProvider, avatarUrl]
    );
    return result.rows[0];
  },

  async findOrCreateGoogleUser({ name, email, avatarUrl = null }) {
    const existing = await this.findByEmail(email);
    if (existing) {
      if (avatarUrl && !existing.avatar_url) {
        const updated = await query(
          `UPDATE public.users
           SET avatar_url = $1
           WHERE id = $2
           RETURNING id, name, email, auth_provider, avatar_url, created_at`,
          [avatarUrl, existing.id]
        );
        return updated.rows[0];
      }
      return existing;
    }

    try {
      return await this.create({
        name,
        email,
        passwordHash: null,
        authProvider: "google",
        avatarUrl,
      });
    } catch (error) {
      if (error.code === "23505") {
        const createdConcurrently = await this.findByEmail(email);
        if (createdConcurrently) return createdConcurrently;
      }
      throw error;
    }
  },
};

export default User;
