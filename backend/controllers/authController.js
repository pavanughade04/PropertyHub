import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import { pool } from "../config/db.js";
import { clearSessionCookie } from "../config/session.js";
import {
  hashPassword,
  hashResetToken,
  issuePasswordResetToken,
  normalizeEmail,
  publicUser,
  regenerateSession,
} from "../services/authService.js";

const userFields = `id, full_name, email, phone, role, is_active, is_email_verified, created_at, updated_at`;
const dummyPasswordHash = await bcrypt.hash(randomBytes(32).toString("hex"), 12);

function logAuthEvent(event, details) {
  console.info(event, details);
}

export async function register(request, response) {
  const { fullName, email, phone, password, accountType } = request.body;
  const normalizedEmail = normalizeEmail(email);
  const passwordHash = await hashPassword(password);
  let user;

  try {
    const { rows } = await pool.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${userFields}`,
      [fullName.trim(), normalizedEmail, phone?.trim() || null, passwordHash, accountType],
    );
    user = rows[0];
  } catch (error) {
    if (error.code === "23505") {
      return response.status(409).json({
        error: { code: "EMAIL_IN_USE", message: "An account with this email already exists." },
      });
    }
    throw error;
  }

  await regenerateSession(request, user.id);
  logAuthEvent("auth.register.success", { userId: user.id, role: user.role });
  return response.status(201).json({
    message: "Your account has been created.",
    user: publicUser(user),
  });
}

async function loginWithRole(request, response, expectedRole) {
  const email = normalizeEmail(request.body.email);
  const { password } = request.body;
  const { rows } = await pool.query(`SELECT ${userFields}, password_hash FROM users WHERE LOWER(email) = $1`, [email]);
  const user = rows[0];
  const passwordMatches = await bcrypt.compare(password, user?.password_hash ?? dummyPasswordHash);

  const roleMatches = expectedRole === "admin"
    ? user?.role === "admin" && email === normalizeEmail(process.env.ADMIN_EMAIL ?? "")
    : expectedRole
      ? user?.role === expectedRole
      : user?.role === "customer" || user?.role === "owner";

  if (!user || !user.is_active || !passwordMatches || !roleMatches) {
    logAuthEvent("auth.login.failure", {
      ip: request.ip,
      accountType: expectedRole ?? "standard",
    });
    return response.status(401).json({
      error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." },
    });
  }

  await regenerateSession(request, user.id);
  logAuthEvent("auth.login.success", { userId: user.id, role: user.role });
  return response.json({ message: "Signed in successfully.", user: publicUser(user) });
}

export async function login(request, response) {
  return loginWithRole(request, response, null);
}

export async function adminLogin(request, response) {
  return loginWithRole(request, response, "admin");
}

export async function logout(request, response, next) {
  if (!request.session) {
    clearSessionCookie(response, process.env.NODE_ENV === "production");
    return response.json({ message: "Signed out successfully." });
  }

  request.session.destroy((error) => {
    if (error) return next(error);
    clearSessionCookie(response, process.env.NODE_ENV === "production");
    logAuthEvent("auth.logout.success", { ip: request.ip });
    return response.json({ message: "Signed out successfully." });
  });
}

export function currentUser(request, response) {
  return response.json({ user: publicUser(request.authUser) });
}

export async function forgotPassword(request, response) {
  const email = normalizeEmail(request.body.email);
  const { rows } = await pool.query(
    "SELECT id FROM users WHERE LOWER(email) = $1 AND is_active = TRUE",
    [email],
  );

  if (rows[0]) {
    await issuePasswordResetToken(rows[0].id);
  }

  return response.status(202).json({
    message: "If an active account matches that email, reset instructions will be provided if email delivery is configured. Email delivery is not configured in this environment.",
  });
}

export async function resetPassword(request, response) {
  const tokenHash = hashResetToken(request.body.token);
  const passwordHash = await hashPassword(request.body.password);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `SELECT reset.id, reset.user_id
       FROM password_reset_tokens reset
       JOIN users ON users.id = reset.user_id
       WHERE reset.token_hash = $1
         AND reset.used_at IS NULL
         AND reset.expires_at > NOW()
         AND users.is_active = TRUE
       FOR UPDATE OF reset`,
      [tokenHash],
    );

    if (!rows[0]) {
      await client.query("ROLLBACK");
      return response.status(400).json({
        error: { code: "INVALID_RESET_TOKEN", message: "This reset link is invalid or has expired." },
      });
    }

    const { id: resetId, user_id: userId } = rows[0];
    await client.query(
      "UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2",
      [passwordHash, userId],
    );
    await client.query("UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1", [resetId]);
    await client.query("DELETE FROM sessions WHERE sess ->> 'userId' = $1", [userId]);
    await client.query("COMMIT");
    logAuthEvent("auth.password.reset.success", { userId });
    return response.json({ message: "Your password has been updated. Please sign in again." });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
