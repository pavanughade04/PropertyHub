import "../config/env.js";
import { getDatabaseTarget, pool } from "../config/db.js";
import { hashPassword, normalizeEmail } from "../services/authService.js";

const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
const adminName = ADMIN_NAME?.trim();
const adminEmail = ADMIN_EMAIL ? normalizeEmail(ADMIN_EMAIL) : "";

if (!adminName || !adminEmail || !ADMIN_PASSWORD) {
  throw new Error("Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD before running admin setup.");
}
if (adminName.length > 120 || adminEmail.length > 320) {
  throw new Error("ADMIN_NAME or ADMIN_EMAIL exceeds the supported length.");
}
if (ADMIN_PASSWORD.length < 12 || Buffer.byteLength(ADMIN_PASSWORD, "utf8") > 72) {
  throw new Error("ADMIN_PASSWORD must be between 12 characters and 72 UTF-8 bytes.");
}

const passwordHash = await hashPassword(ADMIN_PASSWORD);
const client = await pool.connect();
let transactionStarted = false;

try {
  console.info("Admin setup database target", getDatabaseTarget());
  await client.query("BEGIN");
  transactionStarted = true;
  await client.query("SELECT pg_advisory_xact_lock(hashtext('propertyhub-admin-setup'))");
  const { rows: admins } = await client.query(
    "SELECT id FROM users WHERE role = 'admin' FOR UPDATE",
  );
  const { rows: emailMatches } = await client.query(
    "SELECT id, role FROM users WHERE LOWER(email) = $1 FOR UPDATE",
    [adminEmail],
  );

  if (emailMatches.length > 1) {
    throw new Error("Multiple accounts match the configured admin email. No account was changed.");
  }

  const emailOwner = emailMatches[0];
  if (emailOwner && emailOwner.role !== "admin") {
    throw new Error("A customer or owner already uses the configured admin email. No account was changed.");
  }

  if (admins.length > 1) {
    throw new Error("Multiple admin accounts exist; setup cannot safely select one. No account was changed.");
  }

  let adminId;
  let created = false;
  if (admins[0]) {
    adminId = admins[0].id;
    await client.query(
      `UPDATE users
       SET full_name = $1,
           email = $2,
           password_hash = $3,
           is_active = TRUE,
           is_email_verified = TRUE,
           updated_at = NOW()
       WHERE id = $4 AND role = 'admin'`,
      [adminName, adminEmail, passwordHash, adminId],
    );
    await client.query(
      "DELETE FROM sessions WHERE sess ->> 'userId' = $1",
      [adminId],
    );
  } else {
    const { rows } = await client.query(
      `INSERT INTO users (full_name, email, password_hash, role, is_active, is_email_verified)
       VALUES ($1, $2, $3, 'admin', TRUE, TRUE)
       RETURNING id`,
      [adminName, adminEmail, passwordHash],
    );
    adminId = rows[0].id;
    created = true;
  }

  const { rows: verifiedAdmins } = await client.query(
    `SELECT id
     FROM users
     WHERE id = $1
       AND role = 'admin'
       AND is_active = TRUE
       AND LOWER(email) = $2`,
    [adminId, adminEmail],
  );
  if (verifiedAdmins.length !== 1) {
    throw new Error("Admin synchronization verification failed. Changes were rolled back.");
  }

  await client.query("COMMIT");
  transactionStarted = false;
  console.log(
    created
      ? "Initial admin account created from backend/.env."
      : "Admin account synchronized from backend/.env; existing admin sessions were invalidated.",
  );
} catch (error) {
  if (transactionStarted) await client.query("ROLLBACK");
  console.error(error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
