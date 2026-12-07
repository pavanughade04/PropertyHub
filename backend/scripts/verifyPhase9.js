import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { pool } from "../config/db.js";

const apiBaseUrl = process.env.PROPERTYHUB_API_URL || `http://localhost:${Number(process.env.PORT) || 5000}`;
const origin = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;
const password = randomBytes(32).toString("base64url");
const passwordHash = await bcrypt.hash(password, 12);
const fixtureToken = randomUUID();
const userIds = [];
let adminCookie;
let ownerCookie;
let customerCookie;
let propertyId;

function verify(condition, label) {
  if (!condition) throw new Error(`Phase 9 verification failed: ${label}.`);
  console.log(`PASS ${label}`);
}

async function api(path, { method = "GET", cookie, body, expectedStatus = 200, captureCookie = false } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) headers.Origin = origin;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let payload = {};
  try { payload = await response.json(); } catch {}
  if (response.status !== expectedStatus) {
    throw new Error(`Phase 9 verification failed: ${path} returned HTTP ${response.status}, expected ${expectedStatus}. ${payload.error?.message || ""}`);
  }
  console.log(`PASS ${path} (HTTP ${expectedStatus})`);
  if (captureCookie) {
    const setCookie = response.headers.get("set-cookie");
    if (!setCookie) throw new Error("Phase 9 verification failed: login did not create a session.");
    return { payload, cookie: setCookie.split(";")[0] };
  }
  return payload;
}

async function createUser(role) {
  const email = `phase9-${fixtureToken.slice(0, 8)}-${role}@example.com`;
  const { rows } = await pool.query(
    `INSERT INTO users (full_name, email, phone, password_hash, role, is_active, is_email_verified)
     VALUES ($1, $2, '+919876543210', $3, $4, TRUE, TRUE)
     RETURNING id`,
    [`Phase9 ${role}`, email, passwordHash, role],
  );
  userIds.push(rows[0].id);
  return { id: rows[0].id, email };
}

try {
  await api("/api/admin/dashboard", { expectedStatus: 401 });

  const owner = await createUser("owner");
  const customer = await createUser("customer");
  const ownerLogin = await api("/api/auth/login", {
    method: "POST",
    body: { email: owner.email, password },
    captureCookie: true,
  });
  ownerCookie = ownerLogin.cookie;
  await api("/api/admin/dashboard", { cookie: ownerCookie, expectedStatus: 403 });

  const customerLogin = await api("/api/auth/login", {
    method: "POST",
    body: { email: customer.email, password },
    captureCookie: true,
  });
  customerCookie = customerLogin.cookie;
  await api("/api/admin/dashboard", { cookie: customerCookie, expectedStatus: 403 });

  const adminResult = await pool.query(
    `SELECT id FROM users WHERE role='admin' AND is_active=TRUE LIMIT 1`,
  );
  verify(adminResult.rows.length === 1, "configured admin account exists");
  const adminLogin = await api("/api/auth/admin/login", {
    method: "POST",
    body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
    captureCookie: true,
  });
  adminCookie = adminLogin.cookie;

  const dashboard = await api("/api/admin/dashboard", { cookie: adminCookie });
  verify(Number.isInteger(dashboard.dashboard.statistics.totalUsers), "dashboard totals are database-backed integers");
  verify(dashboard.dashboard.userRoleDistribution.length > 0, "dashboard role distribution is returned");

  const property = await pool.query(
    `INSERT INTO properties (
       owner_id,title,slug,description,property_purpose,property_type,price,area,area_unit,
       address,city,state,property_status
     ) VALUES (
       $1,$2,$3,'Temporary Phase 9 verification property.','sale','apartment',5000000,900,'sqft',
       'Temporary address','Pune','Maharashtra','pending'
     ) RETURNING id`,
    [owner.id, `Phase9 ${fixtureToken}`, `phase9-${fixtureToken}`],
  );
  propertyId = property.rows[0].id;

  const userList = await api("/api/admin/users?q=Phase9&role=owner&page=1&limit=12", { cookie: adminCookie });
  verify(userList.users.some((user) => user.id === owner.id), "admin user search works");
  await api(`/api/admin/users/${owner.id}/status`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { isActive: false },
  });
  await api(`/api/admin/users/${owner.id}/status`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { isActive: true },
  });
  await api("/api/admin/users", { cookie: adminCookie });
  await api(`/api/admin/users/${adminResult.rows[0].id}/status`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { isActive: false },
    expectedStatus: 403,
  });

  await api(`/api/admin/properties/${propertyId}/approve`, {
    method: "PATCH",
    cookie: adminCookie,
  });
  verify((await pool.query(`SELECT property_status FROM properties WHERE id=$1`, [propertyId])).rows[0].property_status === "approved", "existing property approval workflow works");

  const analytics = await api("/api/admin/analytics?days=30", { cookie: adminCookie });
  verify(Array.isArray(analytics.analytics.viewTrends), "admin analytics trends are returned");
  verify(Boolean(analytics.analytics.trackingNotice), "view analytics tracking limitation is disclosed");

  const audit = await api("/api/admin/audit-logs", { cookie: adminCookie });
  verify(audit.logs.some((log) => log.actionType === "property.approve"), "property moderation is audit logged");

  console.log("Phase 9 verification passed.");
} finally {
  await pool.query(`DELETE FROM properties WHERE id=$1`, [propertyId]);
  if (userIds.length) await pool.query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [userIds]);
  await pool.end();
}
