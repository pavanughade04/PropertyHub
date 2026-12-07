import "../config/env.js";
import { pool } from "../config/db.js";
import { issuePasswordResetToken, normalizeEmail } from "../services/authService.js";

if (process.env.NODE_ENV !== "development") {
  throw new Error("The local reset-link utility can only run with NODE_ENV=development.");
}

const emailArgument = process.argv[2];
if (!emailArgument) {
  throw new Error("Pass the account email as the first argument.");
}

try {
  const { rows } = await pool.query(
    "SELECT id FROM users WHERE email = $1 AND is_active = TRUE",
    [normalizeEmail(emailArgument)],
  );

  if (!rows[0]) {
    throw new Error("No active account is available for that address.");
  }

  const token = await issuePasswordResetToken(rows[0].id);
  const resetUrl = new URL("/reset-password", process.env.CLIENT_URL || "http://localhost:5173");
  resetUrl.searchParams.set("token", token);
  process.stdout.write(`One-time local development reset link (expires in 15 minutes):\n${resetUrl.href}\n`);
} finally {
  await pool.end();
}
