import "../config/env.js";
import { getDatabaseTarget, pool } from "../config/db.js";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Configure it in backend/.env.");
  process.exit(1);
}

try {
  const { rows } = await pool.query(
    `SELECT current_database() AS database, current_schema() AS schema,
            inet_server_addr()::text AS server_host, inet_server_port() AS server_port`,
  );
  console.log("PostgreSQL connection successful.", {
    configured: getDatabaseTarget(),
    actual: rows[0],
  });
} catch (error) {
  console.error("PostgreSQL connection failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
