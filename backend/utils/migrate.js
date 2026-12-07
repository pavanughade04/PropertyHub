import "../config/env.js";
import { readdir, readFile } from "node:fs/promises";
import { pool } from "../config/db.js";

const migrationDirectory = new URL("../../database/migrations/", import.meta.url);
const migrationNames = (await readdir(migrationDirectory, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && /^\d+_[a-z0-9_-]+\.sql$/.test(entry.name))
  .map((entry) => entry.name)
  .sort();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be configured before running migrations.");
}
if (migrationNames.length === 0) {
  throw new Error("No valid SQL migrations were found.");
}

const client = await pool.connect();
let transactionStarted = false;

try {
  await client.query("BEGIN");
  transactionStarted = true;
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await client.query("COMMIT");
  transactionStarted = false;

  for (const migrationName of migrationNames) {
    await client.query("BEGIN");
    transactionStarted = true;
    await client.query("SELECT pg_advisory_xact_lock(hashtext('propertyhub-schema-migrations'))");

    const { rowCount } = await client.query(
      "SELECT 1 FROM schema_migrations WHERE name = $1",
      [migrationName],
    );

    if (rowCount === 0) {
      const migration = await readFile(new URL(migrationName, migrationDirectory), "utf8");
      await client.query(migration);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [migrationName]);
      console.log(`Applied migration ${migrationName}.`);
    } else {
      console.log(`Migration ${migrationName} is already applied.`);
    }

    await client.query("COMMIT");
    transactionStarted = false;
  }
} catch (error) {
  if (transactionStarted) await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
