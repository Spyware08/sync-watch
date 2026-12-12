import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import pg from "pg";
import { createUsersTable } from "../models/User.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const { Pool } = pg;

function resolveDbConfig() {
  const connectionString = process.env.DATABASE_URL;
  if (connectionString) {
    const isLocal =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1");
    return {
      connectionString,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    };
  }

  const host = process.env.host || process.env.DB_HOST || process.env.PGHOST;
  const port = Number(
    process.env.DB_PORT || process.env.PGPORT || 5432
  );
  const database =
    process.env.database ||
    process.env.DB_NAME ||
    process.env.PGDATABASE ||
    "postgres";
  const user = process.env.user || process.env.DB_USER || process.env.PGUSER;
  const password =
    process.env.password ||
    process.env.DB_PASSWORD ||
    process.env.PASSWORD ||
    process.env.PGPASSWORD;

  const isLocalHost = host === "localhost" || host === "127.0.0.1";

  return {
    host,
    port,
    database,
    user,
    password,
    ssl: isLocalHost ? false : { rejectUnauthorized: false },
  };
}

const dbConfig = resolveDbConfig();

export function isDbConfigured() {
  if (dbConfig.connectionString) return true;
  return Boolean(
    dbConfig.host && dbConfig.database && dbConfig.user && dbConfig.password
  );
}

const pool = isDbConfigured()
  ? new Pool({
      ...dbConfig,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    })
  : null;

if (pool) {
  pool.on("error", (err) => {
    console.error("Unexpected PostgreSQL pool error:", err.message);
  });
}

let dbReady = false;
let initPromise = null;

export async function initDb() {
  if (dbReady) return true;
  if (!pool) {
    console.warn(
      "[DB] Supabase PostgreSQL password or connection settings missing in backend/.env. Set `password=...` to enable login."
    );
    return false;
  }

  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      await createUsersTable(pool);
      dbReady = true;
      console.log("[DB] Connected to Supabase PostgreSQL (users table ready)");
      return true;
    } catch (error) {
      console.error("[DB] Failed to initialize Supabase PostgreSQL:", error.message);
      return false;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export async function query(text, params) {
  if (!pool) {
    const err = new Error(
      "Database is not configured. Add `password` to backend/.env."
    );
    err.statusCode = 503;
    throw err;
  }

  if (!dbReady) {
    const ok = await initDb();
    if (!ok) {
      const err = new Error("Unable to connect to Supabase database.");
      err.statusCode = 503;
      throw err;
    }
  }

  return pool.query(text, params);
}

export function getDbStatus() {
  return {
    configured: isDbConfigured(),
    connected: dbReady,
    host: dbConfig.host || null,
    database: dbConfig.database || null,
  };
}

export default pool;
