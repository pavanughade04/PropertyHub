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
const propertyIds = [];
let firstOwnerId;
let secondOwnerId;
let customerId;

function verify(condition, label) {
  if (!condition) throw new Error(`Phase 8 verification failed: ${label}.`);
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
    throw new Error(`Phase 8 verification failed: ${label} returned invalid JSON.`);
  }
  verify(response.status === expectedStatus, `${label} (HTTP ${expectedStatus})`);
  if (captureCookie) {
    const setCookie = response.headers.get("set-cookie");
    if (!setCookie) throw new Error(`Phase 8 verification failed: ${label} did not create a session.`);
    const sessionCookie = setCookie.split(";")[0];
    sessionCookies.push(sessionCookie);
    return { payload, cookie: sessionCookie };
  }
  return payload;
}

async function createUser(role, email, fullName) {
  const { rows } = await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role, is_active, is_email_verified)
     VALUES ($1, $2, $3, $4, TRUE, TRUE)
     RETURNING id`,
    [fullName, email, passwordHash, role],
  );
  fixtureUserIds.push(rows[0].id);
  return rows[0].id;
}

async function createProperty(ownerId, adminId, suffix, purpose, status) {
  const approved = ["approved", "active", "inactive", "sold", "rented"].includes(status);
  const { rows } = await pool.query(
    `INSERT INTO properties (
       owner_id, title, slug, description, property_purpose, property_type,
       price, area, area_unit, address, city, state, property_status,
       reviewed_by, reviewed_at
     )
     VALUES ($1, $2, $3, $4, $5, 'apartment', 5000000, 900, 'sqft',
       'Phase 8 temporary address', 'Pune', 'Maharashtra', $6, $7,
       CASE WHEN $7::uuid IS NULL THEN NULL ELSE NOW() END)
     RETURNING id, slug`,
    [
      ownerId,
      `Phase8 ${fixtureToken.slice(0, 8)} ${suffix}`,
      `phase8-${fixtureToken}-${suffix}`,
      `Temporary Phase 8 verification property ${fixtureToken}.`,
      purpose,
      status,
      approved ? adminId : null,
    ],
  );
  propertyIds.push(rows[0].id);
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
    throw new Error("Phase 8 verification requires the configured admin credentials.");
  }
  try {
  const { rows: admins } = await pool.query(
    "SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE LIMIT 1",
  );
  verify(Boolean(admins[0]), "active admin available for property fixtures");

  const ownerEmail = `phase8-owner-${fixtureToken}@example.invalid`;
  const secondOwnerEmail = `phase8-other-owner-${fixtureToken}@example.invalid`;
  const customerEmail = `phase8-customer-${fixtureToken}@example.invalid`;
  const ownerName = `Phase 8 Owner ${fixtureToken.slice(0, 8)}`;
  const customerName = `Phase 8 Customer ${fixtureToken.slice(0, 8)}`;
  firstOwnerId = await createUser("owner", ownerEmail, ownerName);
  secondOwnerId = await createUser("owner", secondOwnerEmail, `Other ${ownerName}`);
  customerId = await createUser("customer", customerEmail, customerName);

  const saleProperty = await createProperty(firstOwnerId, admins[0].id, "sale", "sale", "approved");
  const rentProperty = await createProperty(firstOwnerId, admins[0].id, "rent", "rent", "approved");
  const pendingProperty = await createProperty(firstOwnerId, admins[0].id, "pending", "sale", "pending");
  const otherOwnerProperty = await createProperty(secondOwnerId, admins[0].id, "other", "sale", "active");

    const owner = await login(ownerEmail, "/api/auth/login", "temporary owner login");
    const otherOwner = await login(secondOwnerEmail, "/api/auth/login", "second owner login");
    const customer = await login(customerEmail, "/api/auth/login", "temporary customer login");
    const admin = await api("/api/auth/admin/login", {
      method: "POST",
      body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
      label: "configured admin login",
      captureCookie: true,
    });

    await api("/api/owner/dashboard", { expectedStatus: 401, label: "anonymous owner dashboard denied" });
    await api("/api/owner/dashboard", { cookie: customer.cookie, expectedStatus: 403, label: "customer owner dashboard denied" });
    await api("/api/owner/dashboard", { cookie: admin.cookie, expectedStatus: 403, label: "admin owner dashboard denied" });
    await api("/api/owner/analytics", { cookie: customer.cookie, expectedStatus: 403, label: "customer owner analytics denied" });
    await api("/api/owner/inquiries", { cookie: admin.cookie, expectedStatus: 403, label: "admin owner inquiries denied" });

    const ownerProfile = await api("/api/owner/profile", { cookie: owner.cookie, label: "owner reads own profile" });
    verify(ownerProfile.profile.id === firstOwnerId && ownerProfile.profile.role === "owner", "owner profile identity is session-bound");
    verify(!Object.hasOwn(ownerProfile.profile, "passwordHash"), "owner profile excludes credentials");
    const updatedProfile = await api("/api/owner/profile", {
      method: "PUT",
      cookie: owner.cookie,
      body: { fullName: `${ownerName} Updated`, phone: "+919876543210" },
      label: "owner updates permitted profile fields",
    });
    verify(updatedProfile.profile.fullName === `${ownerName} Updated`, "owner profile name is saved");
    verify(updatedProfile.profile.email === ownerEmail && updatedProfile.profile.phone === "+919876543210", "owner email is read-only and phone is saved");
    await api("/api/owner/profile", {
      method: "PUT",
      cookie: owner.cookie,
      body: { fullName: ownerName, role: "admin" },
      expectedStatus: 400,
      label: "owner profile rejects role mass assignment",
    });
    await api("/api/owner/profile", {
      method: "PUT",
      cookie: owner.cookie,
      body: { fullName: ownerName, email: "attacker@example.invalid" },
      expectedStatus: 400,
      label: "owner profile rejects email mass assignment",
    });

    const anonymousView = await api(`/api/properties/${saleProperty.id}/views`, {
      method: "POST",
      expectedStatus: 201,
      label: "anonymous browser view creates a privacy-conscious session",
      captureCookie: true,
    });
    verify(anonymousView.payload.recorded === true, "anonymous view is counted once");
    const anonymousRepeat = await api(`/api/properties/${saleProperty.id}/views`, {
      method: "POST",
      cookie: anonymousView.cookie,
      label: "anonymous repeated render is deduplicated",
    });
    verify(anonymousRepeat.recorded === false, "anonymous session cookie deduplicates repeat views");
    const firstView = await api(`/api/properties/${saleProperty.id}/views`, {
      method: "POST",
      cookie: customer.cookie,
      expectedStatus: 201,
      label: "eligible view is recorded",
    });
    verify(firstView.recorded === true, "first session view is counted");
    const repeatedView = await api(`/api/properties/${saleProperty.id}/views`, {
      method: "POST",
      cookie: customer.cookie,
      label: "repeated view request is deduplicated",
    });
    verify(repeatedView.recorded === false, "same-session view is deduplicated for 30 minutes");
    await api(`/api/properties/${pendingProperty.id}/views`, {
      method: "POST",
      cookie: customer.cookie,
      expectedStatus: 404,
      label: "pending property view is not recorded",
    });
    await api("/api/properties/not-a-uuid/views", {
      method: "POST",
      expectedStatus: 400,
      label: "view endpoint validates property UUID",
    });
    const selfView = await api(`/api/properties/${saleProperty.id}/views`, {
      method: "POST",
      cookie: owner.cookie,
      label: "owner self-view is excluded",
    });
    verify(selfView.recorded === false, "owner views of own listings do not count");
    const viewRows = await pool.query(
      "SELECT COUNT(*)::int AS count FROM property_views WHERE property_id = $1",
      [saleProperty.id],
    );
    verify(viewRows.rows[0].count === 2, "view storage contains no duplicate or self-view rows");

    const guestInquiry = await api(`/api/properties/${saleProperty.id}/inquiries`, {
      method: "POST",
      body: {
        name: "Phase 8 Guest",
        email: "guest@example.invalid",
        phone: "+919876543210",
        message: "I would like to know when I can visit this property.",
      },
      expectedStatus: 201,
      label: "guest submits valid inquiry",
    });
    await api(`/api/properties/${saleProperty.id}/inquiries`, {
      method: "POST",
      body: { name: "Bad", email: "not-an-email", message: "Please call." },
      expectedStatus: 400,
      label: "inquiry validates guest email and name",
    });
    await api(`/api/properties/${saleProperty.id}/inquiries`, {
      method: "POST",
      body: { name: "Phase 8 Guest", email: "guest@example.invalid", phone: "bad", message: "Please contact me about the listing." },
      expectedStatus: 400,
      label: "inquiry validates optional phone number",
    });
    await api(`/api/properties/${saleProperty.id}/inquiries`, {
      method: "POST",
      body: { name: "Phase 8 Guest", email: "guest@example.invalid", message: "short" },
      expectedStatus: 400,
      label: "inquiry validates message length",
    });
    await api(`/api/properties/${pendingProperty.id}/inquiries`, {
      method: "POST",
      body: { name: "Phase 8 Guest", email: "guest@example.invalid", message: "Please contact me about the listing." },
      expectedStatus: 404,
      label: "inquiry cannot target a pending property",
    });
    await api(`/api/properties/${saleProperty.id}/inquiries`, {
      method: "POST",
      cookie: owner.cookie,
      body: { name: "Phase 8 Owner", email: ownerEmail, message: "I am contacting myself about my property." },
      expectedStatus: 403,
      label: "owner cannot inquire about own listing",
    });
    await api(`/api/properties/${saleProperty.id}/inquiries`, {
      method: "POST",
      cookie: admin.cookie,
      body: { name: "Admin Guest", email: process.env.ADMIN_EMAIL, message: "Please contact me about this property." },
      expectedStatus: 403,
      label: "admin cannot submit public inquiry",
    });
    await api(`/api/properties/not-a-uuid/inquiries`, {
      method: "POST",
      body: { name: "Phase 8 Guest", email: "guest@example.invalid", message: "Please contact me about the listing." },
      expectedStatus: 400,
      label: "inquiry endpoint validates property UUID",
    });

    const customerInquiry = await api(`/api/properties/${rentProperty.id}/inquiries`, {
      method: "POST",
      cookie: customer.cookie,
      body: {
        name: "Spoofed Customer",
        email: "spoofed@example.invalid",
        message: "Could you share more details about this rental?",
      },
      expectedStatus: 201,
      label: "authenticated customer submits inquiry",
    });
    const otherGuestInquiry = await api(`/api/properties/${otherOwnerProperty.id}/inquiries`, {
      method: "POST",
      body: { name: "Phase 8 Guest", email: "guest@example.invalid", message: "Please contact me about this other listing." },
      expectedStatus: 201,
      label: "guest submits inquiry to another owner's property",
    });

    const ownerInquiries = await api("/api/owner/inquiries", { cookie: owner.cookie, label: "owner lists inquiries" });
    verify(ownerInquiries.pagination.total === 2, "owner inquiry list is scoped to own properties");
    const canonicalCustomer = ownerInquiries.inquiries.find((inquiry) => inquiry.id === customerInquiry.inquiry.id);
    verify(canonicalCustomer?.customerName === customerName && canonicalCustomer?.customerEmail === customerEmail, "authenticated inquiry uses session customer contact");
    verify(!Object.hasOwn(canonicalCustomer, "customerId"), "owner inquiry response omits internal customer ID");
    const filteredInquiries = await api("/api/owner/inquiries?status=new&limit=1", { cookie: owner.cookie, label: "owner filters and paginates inquiries" });
    verify(filteredInquiries.pagination.limit === 1 && filteredInquiries.pagination.total === 2, "inquiry filter and pagination totals are correct");
    await api("/api/owner/inquiries?ownerId=all", {
      cookie: owner.cookie,
      expectedStatus: 400,
      label: "inquiry list rejects owner ID filters",
    });
    const inquiryDetail = await api(`/api/owner/inquiries/${guestInquiry.inquiry.id}`, {
      cookie: owner.cookie,
      label: "owner reads inquiry for own property",
    });
    verify(inquiryDetail.inquiry.customerEmail === "guest@example.invalid", "property owner can see inquiry contact details");
    await api(`/api/owner/inquiries/${guestInquiry.inquiry.id}`, {
      cookie: otherOwner.cookie,
      expectedStatus: 404,
      label: "another owner cannot read inquiry",
    });
    await api(`/api/owner/inquiries/${guestInquiry.inquiry.id}/status`, {
      method: "PATCH",
      cookie: otherOwner.cookie,
      body: { status: "contacted" },
      expectedStatus: 404,
      label: "another owner cannot change inquiry status",
    });
    const updatedInquiry = await api(`/api/owner/inquiries/${guestInquiry.inquiry.id}/status`, {
      method: "PATCH",
      cookie: owner.cookie,
      body: { status: "contacted" },
      label: "owner updates inquiry status",
    });
    verify(updatedInquiry.inquiry.status === "contacted", "inquiry status change is saved");
    await api(`/api/owner/inquiries/${guestInquiry.inquiry.id}/status`, {
      method: "PATCH",
      cookie: owner.cookie,
      body: { status: "approved" },
      expectedStatus: 400,
      label: "inquiry status allowlist is enforced",
    });
    await api(`/api/owner/inquiries/${guestInquiry.inquiry.id}/status`, {
      method: "PATCH",
      cookie: owner.cookie,
      body: { status: "closed", customerId },
      expectedStatus: 400,
      label: "inquiry status update rejects mass assignment",
    });
    const otherOwnerInquiries = await api("/api/owner/inquiries", {
      cookie: otherOwner.cookie,
      label: "second owner lists only their inquiries",
    });
    verify(otherOwnerInquiries.pagination.total === 1 && otherOwnerInquiries.inquiries[0].id === otherGuestInquiry.inquiry.id, "inquiry lists are isolated between owners");

    const beforeUnavailable = await api("/api/owner/dashboard", { cookie: owner.cookie, label: "owner dashboard returns real statistics" });
    verify(beforeUnavailable.dashboard.statistics.totalProperties === 3, "dashboard property totals are owner-scoped");
    verify(beforeUnavailable.dashboard.recentProperties.every((property) => property.id !== otherOwnerProperty.id), "dashboard excludes other owners' listings");
    verify(beforeUnavailable.dashboard.statistics.totalViews === 2, "dashboard reports qualified listing views");
    verify(beforeUnavailable.dashboard.statistics.totalInquiries === 2, "dashboard reports real inquiry totals");
    const analytics = await api("/api/owner/analytics", { cookie: owner.cookie, label: "owner analytics load" });
    verify(analytics.analytics.totalViews === 2 && analytics.analytics.viewsByDay.length === 30, "analytics return owner-scoped totals and a 30-day trend");
    verify(analytics.analytics.properties.every((property) => property.id !== otherOwnerProperty.id), "analytics do not expose another owner's properties");
    verify(!Object.hasOwn(analytics.analytics.properties[0] ?? {}, "viewerHash"), "analytics never expose viewer identities");

    const ownerListings = await api("/api/owner/properties", { cookie: owner.cookie, label: "owner listings include performance and image metadata" });
    verify(ownerListings.properties.length === 3 && ownerListings.properties.every((property) => Number.isInteger(property.viewCount)), "owner listing records include view totals");
    verify(ownerListings.properties.every((property) => property.ownerId === firstOwnerId), "owner listing records remain owner-scoped");

    const inactive = await api(`/api/owner/properties/${saleProperty.id}/availability`, {
      method: "PATCH",
      cookie: owner.cookie,
      body: { status: "inactive" },
      label: "owner deactivates approved listing",
    });
    verify(inactive.property.propertyStatus === "inactive" && inactive.property.reviewedBy === admins[0].id, "availability changes preserve admin review metadata");
    await api(`/api/properties/${saleProperty.slug}`, { expectedStatus: 404, label: "inactive property is hidden publicly" });
    const active = await api(`/api/owner/properties/${saleProperty.id}/availability`, {
      method: "PATCH",
      cookie: owner.cookie,
      body: { status: "active" },
      label: "owner reactivates approved listing",
    });
    verify(active.property.propertyStatus === "active", "approved property can return to active availability");
    await api(`/api/owner/properties/${saleProperty.id}/availability`, {
      method: "PATCH",
      cookie: owner.cookie,
      body: { status: "rented" },
      expectedStatus: 409,
      label: "sale listing cannot be marked rented",
    });
    await api(`/api/owner/properties/${pendingProperty.id}/availability`, {
      method: "PATCH",
      cookie: owner.cookie,
      body: { status: "active" },
      expectedStatus: 409,
      label: "owner cannot bypass pending admin review",
    });
    await api(`/api/owner/properties/${saleProperty.id}/availability`, {
      method: "PATCH",
      cookie: owner.cookie,
      body: { status: "approved", reviewedBy: firstOwnerId },
      expectedStatus: 400,
      label: "availability endpoint rejects review-field mass assignment",
    });
    await api(`/api/owner/properties/${saleProperty.id}/availability`, {
      method: "PATCH",
      cookie: otherOwner.cookie,
      body: { status: "inactive" },
      expectedStatus: 404,
      label: "owner cannot change another owner's availability",
    });
    const sold = await api(`/api/owner/properties/${saleProperty.id}/availability`, {
      method: "PATCH",
      cookie: owner.cookie,
      body: { status: "sold" },
      label: "owner marks sale listing sold",
    });
    verify(sold.property.propertyStatus === "sold", "sale listing status transitions to sold");
    await api(`/api/owner/properties/${saleProperty.id}/availability`, {
      method: "PATCH",
      cookie: owner.cookie,
      body: { status: "active" },
      expectedStatus: 409,
      label: "sold listing cannot be reopened without review",
    });
    const rented = await api(`/api/owner/properties/${rentProperty.id}/availability`, {
      method: "PATCH",
      cookie: owner.cookie,
      body: { status: "rented" },
      label: "owner marks rental listing rented",
    });
    verify(rented.property.propertyStatus === "rented", "rental listing transitions to rented");
    await api(`/api/properties/${saleProperty.slug}`, { expectedStatus: 404, label: "sold listing is not public" });
    await api(`/api/properties/${rentProperty.slug}`, { expectedStatus: 404, label: "rented listing is not public" });
    const search = await api(`/api/properties?q=${encodeURIComponent(fixtureToken)}`, {
      label: "public search excludes finalized listings",
    });
    verify(search.data.properties.every((property) => ![saleProperty.id, rentProperty.id, pendingProperty.id].includes(property.id)), "search excludes sold, rented, and pending fixture listings");
  } finally {
    for (const cookie of sessionCookies) {
      try {
        await fetch(`${apiBaseUrl}/api/auth/logout`, {
          method: "POST",
          headers: { Cookie: cookie, Origin: origin },
        });
      } catch {
        // Cleanup below removes fixture accounts even if logout cannot reach the API.
      }
    }
    if (propertyIds.length > 0) {
      await pool.query("DELETE FROM properties WHERE id = ANY($1::uuid[])", [propertyIds]);
    }
    if (fixtureUserIds.length > 0) {
      await pool.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [fixtureUserIds]);
    }
  }
}

try {
  await run();
  console.log("Phase 8 owner API verification passed; temporary accounts, sessions, and properties were removed.");
} finally {
  await pool.end();
}
