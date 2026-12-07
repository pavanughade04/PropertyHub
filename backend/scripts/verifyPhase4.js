import "../config/env.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool } from "../config/db.js";

const requiredTables = [
  "properties",
  "property_images",
  "amenities",
  "property_amenities",
  "favorites",
];
const requiredForeignKeys = [
  "properties_owner_role_fk",
  "properties_reviewed_by_admin_fk",
  "property_images_property_id_fkey",
  "property_amenities_property_id_fkey",
  "property_amenities_amenity_id_fkey",
  "favorites_user_id_fkey",
  "favorites_property_id_fkey",
];
const requiredIndexes = [
  "users_id_role_unique_idx",
  "properties_slug_unique_idx",
  "properties_owner_id_idx",
  "properties_status_idx",
  "properties_purpose_idx",
  "properties_type_idx",
  "properties_city_idx",
  "properties_state_idx",
  "properties_price_idx",
  "properties_bedrooms_idx",
  "properties_created_at_idx",
  "properties_marketplace_filter_idx",
  "property_images_property_order_idx",
  "property_images_one_primary_idx",
  "amenities_slug_unique_idx",
  "property_amenities_amenity_id_idx",
  "favorites_user_property_unique",
  "favorites_property_id_idx",
];
const seedSlugs = [
  "parking",
  "lift",
  "swimming-pool",
  "gym",
  "security",
  "garden",
  "power-backup",
  "clubhouse",
  "water-supply",
];

const client = await pool.connect();
let transactionStarted = false;

async function expectConstraintFailure(name, sql, values, expectedCode) {
  await client.query("SAVEPOINT phase4_constraint_test");
  let caughtError;

  try {
    await client.query(sql, values);
  } catch (error) {
    caughtError = error;
  }

  await client.query("ROLLBACK TO SAVEPOINT phase4_constraint_test");
  await client.query("RELEASE SAVEPOINT phase4_constraint_test");
  assert.equal(caughtError?.code, expectedCode, `${name} constraint did not reject invalid data`);
}

async function insertProperty({
  ownerId,
  slug,
  price = 100000,
  area = 600,
  purpose = "sale",
  status = "pending",
  reviewerId = null,
}) {
  const { rows } = await client.query(
    `INSERT INTO properties (
       owner_id, title, slug, property_purpose, property_type, price,
       area, area_unit, address, city, state, property_status, reviewed_by, reviewed_at
     )
     VALUES (
       $1, 'Verification Property', $2, $3, 'apartment', $4,
       $5, 'sqft', 'Verification Address', 'Pune', 'Maharashtra', $6, $7,
       CASE WHEN $7::uuid IS NULL THEN NULL ELSE NOW() END
     )
     RETURNING id`,
    [ownerId, slug, purpose, price, area, status, reviewerId],
  );
  return rows[0].id;
}

try {
  const { rows: migrationRows } = await client.query(
    "SELECT 1 FROM schema_migrations WHERE name = '002_property_marketplace.sql'",
  );
  assert.equal(migrationRows.length, 1, "Phase 4 migration is not recorded");

  const { rows: tableRows } = await client.query(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'`,
  );
  const tableNames = new Set(tableRows.map((row) => row.table_name));
  assert.deepEqual(requiredTables.filter((name) => !tableNames.has(name)), [], "Phase 4 tables are missing");
  assert.ok(tableNames.has("users") && tableNames.has("sessions") && tableNames.has("password_reset_tokens"),
    "Authentication tables are missing");

  const { rows: foreignKeyRows } = await client.query(
    `SELECT conname
     FROM pg_constraint
     WHERE contype = 'f' AND connamespace = current_schema()::regnamespace`,
  );
  const foreignKeyNames = new Set(foreignKeyRows.map((row) => row.conname));
  assert.deepEqual(
    requiredForeignKeys.filter((name) => !foreignKeyNames.has(name)),
    [],
    "Required Phase 4 foreign keys are missing",
  );

  const { rows: indexRows } = await client.query(
    "SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()",
  );
  const indexNames = new Set(indexRows.map((row) => row.indexname));
  assert.deepEqual(requiredIndexes.filter((name) => !indexNames.has(name)), [], "Required Phase 4 indexes are missing");

  const { rows: amenitiesRows } = await client.query(
    "SELECT slug FROM amenities WHERE slug = ANY($1::text[])",
    [seedSlugs],
  );
  assert.equal(amenitiesRows.length, seedSlugs.length, "Common amenities have not been seeded");

  const { rows: admins } = await client.query(
    "SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE LIMIT 1",
  );
  assert.ok(admins[0], "An active admin account is required for Phase 4 relationship checks");

  const verificationId = randomUUID();
  await client.query("BEGIN");
  transactionStarted = true;

  const { rows: ownerRows } = await client.query(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, 'owner')
     RETURNING id`,
    ["Phase 4 Verification Owner", `phase4-owner-${verificationId}@example.invalid`, "temporary-verification-hash"],
  );
  const { rows: customerRows } = await client.query(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, 'customer')
     RETURNING id`,
    ["Phase 4 Verification Customer", `phase4-customer-${verificationId}@example.invalid`, "temporary-verification-hash"],
  );

  const ownerId = ownerRows[0].id;
  const customerId = customerRows[0].id;
  const adminId = admins[0].id;
  const slug = `phase4-verification-${verificationId}`;
  const propertyId = await insertProperty({
    ownerId,
    slug,
    status: "approved",
    reviewerId: adminId,
  });

  await expectConstraintFailure(
    "owner role",
    `INSERT INTO properties (owner_id, title, slug, property_purpose, property_type, price, area, area_unit, address, city, state)
     VALUES ($1, 'Verification Property', $2, 'sale', 'house', 100000, 500, 'sqft', 'Verification Address', 'Pune', 'Maharashtra')`,
    [customerId, `${slug}-wrong-owner`],
    "23503",
  );
  await expectConstraintFailure(
    "reviewer role",
    `INSERT INTO properties (owner_id, title, slug, property_purpose, property_type, price, area, area_unit, address, city, state, reviewed_by, reviewed_at)
     VALUES ($1, 'Verification Property', $2, 'sale', 'house', 100000, 500, 'sqft', 'Verification Address', 'Pune', 'Maharashtra', $3, NOW())`,
    [ownerId, `${slug}-wrong-reviewer`, customerId],
    "23503",
  );
  await expectConstraintFailure(
    "unique slug",
    `INSERT INTO properties (owner_id, title, slug, property_purpose, property_type, price, area, area_unit, address, city, state)
     VALUES ($1, 'Duplicate Slug', $2, 'sale', 'house', 100000, 500, 'sqft', 'Verification Address', 'Pune', 'Maharashtra')`,
    [ownerId, slug],
    "23505",
  );
  await expectConstraintFailure(
    "negative price",
    `INSERT INTO properties (owner_id, title, slug, property_purpose, property_type, price, area, area_unit, address, city, state)
     VALUES ($1, 'Invalid Price', $2, 'sale', 'house', -1, 500, 'sqft', 'Verification Address', 'Pune', 'Maharashtra')`,
    [ownerId, `${slug}-negative-price`],
    "23514",
  );
  await expectConstraintFailure(
    "non-positive area",
    `INSERT INTO properties (owner_id, title, slug, property_purpose, property_type, price, area, area_unit, address, city, state)
     VALUES ($1, 'Invalid Area', $2, 'sale', 'house', 100000, 0, 'sqft', 'Verification Address', 'Pune', 'Maharashtra')`,
    [ownerId, `${slug}-zero-area`],
    "23514",
  );
  await expectConstraintFailure(
    "negative bedroom count",
    `INSERT INTO properties (owner_id, title, slug, property_purpose, property_type, price, bedrooms, area, area_unit, address, city, state)
     VALUES ($1, 'Invalid Bedrooms', $2, 'sale', 'house', 100000, -1, 500, 'sqft', 'Verification Address', 'Pune', 'Maharashtra')`,
    [ownerId, `${slug}-negative-bedrooms`],
    "23514",
  );
  await expectConstraintFailure(
    "invalid latitude",
    `INSERT INTO properties (owner_id, title, slug, property_purpose, property_type, price, area, area_unit, address, city, state, latitude)
     VALUES ($1, 'Invalid Latitude', $2, 'sale', 'house', 100000, 500, 'sqft', 'Verification Address', 'Pune', 'Maharashtra', 91)`,
    [ownerId, `${slug}-invalid-latitude`],
    "23514",
  );
  await expectConstraintFailure(
    "invalid property purpose",
    `INSERT INTO properties (owner_id, title, slug, property_purpose, property_type, price, area, area_unit, address, city, state)
     VALUES ($1, 'Invalid Purpose', $2, 'lease', 'house', 100000, 500, 'sqft', 'Verification Address', 'Pune', 'Maharashtra')`,
    [ownerId, `${slug}-invalid-purpose`],
    "23514",
  );
  await expectConstraintFailure(
    "invalid property status",
    `INSERT INTO properties (owner_id, title, slug, property_purpose, property_type, price, area, area_unit, address, city, state, property_status)
     VALUES ($1, 'Invalid Status', $2, 'sale', 'house', 100000, 500, 'sqft', 'Verification Address', 'Pune', 'Maharashtra', 'published')`,
    [ownerId, `${slug}-invalid-status`],
    "23514",
  );

  const { rows: amenityRows } = await client.query(
    "SELECT id FROM amenities WHERE slug = 'parking'",
  );
  const amenityId = amenityRows[0].id;
  await client.query(
    "INSERT INTO property_amenities (property_id, amenity_id) VALUES ($1, $2)",
    [propertyId, amenityId],
  );
  await expectConstraintFailure(
    "duplicate property amenity",
    "INSERT INTO property_amenities (property_id, amenity_id) VALUES ($1, $2)",
    [propertyId, amenityId],
    "23505",
  );

  await client.query(
    `INSERT INTO property_images (property_id, image_url, is_primary)
     VALUES ($1, 'https://example.invalid/verification-image', TRUE)`,
    [propertyId],
  );
  await client.query(
    `INSERT INTO property_images (property_id, image_url, display_order)
     VALUES ($1, 'https://example.invalid/verification-image-2', 1)`,
    [propertyId],
  );
  await expectConstraintFailure(
    "one primary image per property",
    `INSERT INTO property_images (property_id, image_url, is_primary)
     VALUES ($1, 'https://example.invalid/verification-image-3', TRUE)`,
    [propertyId],
    "23505",
  );

  await client.query(
    "INSERT INTO favorites (user_id, property_id) VALUES ($1, $2)",
    [customerId, propertyId],
  );
  await expectConstraintFailure(
    "duplicate favorite",
    "INSERT INTO favorites (user_id, property_id) VALUES ($1, $2)",
    [customerId, propertyId],
    "23505",
  );

  await client.query("ROLLBACK");
  transactionStarted = false;
  console.log("Phase 4 schema, foreign keys, indexes, seed data, and rollback-based relationship/constraint checks passed.");
} catch (error) {
  if (transactionStarted) await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
