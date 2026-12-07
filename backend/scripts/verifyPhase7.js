import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { pool } from "../config/db.js";

const apiBaseUrl = process.env.PROPERTYHUB_API_URL || `http://localhost:${Number(process.env.PORT) || 5000}`;
const origin = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;
const fixtureToken = randomUUID();
const password = randomBytes(32).toString("base64url");
const passwordHash = await bcrypt.hash(password, 12);
const fixtureUserIds = [];
const sessionCookies = [];
let ownerId;
let customerId;
let otherCustomerId;
let testFailure;

function verify(condition, label) {
  if (!condition) throw new Error(`Phase 7 verification failed: ${label}.`);
  console.log(`PASS ${label}`);
}

async function api(path, {
  method = "GET",
  cookie,
  body,
  expectedStatus = 200,
  label = path,
  captureCookie = false,
} = {}) {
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
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Phase 7 verification failed: ${label} returned invalid JSON.`);
  }
  verify(response.status === expectedStatus, `${label} (HTTP ${expectedStatus})`);
  if (captureCookie) {
    const setCookie = response.headers.get("set-cookie");
    if (!setCookie) throw new Error(`Phase 7 verification failed: ${label} did not create a session.`);
    const sessionCookie = setCookie.split(";")[0];
    sessionCookies.push(sessionCookie);
    return { payload, cookie: sessionCookie };
  }
  return payload;
}

async function createUser(client, role, email) {
  const { rows } = await client.query(
    `INSERT INTO users (full_name, email, password_hash, role, is_active, is_email_verified)
     VALUES ($1, $2, $3, $4, TRUE, TRUE)
     RETURNING id`,
    [`Phase 7 ${role} ${fixtureToken.slice(0, 8)}`, email, passwordHash, role],
  );
  fixtureUserIds.push(rows[0].id);
  return rows[0].id;
}

async function insertProperty(client, owner, admin, index) {
  const { rows } = await client.query(
    `INSERT INTO properties (
       owner_id, title, slug, description, property_purpose, property_type,
       price, bedrooms, bathrooms, area, area_unit, address, city, state,
       property_status, reviewed_by, reviewed_at
     )
     VALUES (
       $1, $2, $3, $4, 'sale', 'apartment', $5, 2, 1, 900, 'sqft',
       'Phase 7 verification address', 'Pune', 'Maharashtra',
       'approved', $6, NOW()
     )
     RETURNING id, slug`,
    [
      owner,
      `Phase7 Verification ${fixtureToken.slice(0, 8)} ${index}`,
      `phase7-${fixtureToken}-${index}`,
      `Temporary Phase 7 test property ${fixtureToken}.`,
      5000000 + index,
      admin,
    ],
  );
  return rows[0];
}

async function login(email, endpoint = "/api/auth/login", label = `${email} login`) {
  return api(endpoint, {
    method: "POST",
    body: { email, password },
    expectedStatus: 200,
    label,
    captureCookie: true,
  });
}

async function run() {
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    throw new Error("Phase 7 verification requires the configured admin credentials.");
  }
  const client = await pool.connect();
  let transactionOpen = false;
  const propertyRows = [];
  let hiddenProperty;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    const { rows: admins } = await client.query(
      "SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE LIMIT 1",
    );
    verify(Boolean(admins[0]), "active admin available for property fixtures");

    ownerId = await createUser(client, "owner", `phase7-owner-${fixtureToken}@example.invalid`);
    customerId = await createUser(client, "customer", `phase7-customer-${fixtureToken}@example.invalid`);
    otherCustomerId = await createUser(client, "customer", `phase7-other-${fixtureToken}@example.invalid`);

    for (let index = 0; index < 22; index += 1) {
      propertyRows.push(await insertProperty(client, ownerId, admins[0].id, index));
    }
    hiddenProperty = await insertProperty(client, ownerId, admins[0].id, 22);
    propertyRows.push(hiddenProperty);
    await client.query(
      `UPDATE properties
       SET property_status = 'pending', reviewed_by = NULL, reviewed_at = NULL
       WHERE id = $1`,
      [hiddenProperty.id],
    );
    await client.query(
      `INSERT INTO property_images (property_id, image_url, alt_text, display_order, is_primary)
       VALUES ($1, 'https://example.invalid/phase7-primary.jpg', 'Phase 7 primary test image', 0, TRUE)`,
      [propertyRows[2].id],
    );
    await client.query("COMMIT");
    transactionOpen = false;
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  const ownerEmail = `phase7-owner-${fixtureToken}@example.invalid`;
  const customerEmail = `phase7-customer-${fixtureToken}@example.invalid`;
  const otherCustomerEmail = `phase7-other-${fixtureToken}@example.invalid`;
  const owner = await login(ownerEmail, "/api/auth/login", "temporary owner login");
  const customer = await login(customerEmail, "/api/auth/login", "temporary customer login");
  const otherCustomer = await login(otherCustomerEmail, "/api/auth/login", "second temporary customer login");
  const admin = await api("/api/auth/admin/login", {
    method: "POST",
    body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
    expectedStatus: 200,
    label: "configured admin login",
    captureCookie: true,
  });

  const customerPaths = [
    "/api/customer/dashboard",
    "/api/customer/profile",
    "/api/customer/favorites",
    "/api/customer/recently-viewed",
  ];
  for (const path of customerPaths) {
    await api(path, { expectedStatus: 401, label: `anonymous access denied for ${path}` });
    await api(path, { cookie: owner.cookie, expectedStatus: 403, label: `owner access denied for ${path}` });
    await api(path, { cookie: admin.cookie, expectedStatus: 403, label: `admin access denied for ${path}` });
  }

  const profileResponse = await api("/api/customer/profile", { cookie: customer.cookie, label: "customer reads own profile" });
  verify(profileResponse.profile.id === customerId, "profile is derived from the authenticated session");
  verify(
    profileResponse.profile.email === customerEmail
      && !Object.hasOwn(profileResponse.profile, "passwordHash")
      && !Object.hasOwn(profileResponse.profile, "password_hash"),
    "profile exposes safe account fields only",
  );
  const idorProfile = await api(`/api/customer/profile?userId=${otherCustomerId}`, {
    cookie: customer.cookie,
    label: "profile ignores a client-supplied user identifier",
  });
  verify(idorProfile.profile.id === customerId, "profile cannot be switched to another account");

  const updatedProfile = await api("/api/customer/profile", {
    method: "PUT",
    cookie: customer.cookie,
    body: { fullName: "Phase 7 Updated Customer", phone: "+91 9876543210" },
    label: "customer updates permitted profile fields",
  });
  verify(updatedProfile.profile.fullName === "Phase 7 Updated Customer", "profile name is saved");
  verify(updatedProfile.profile.phone === "+91 9876543210" && updatedProfile.profile.email === customerEmail, "phone is saved while email remains unchanged");
  await api("/api/customer/profile", {
    method: "PUT",
    cookie: customer.cookie,
    body: { fullName: "Unauthorized Role Change", role: "admin" },
    expectedStatus: 400,
    label: "profile rejects role mass assignment",
  });
  await api("/api/customer/profile", {
    method: "PUT",
    cookie: customer.cookie,
    body: { fullName: "Unauthorized Status Change", isActive: false },
    expectedStatus: 400,
    label: "profile rejects account status mass assignment",
  });
  await api("/api/customer/profile", {
    method: "PUT",
    cookie: customer.cookie,
    body: { fullName: "Unauthorized Email Change", email: "attacker@example.invalid" },
    expectedStatus: 400,
    label: "profile rejects email mass assignment",
  });
  await api("/api/customer/profile", {
    method: "PUT",
    cookie: customer.cookie,
    body: { fullName: "Invalid Phone", phone: "not a phone" },
    expectedStatus: 400,
    label: "profile validates phone number",
  });
  const { rows: profileRows } = await pool.query(
    "SELECT role, is_active, is_email_verified FROM users WHERE id = $1",
    [customerId],
  );
  verify(profileRows[0].role === "customer" && profileRows[0].is_active && profileRows[0].is_email_verified, "profile changes preserve role and verification status");

  const dashboardBefore = await api("/api/customer/dashboard", { cookie: customer.cookie, label: "customer dashboard loads" });
  verify(dashboardBefore.dashboard.favoriteCount === 0, "dashboard favorite count uses customer data");
  verify(dashboardBefore.dashboard.profile.id === customerId, "dashboard shows the signed-in customer profile");

  const publicProperties = propertyRows.slice(0, 22);
  for (const property of publicProperties.slice(0, 3)) {
    await api(`/api/customer/favorites/${property.id}`, {
      method: "POST",
      cookie: customer.cookie,
      expectedStatus: 201,
      label: "customer saves an eligible property",
    });
  }
  const duplicateFavorite = await api(`/api/customer/favorites/${publicProperties[0].id}`, {
    method: "POST",
    cookie: customer.cookie,
    expectedStatus: 200,
    label: "duplicate favorite is idempotent",
  });
  verify(duplicateFavorite.favorite.isFavorite, "duplicate favorite remains saved");
  const favoriteCheck = await api(`/api/customer/favorites/check/${publicProperties[0].id}`, {
    cookie: customer.cookie,
    label: "customer checks favorite state",
  });
  verify(favoriteCheck.isFavorite, "favorite check reflects saved status");
  await api(`/api/customer/favorites/${hiddenProperty.id}`, {
    method: "POST",
    cookie: customer.cookie,
    expectedStatus: 404,
    label: "customer cannot save a pending property",
  });
  await api("/api/customer/favorites/not-a-uuid", {
    method: "POST",
    cookie: customer.cookie,
    expectedStatus: 400,
    label: "favorite route validates property UUID",
  });

  const firstFavoritePage = await api("/api/customer/favorites?page=1&limit=2", {
    cookie: customer.cookie,
    label: "customer favorites page one loads",
  });
  verify(firstFavoritePage.pagination.total === 3 && firstFavoritePage.pagination.totalPages === 2, "favorites pagination reports total and pages");
  verify(firstFavoritePage.favorites.length === 2, "favorites page respects its limit");
  verify(
    firstFavoritePage.favorites.some((property) => property.primaryImage?.altText === "Phase 7 primary test image"),
    "favorites include primary image metadata",
  );
  verify(
    firstFavoritePage.favorites.every((property) => !Object.hasOwn(property, "ownerId")),
    "favorites omit private owner information",
  );
  const secondFavoritePage = await api("/api/customer/favorites?page=2&limit=2", {
    cookie: customer.cookie,
    label: "customer favorites page two loads",
  });
  verify(secondFavoritePage.favorites.length === 1 && secondFavoritePage.pagination.hasPreviousPage, "favorites pagination returns the remaining property");
  const otherFavorites = await api("/api/customer/favorites", {
    cookie: otherCustomer.cookie,
    label: "another customer lists only their own favorites",
  });
  verify(otherFavorites.pagination.total === 0, "favorite records are isolated by customer session");
  await api("/api/customer/favorites?limit=49", {
    cookie: customer.cookie,
    expectedStatus: 400,
    label: "favorites pagination enforces its maximum",
  });
  await api("/api/customer/favorites?customerId=anything", {
    cookie: customer.cookie,
    expectedStatus: 400,
    label: "favorites rejects customer ID query injection",
  });
  await api(`/api/customer/favorites/${publicProperties[0].id}`, {
    method: "DELETE",
    cookie: customer.cookie,
    label: "customer removes a saved property",
  });
  const removedCheck = await api(`/api/customer/favorites/check/${publicProperties[0].id}`, {
    cookie: customer.cookie,
    label: "customer checks removed favorite",
  });
  verify(!removedCheck.isFavorite, "removed favorite is no longer saved");

  await pool.query(
    "UPDATE properties SET property_status = 'inactive' WHERE id = $1",
    [publicProperties[1].id],
  );
  const filteredFavorites = await api("/api/customer/favorites", {
    cookie: customer.cookie,
    label: "favorites hide no-longer-public listings",
  });
  verify(filteredFavorites.pagination.total === 1, "only currently visible favorites are returned");
  const hiddenFavoriteCheck = await api(`/api/customer/favorites/check/${publicProperties[1].id}`, {
    cookie: customer.cookie,
    label: "favorite status hides an inactive listing",
  });
  verify(!hiddenFavoriteCheck.isFavorite, "inactive listing is not reported as publicly saved");
  await pool.query(
    "UPDATE properties SET property_status = 'approved' WHERE id = $1",
    [publicProperties[1].id],
  );
  const dashboardAfterFavorites = await api("/api/customer/dashboard", {
    cookie: customer.cookie,
    label: "dashboard reflects favorite changes",
  });
  verify(dashboardAfterFavorites.dashboard.favoriteCount === 2, "dashboard count updates after removal");

  const detail = await api(`/api/properties/${publicProperties[0].slug}`, {
    label: "public property detail remains available",
  });
  verify(detail.property.id === publicProperties[0].id, "public detail returns the eligible property");
  await api(`/api/properties/${hiddenProperty.slug}`, {
    expectedStatus: 404,
    label: "pending property detail remains hidden",
  });

  const firstView = await api(`/api/customer/recently-viewed/${publicProperties[0].id}`, {
    method: "POST",
    cookie: customer.cookie,
    label: "customer records an eligible property view",
  });
  await new Promise((resolve) => setTimeout(resolve, 10));
  const repeatedView = await api(`/api/customer/recently-viewed/${publicProperties[0].id}`, {
    method: "POST",
    cookie: customer.cookie,
    label: "repeat view updates the existing activity",
  });
  const duplicateViewRows = await pool.query(
    "SELECT viewed_at FROM customer_recently_viewed WHERE customer_id = $1 AND property_id = $2",
    [customerId, publicProperties[0].id],
  );
  verify(duplicateViewRows.rowCount === 1, "repeated views do not create duplicate history rows");
  verify(new Date(repeatedView.viewedAt) > new Date(firstView.viewedAt), "repeat view updates the viewed timestamp");

  for (const property of publicProperties.slice(1, 21)) {
    await api(`/api/customer/recently-viewed/${property.id}`, {
      method: "POST",
      cookie: customer.cookie,
      label: "customer records another eligible view",
    });
  }
  const cappedHistory = await api("/api/customer/recently-viewed", {
    cookie: customer.cookie,
    label: "customer reads capped recently viewed history",
  });
  verify(cappedHistory.properties.length === 20, "recent history is capped at twenty properties");
  verify(!cappedHistory.properties.some((property) => property.id === publicProperties[0].id), "oldest view is pruned at the history cap");
  await api(`/api/customer/recently-viewed/${publicProperties[0].id}`, {
    method: "POST",
    cookie: customer.cookie,
    label: "viewing an older property returns it to recent history",
  });
  const refreshedHistory = await api("/api/customer/recently-viewed", {
    cookie: customer.cookie,
    label: "recent history reflects the latest view",
  });
  verify(refreshedHistory.properties.length === 20 && refreshedHistory.properties[0].id === publicProperties[0].id, "history is ordered with the latest view first");
  verify(!refreshedHistory.properties.some((property) => property.id === publicProperties[1].id), "history evicts the least recently viewed property");
  verify(
    refreshedHistory.properties.every((property) => !Object.hasOwn(property, "ownerId")),
    "recent history omits private owner information",
  );
  await api(`/api/customer/recently-viewed/${hiddenProperty.id}`, {
    method: "POST",
    cookie: customer.cookie,
    expectedStatus: 404,
    label: "customer cannot track a pending property",
  });
  const otherHistory = await api("/api/customer/recently-viewed", {
    cookie: otherCustomer.cookie,
    label: "another customer reads isolated recent history",
  });
  verify(otherHistory.properties.length === 0, "recent history is isolated by customer session");

  const dashboardWithHistory = await api("/api/customer/dashboard", {
    cookie: customer.cookie,
    label: "dashboard loads recent activity",
  });
  verify(
    dashboardWithHistory.dashboard.recentlyViewed.length === 4
      && dashboardWithHistory.dashboard.recentlyViewed[0].id === publicProperties[0].id,
    "dashboard shows the latest real property activity",
  );
}

try {
  await run();
} catch (error) {
  testFailure = error;
} finally {
  const apiBase = process.env.PROPERTYHUB_API_URL || `http://localhost:${Number(process.env.PORT) || 5000}`;
  for (const cookie of sessionCookies) {
    try {
      await fetch(`${apiBase}/api/auth/logout`, {
        method: "POST",
        headers: { Cookie: cookie, Origin: origin },
      });
    } catch (error) {
      console.error(`Session cleanup request failed: ${error.message}`);
    }
  }

  if (fixtureUserIds.length > 0) {
    const cleanupClient = await pool.connect();
    try {
      await cleanupClient.query("BEGIN");
      await cleanupClient.query("DELETE FROM properties WHERE owner_id = $1", [ownerId]);
      await cleanupClient.query("DELETE FROM sessions WHERE sess ->> 'userId' = ANY($1::text[])", [fixtureUserIds]);
      await cleanupClient.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [fixtureUserIds]);
      await cleanupClient.query("COMMIT");
      const { rowCount } = await cleanupClient.query(
        "SELECT id FROM users WHERE id = ANY($1::uuid[])",
        [fixtureUserIds],
      );
      if (rowCount !== 0) throw new Error("Temporary fixture cleanup could not be verified.");
    } catch (error) {
      try {
        await cleanupClient.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(`Fixture cleanup rollback failed: ${rollbackError.message}`);
      }
      testFailure ??= new Error("Phase 7 verification cleanup failed.");
      console.error(`Temporary Phase 7 fixture cleanup failed: ${error.message}`);
    } finally {
      cleanupClient.release();
    }
  }

  await pool.end();
}

if (testFailure) {
  console.error(testFailure.message);
  process.exitCode = 1;
} else {
  console.log("Phase 7 customer API verification passed; temporary accounts, sessions, and properties were removed.");
}
