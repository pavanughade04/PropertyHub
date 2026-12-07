import { pool } from "../config/db.js";
import { clearSessionCookie } from "../config/session.js";

export async function requireAuth(request, response, next) {
  if (!request.session?.userId) {
    return response.status(401).json({
      error: { code: "UNAUTHENTICATED", message: "Please sign in to continue." },
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, full_name, email, phone, role, is_active, is_email_verified, created_at, updated_at
       FROM users WHERE id = $1`,
      [request.session.userId],
    );
    const user = rows[0];

    if (!user || !user.is_active) {
      await new Promise((resolve, reject) => {
        request.session.destroy((error) => (error ? reject(error) : resolve()));
      });
      clearSessionCookie(response, process.env.NODE_ENV === "production");
      return response.status(401).json({
        error: { code: "UNAUTHENTICATED", message: "Please sign in to continue." },
      });
    }

    request.authUser = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export async function optionalAuth(request, response, next) {
  if (!request.session?.userId) return next();
  return requireAuth(request, response, next);
}

export function requireRole(...roles) {
  return function roleGuard(request, response, next) {
    if (!request.authUser || !roles.includes(request.authUser.role)) {
      return response.status(403).json({
        error: { code: "FORBIDDEN", message: "You do not have permission to access this resource." },
      });
    }
    return next();
  };
}
