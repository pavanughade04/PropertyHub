import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { pool } from "../config/db.js";

const apiBaseUrl = process.env.PROPERTYHUB_API_URL || `http://localhost:${Number(process.env.PORT) || 5000}`;
const origin = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;
const fixtureUserIds = [];
const sessionCookies = [];
let testFailure;
let locationFixture;
let fixtureLocalityName;

function verify(condition, label) {
  if (!condition) throw new Error(`Phase 5 verification failed: ${label}.`);
  console.log(`PASS ${label}`);
}

async function createFixture(role) {
  const id = randomUUID();
  const email = `phase5-${randomUUID()}@example.invalid`;
  const password = randomBytes(32).toString("base64url");
  const hash = await bcrypt.hash(password, 12);
  const { rows } = await pool.query(
    `INSERT INTO users (id, full_name, email, password_hash, role, is_active, is_email_verified)
     VALUES ($1, $2, $3, $4, $5, TRUE, TRUE)
     RETURNING id`,
    [id, `Phase 5 Temporary ${role}`, email, hash, role],
  );
  fixtureUserIds.push(rows[0].id);

  const { cookie } = await api("/api/auth/login", {
    method: "POST",
    body: { email, password },
    expectedStatus: 200,
    label: `${role} verification account login`,
    captureCookie: true,
  });
  sessionCookies.push(cookie);
  return { id: rows[0].id, cookie };
}

async function api(path, { method = "GET", cookie, body, expectedStatus = 200, label = path, captureCookie = false } = {}) {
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
    throw new Error(`Phase 5 verification failed: ${label} returned invalid JSON.`);
  }
  verify(response.status === expectedStatus, `${label} (HTTP ${expectedStatus})`);
  if (captureCookie) {
    const setCookie = response.headers.get("set-cookie");
    if (!setCookie) throw new Error(`Phase 5 verification failed: ${label} did not create a session.`);
    return { payload, cookie: setCookie.split(";")[0] };
  }
  return payload;
}

function propertyPayload(title, amenities, { useLocationIds = false, locality = null } = {}) {
  return {
    title,
    description: "Temporary Phase 5 verification listing.",
    propertyPurpose: "sale",
    propertyType: "apartment",
    price: "100000.00",
    bedrooms: 2,
    bathrooms: 1.5,
    balconies: 1,
    area: "1000.00",
    areaUnit: "sqft",
    furnishingStatus: "semi_furnished",
    parkingSpaces: 1,
    floorNumber: 2,
    totalFloors: 5,
    address: "Temporary verification address",
    locality,
    city: "Pune",
    district: "Pune",
    state: "Maharashtra",
    ...(useLocationIds ? {
      stateId: locationFixture.stateId,
      districtId: locationFixture.districtId,
      cityId: locationFixture.cityId,
    } : {}),
    postalCode: "411001",
    latitude: 18.5204,
    longitude: 73.8567,
    amenities,
  };
}

async function run() {
  if (!process.env.SESSION_SECRET || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    throw new Error("Phase 5 verification needs the configured session secret and admin credentials.");
  }

  const { rows: amenityRows } = await pool.query("SELECT id FROM amenities ORDER BY name LIMIT 1");
  const amenityIds = amenityRows.map((row) => row.id);
  const { rows: locationRows } = await pool.query(
    `SELECT state.id AS "stateId", district.id AS "districtId",
            city.id AS "cityId"
     FROM location_cities city
     JOIN location_states state ON state.id = city.state_id
     JOIN location_districts district ON district.id = city.district_id
     WHERE state.name = 'Maharashtra'
       AND district.name = 'Pune'
       AND city.normalized_name = 'pune'`,
  );
  verify(locationRows.length === 1, "normalized Pune location fixture is unique");
  locationFixture = locationRows[0];
  const { rows: otherDistricts } = await pool.query(
    `SELECT id FROM location_districts
     WHERE state_id <> $1
     ORDER BY id
     LIMIT 1`,
    [locationFixture.stateId],
  );
  verify(Boolean(otherDistricts[0]), "mismatched district fixture is available");
  const owner = await createFixture("owner");
  const otherOwner = await createFixture("owner");
  const customer = await createFixture("customer");

  const { payload: adminPayload, cookie: adminCookie } = await api("/api/auth/admin/login", {
    method: "POST",
    body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
    expectedStatus: 200,
    label: "configured admin login",
    captureCookie: true,
  });
  verify(Boolean(adminPayload.user?.id), "admin login returns account");
  sessionCookies.push(adminCookie);

  await api("/api/owner/properties", { expectedStatus: 401, label: "unauthenticated owner access denied" });
  await api("/api/admin/properties/pending", { expectedStatus: 401, label: "unauthenticated admin access denied" });
  await api("/api/auth/me", { cookie: owner.cookie, label: "owner session resolves" });
  await api("/api/auth/me", { cookie: customer.cookie, label: "customer session resolves" });
  await api("/api/auth/me", { cookie: adminCookie, label: "admin session resolves" });
  await api("/api/owner/properties", { cookie: customer.cookie, expectedStatus: 403, label: "customer blocked from owner APIs" });
  await api("/api/admin/properties/pending", { cookie: customer.cookie, expectedStatus: 403, label: "customer blocked from admin APIs" });
  await api("/api/owner/properties", { cookie: otherOwner.cookie, label: "second owner session resolves" });

  const invalid = propertyPayload("Phase 5 invalid verification", amenityIds);
  invalid.price = "-1";
  await api("/api/owner/properties", {
    method: "POST",
    cookie: owner.cookie,
    body: invalid,
    expectedStatus: 400,
    label: "negative property price rejected",
  });
  const invalidLocation = propertyPayload("Phase 5 invalid location", amenityIds, { useLocationIds: true });
  invalidLocation.districtId = otherDistricts[0].id;
  const invalidLocationResponse = await api("/api/owner/properties", {
    method: "POST",
    cookie: owner.cookie,
    body: invalidLocation,
    expectedStatus: 400,
    label: "city and district from different states rejected",
  });
  verify(invalidLocationResponse.error?.code === "INVALID_LOCATION", "location mismatch has an explicit error");

  const suffix = randomUUID().slice(0, 8);
  const first = await api("/api/owner/properties", {
    method: "POST",
    cookie: owner.cookie,
    body: propertyPayload(`Phase 5 verification ${suffix} A`, amenityIds),
    expectedStatus: 201,
    label: "owner creates a pending property",
  });
  const firstProperty = first.property;
  const second = await api("/api/owner/properties", {
    method: "POST",
    cookie: owner.cookie,
    body: propertyPayload(`Phase 5 verification ${suffix} B`, amenityIds, {
      useLocationIds: true,
      locality: `Phase5 test locality ${suffix}`,
    }),
    expectedStatus: 201,
    label: "owner creates another pending property",
  });
  const secondProperty = second.property;
  verify(firstProperty.propertyStatus === "pending" && secondProperty.propertyStatus === "pending", "new listings require review");
  fixtureLocalityName = secondProperty.locality;
  verify(
    secondProperty.stateId === locationFixture.stateId
      && secondProperty.districtId === locationFixture.districtId
      && secondProperty.cityId === locationFixture.cityId
      && secondProperty.localityId
      && secondProperty.locality === fixtureLocalityName,
    "owner property stores validated hierarchy and a manually entered locality",
  );

  const ownList = await api("/api/owner/properties", { cookie: owner.cookie, label: "owner lists properties" });
  verify(ownList.properties.some((property) => property.id === firstProperty.id), "owner sees own property");
  await api(`/api/owner/properties/${firstProperty.id}`, { cookie: otherOwner.cookie, expectedStatus: 404, label: "other owner cannot view property" });
  await api(`/api/owner/properties/${secondProperty.id}`, {
    method: "PUT",
    cookie: otherOwner.cookie,
    body: propertyPayload("Unauthorized update attempt", amenityIds),
    expectedStatus: 404,
    label: "other owner cannot update property",
  });
  await api(`/api/owner/properties/${secondProperty.id}`, {
    method: "DELETE",
    cookie: otherOwner.cookie,
    expectedStatus: 404,
    label: "other owner cannot delete property",
  });
  if (amenityIds.length) {
    verify(firstProperty.amenities.some((amenity) => amenity.id === amenityIds[0]), "property amenity relation saved");
  }

  const imageOne = await api(`/api/owner/properties/${secondProperty.id}/images`, {
    method: "POST",
    cookie: owner.cookie,
    body: { imageUrl: "https://example.com/propertyhub-phase5-test-a.jpg", isPrimary: true },
    expectedStatus: 201,
    label: "owner adds HTTPS image metadata",
  });
  const imageTwo = await api(`/api/owner/properties/${secondProperty.id}/images`, {
    method: "POST",
    cookie: owner.cookie,
    body: { imageUrl: "https://example.com/propertyhub-phase5-test-b.jpg", isPrimary: true },
    expectedStatus: 201,
    label: "owner adds a second image and primary selection",
  });
  const imageState = await api(`/api/owner/properties/${secondProperty.id}`, { cookie: owner.cookie, label: "owner reads image relations" });
  verify(imageState.property.images.length === 2 && imageState.property.images.filter((image) => image.isPrimary).length === 1, "property has one primary image");
  await api(`/api/owner/properties/${secondProperty.id}/images/${imageOne.image.id}/primary`, {
    method: "PATCH",
    cookie: owner.cookie,
    expectedStatus: 200,
    label: "owner changes the primary image",
  });
  await api(`/api/owner/properties/${secondProperty.id}/images/${imageTwo.image.id}`, {
    method: "DELETE",
    cookie: owner.cookie,
    expectedStatus: 200,
    label: "owner removes image metadata",
  });
  const remainingImage = await api(`/api/owner/properties/${secondProperty.id}`, { cookie: owner.cookie, label: "owner reads remaining image" });
  verify(remainingImage.property.images.length === 1 && remainingImage.property.images[0].isPrimary, "primary image is preserved after deletion");

  const updated = await api(`/api/owner/properties/${firstProperty.id}`, {
    method: "PUT",
    cookie: owner.cookie,
    body: propertyPayload(`Phase 5 verification ${suffix} A updated`, amenityIds),
    label: "owner updates own property",
  });
  verify(updated.property.propertyStatus === "pending" && updated.property.reviewedBy === null, "owner edit clears review and returns listing to pending");
  await api(`/api/properties/${updated.property.slug}`, { expectedStatus: 404, label: "pending property is not publicly visible" });

  const pending = await api("/api/admin/properties/pending", { cookie: adminCookie, label: "admin lists pending properties" });
  verify(pending.properties.some((property) => property.id === firstProperty.id), "admin sees pending property");
  await api(`/api/admin/properties/${firstProperty.id}/reject`, {
    method: "PATCH",
    cookie: adminCookie,
    body: {},
    expectedStatus: 400,
    label: "admin rejection requires a reason",
  });
  const rejected = await api(`/api/admin/properties/${firstProperty.id}/reject`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { reason: "Verification rejection reason." },
    label: "admin rejects with reason",
  });
  verify(rejected.property.propertyStatus === "rejected" && Boolean(rejected.property.reviewedAt), "admin review metadata is saved");
  await api(`/api/properties/${rejected.property.slug}`, { expectedStatus: 404, label: "rejected property is not publicly visible" });

  const approved = await api(`/api/admin/properties/${secondProperty.id}/approve`, {
    method: "PATCH",
    cookie: adminCookie,
    label: "admin approves pending property",
  });
  verify(approved.property.propertyStatus === "approved", "admin approval status saved");
  const publicDetail = await api(`/api/properties/${approved.property.slug}`, { label: "approved property is publicly visible" });
  verify(
    !Object.hasOwn(publicDetail.property, "ownerId")
      && !Object.hasOwn(publicDetail.property, "reviewedBy")
      && !Object.hasOwn(publicDetail.property, "rejectionReason")
      && publicDetail.property.images.every((image) => !Object.hasOwn(image, "cloudinaryPublicId"))
      && publicDetail.property.owner?.fullName,
    "public property response omits private account, review, and provider fields",
  );

  const resubmitted = await api(`/api/owner/properties/${secondProperty.id}`, {
    method: "PUT",
    cookie: owner.cookie,
    body: propertyPayload(`Phase 5 verification ${suffix} B updated`, amenityIds),
    label: "owner edits approved property",
  });
  verify(resubmitted.property.propertyStatus === "pending", "approved listing changes return to pending");
  await api(`/api/properties/${resubmitted.property.slug}`, { expectedStatus: 404, label: "edited pending property is hidden publicly" });
  await api(`/api/admin/properties/${secondProperty.id}/approve`, {
    method: "PATCH",
    cookie: adminCookie,
    label: "admin re-approves edited property",
  });
  await api(`/api/admin/properties/${secondProperty.id}/approve`, {
    method: "PATCH",
    cookie: adminCookie,
    expectedStatus: 409,
    label: "admin cannot re-review a non-pending property",
  });
  await api(`/api/owner/properties/${firstProperty.id}`, {
    method: "DELETE",
    cookie: owner.cookie,
    label: "owner deletes own property",
  });
  const deletedRows = await pool.query("SELECT id FROM properties WHERE id = $1", [firstProperty.id]);
  verify(deletedRows.rowCount === 0, "property deletion removes property record");
}

try {
  await run();
} catch (error) {
  testFailure = error;
} finally {
  for (const cookie of sessionCookies) {
    try {
      await fetch(`${apiBaseUrl}/api/auth/logout`, {
        method: "POST",
        headers: { Cookie: cookie, Origin: origin },
      });
    } catch {
      // The database cleanup below also removes the test sessions.
    }
  }

  if (fixtureUserIds.length > 0) {
    try {
      const fixtureIds = fixtureUserIds;
      await pool.query("DELETE FROM properties WHERE owner_id = ANY($1::uuid[])", [fixtureIds]);
      if (fixtureLocalityName && locationFixture) {
        await pool.query(
          `DELETE FROM location_localities locality
           WHERE locality.city_id = $1
             AND locality.name = $2
             AND locality.source = 'owner'
             AND NOT EXISTS (
               SELECT 1 FROM properties property
               WHERE property.location_locality_id = locality.id
             )`,
          [locationFixture.cityId, fixtureLocalityName],
        );
      }
      await pool.query("DELETE FROM sessions WHERE sess ->> 'userId' = ANY($1::text[])", [fixtureIds]);
      await pool.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [fixtureIds]);
      const { rowCount } = await pool.query("SELECT id FROM users WHERE id = ANY($1::uuid[])", [fixtureIds]);
      if (rowCount !== 0) throw new Error("Temporary fixture cleanup could not be verified.");
    } catch (error) {
      testFailure ??= new Error("Phase 5 verification cleanup failed.");
      console.error("Temporary test fixture cleanup failed.");
    }
  }
  await pool.end();
}

if (testFailure) {
  console.error(testFailure.message);
  process.exitCode = 1;
} else {
  console.log("Phase 5 API verification passed; temporary test accounts, sessions, and properties were removed.");
}
