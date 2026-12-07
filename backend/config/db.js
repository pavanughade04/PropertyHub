import "./env.js";
import pg from "pg";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
  ssl: resolveDatabaseSsl(process.env.DATABASE_URL, process.env.DB_SSL),
});

function resolveDatabaseSsl(connectionString, dbSsl) {
  if (dbSsl === "true") return { rejectUnauthorized: dbSsl !== "false" };
  if (dbSsl === "false") return false;
  if (!connectionString) return false;
  try {
    const url = new URL(connectionString);
    const sslMode = url.searchParams.get("sslmode");
    if (["require", "verify-full", "verify-ca"].includes(sslMode)) {
      return sslMode === "verify-full"
        ? { rejectUnauthorized: true }
        : { rejectUnauthorized: false };
    }
  } catch {
    return false;
  }
  return false;
}

export function getDatabaseTarget(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) {
    return { host: null, port: null, database: null };
  }

  const target = new URL(connectionString);
  return {
    host: target.hostname,
    port: Number(target.port || 5432),
    database: decodeURIComponent(target.pathname.replace(/^\/+/, "")),
  };
}

export async function checkDatabaseConnection() {
  await pool.query("SELECT 1");
}
