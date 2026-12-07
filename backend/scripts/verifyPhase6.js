import { randomUUID } from "node:crypto";
import { pool } from "../config/db.js";

const apiBaseUrl = process.env.PROPERTYHUB_API_URL || `http://localhost:${Number(process.env.PORT) || 5000}`;
const fixtureId = randomUUID();
const fixtureEmail = `phase6-${fixtureId}@example.invalid`;
let ownerId;
let testFailure;

const records = [
  {
    key: "a",
    title: `Phase6 Home 100%_ Loft ${fixtureId.slice(0, 6)}`,
    description: "A furnished home near Lotus Garden.",
    city: "Pune",
    state: "Maharashtra",
    district: "Pune",
    locality: "Koregaon Park",
    postalCode: "411001",
    purpose: "sale",
    type: "apartment",
    price: 12000000,
    bedrooms: 3,
    bathrooms: 2.5,
    area: 1200,
    areaUnit: "sqft",
    furnishing: "furnished",
    status: "approved",
    amenities: ["parking", "lift"],
    ageHours: 0,
  },
  {
    key: "b",
    title: "Phase6 Coastal Flat",
    description: "A bright home near the coast.",
    city: "Mumbai",
    state: "Maharashtra",
    district: "Mumbai",
    locality: "Bandra West",
    postalCode: "400050",
    purpose: "rent",
    type: "flat",
    price: 30000,
    bedrooms: 2,
    bathrooms: 1,
    area: 900,
    areaUnit: "sqft",
    furnishing: "semi_furnished",
    status: "active",
    amenities: ["parking"],
    ageHours: 1,
  },
  {
    key: "c",
    title: "Phase6 Office Suite",
    description: "Commercial workspace with a flexible floor plan.",
    city: "Hyderabad",
    state: "Telangana",
    district: "Rangareddy",
    locality: "Gachibowli",
    postalCode: "500032",
    purpose: "sale",
    type: "office",
    price: 25000000,
    bedrooms: 0,
    bathrooms: 3,
    area: 120,
    areaUnit: "sqm",
    furnishing: "unfurnished",
    status: "approved",
    amenities: ["gym"],
    ageHours: 2,
  },
  {
    key: "d",
    title: "Phase6 Garden Plot",
    description: "A plot close to a community garden.",
    city: "Nanded",
    state: "Maharashtra",
    district: "Nanded",
    locality: "Vazirabad",
    postalCode: "431601",
    purpose: "sale",
    type: "plot",
    price: 4000000,
    bedrooms: 0,
    bathrooms: 0,
    area: 0.5,
    areaUnit: "acre",
    furnishing: null,
    status: "approved",
    amenities: ["water-supply"],
    ageHours: 3,
  },
  {
    key: "e",
    title: "Phase6 Delhi Apartment",
    description: "A comfortable rental near transit.",
    city: "Delhi",
    state: "Delhi",
    district: "New Delhi",
    locality: "Dwarka",
    postalCode: "110075",
    purpose: "rent",
    type: "apartment",
    price: 45000,
    bedrooms: 2,
    bathrooms: 2,
    area: 80,
    areaUnit: "sqm",
    furnishing: "semi_furnished",
    status: "active",
    amenities: ["lift", "gym"],
    ageHours: 4,
  },
  ...["draft", "pending", "rejected", "inactive", "sold", "rented"].map((status, index) => ({
    key: `hidden-${status}`,
    title: `Phase6 Hidden ${status}`,
    description: "This listing must not appear in public search.",
    city: "Pune",
    state: "Maharashtra",
    district: "Pune",
    locality: "Hidden locality",
    postalCode: "411001",
    purpose: "sale",
    type: "apartment",
    price: 1000000 + index,
    bedrooms: 1,
    bathrooms: 1,
    area: 500,
    areaUnit: "sqft",
    furnishing: "unfurnished",
    status,
    amenities: [],
    ageHours: index + 5,
  })),
];

function verify(condition, label) {
  if (!condition) throw new Error(`Phase 6 verification failed: ${label}.`);
  console.log(`PASS ${label}`);
}

async function insertProperty(client, record, adminId) {
  const { rows: locations } = await client.query(
    `SELECT city.id
     FROM location_cities city
     JOIN location_states state ON state.id = city.state_id
     LEFT JOIN location_districts district ON district.id = city.district_id
     WHERE state.normalized_name = lower(btrim($1))
       AND city.normalized_name = lower(btrim($2))
     ORDER BY CASE WHEN lower(btrim($3)) = district.normalized_name THEN 0 ELSE 1 END,
              city.population DESC
     LIMIT 1`,
    [record.state, record.city, record.district],
  );
  if (!locations[0]) {
    throw new Error(`Phase 6 verification failed: no normalized location for ${record.city}, ${record.state}.`);
  }
  const { rows } = await client.query(
    `INSERT INTO properties (
       owner_id, title, slug, description, property_purpose, property_type,
       price, bedrooms, bathrooms, area, area_unit, furnishing_status,
       address, locality, city, district, state, postal_code, property_status,
       reviewed_by, reviewed_at, created_at, updated_at, location_city_id
     )
     VALUES (
       $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
       'Phase 6 verification address', $13, $14, $15, $16, $17, $18,
       CASE WHEN $18::varchar(16) IN ('approved', 'active', 'rejected') THEN $19::uuid END,
       CASE WHEN $18::varchar(16) IN ('approved', 'active', 'rejected') THEN NOW() END,
       NOW() - ($20 * INTERVAL '1 hour'),
       NOW() - ($20 * INTERVAL '1 hour'),
       $21
     )
     RETURNING id`,
    [
      ownerId,
      `${record.title} ${fixtureId}`,
      `phase6-${record.key}-${fixtureId}`,
      `${record.description} ${fixtureId}`,
      record.purpose,
      record.type,
      record.price,
      record.bedrooms,
      record.bathrooms,
      record.area,
      record.areaUnit,
      record.furnishing,
      record.locality,
      record.city,
      record.district,
      record.state,
      record.postalCode,
      record.status,
      adminId,
      record.ageHours,
      locations[0].id,
    ],
  );
  const propertyId = rows[0].id;
  if (record.amenities.length) {
    await client.query(
      `INSERT INTO property_amenities (property_id, amenity_id)
       SELECT $1, amenity.id
       FROM amenities amenity
       WHERE amenity.slug = ANY($2::text[])`,
      [propertyId, record.amenities],
    );
  }
  if (record.key === "a") {
    await client.query(
      `INSERT INTO property_images (property_id, image_url, alt_text, display_order, is_primary)
       VALUES
         ($1, 'https://example.invalid/phase6-secondary.jpg', 'Secondary image', 0, FALSE),
         ($1, 'https://example.invalid/phase6-primary.jpg', 'Primary search image', 1, TRUE)`,
      [propertyId],
    );
  }
  return propertyId;
}

async function search(params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const item of value) query.append(key, item);
    } else if (value !== undefined && value !== null) {
      query.set(key, String(value));
    }
  }
  const suffix = query.size ? `?${query.toString()}` : "";
  const response = await fetch(`${apiBaseUrl}/api/properties${suffix}`);
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Phase 6 verification failed: search returned invalid JSON.");
  }
  return { status: response.status, payload };
}

function fixtureSearch(params = {}) {
  const q = params.q ? `${params.q} ${fixtureId}` : fixtureId;
  return search({ ...params, q });
}

function ids(result) {
  return result.payload.data.properties.map((property) => property.id);
}

async function expectSearch(params, expectedKeys, label) {
  const result = await fixtureSearch(params);
  verify(result.status === 200 && result.payload.success === true, `${label} returns HTTP 200`);
  const found = ids(result);
  verify(expectedKeys.every((key) => found.includes(propertyIdsByKey[key])), `${label} matches expected records`);
  return result;
}

async function expectSearchIncludes(params, expectedKey, label) {
  const result = await search({ ...params, limit: 48, sort_by: "newest" });
  verify(result.status === 200 && result.payload.success === true, `${label} returns HTTP 200`);
  verify(ids(result).includes(propertyIdsByKey[expectedKey]), `${label} includes the expected record`);
}

const propertyIdsByKey = {};

async function run() {
  const client = await pool.connect();
  let transactionOpen = false;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    const { rows: admins } = await client.query(
      "SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE LIMIT 1",
    );
    verify(Boolean(admins[0]), "active admin available for review fixtures");

    const owner = await client.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ('Phase 6 Verification Owner', $1, 'temporary-search-verification-hash', 'owner')
       RETURNING id`,
      [fixtureEmail],
    );
    ownerId = owner.rows[0].id;
    const { rows: amenities } = await client.query(
      "SELECT slug, id FROM amenities WHERE slug = ANY($1::text[])",
      [["parking", "lift", "gym", "water-supply"]],
    );
    verify(amenities.length === 4, "search amenity fixtures available");
    const { rows: puneLocations } = await client.query(
      `SELECT state.id AS "stateId", district.id AS "districtId",
              city.id AS "cityId"
       FROM location_cities city
       JOIN location_states state ON state.id = city.state_id
       JOIN location_districts district ON district.id = city.district_id
       WHERE state.name = 'Maharashtra'
         AND district.name = 'Pune'
         AND city.normalized_name = 'pune'`,
    );
    verify(puneLocations.length === 1, "normalized Pune search location is unique");

    for (const record of records) {
      propertyIdsByKey[record.key] = await insertProperty(client, record, admins[0].id);
    }
    await client.query("COMMIT");
    transactionOpen = false;

    const all = await fixtureSearch();
    verify(all.status === 200 && all.payload.success === true, "unfiltered public search succeeds");
    verify(all.payload.data.pagination.total === 5 && all.payload.data.properties.length === 5, "unfiltered search includes only five eligible properties");
    verify(new Set(ids(all)).size === ids(all).length, "search returns no duplicate properties");
    verify(all.payload.data.properties[0].primaryImage?.altText === "Primary search image", "search uses the primary image");
    verify(!Object.hasOwn(all.payload.data.properties[0], "ownerId"), "search omits private owner identifiers");

    await expectSearch({ city: "pUn" }, ["a"], "case-insensitive city filter");
    await expectSearch({ state: "telangana" }, ["c"], "state filter");
    await expectSearch({ district: "rang" }, ["c"], "district filter");
    await expectSearch({ locality: "bandra" }, ["b"], "locality filter");
    await expectSearch({ state_id: puneLocations[0].stateId }, ["a", "b", "d"], "normalized state ID filter");
    await expectSearch({ district_id: puneLocations[0].districtId }, ["a"], "normalized district ID filter");
    await expectSearch({ city_id: puneLocations[0].cityId }, ["a"], "normalized city ID filter");
    await expectSearch({
      city_id: puneLocations[0].cityId,
      purpose: "sale",
      type: "apartment",
      min_price: 10000000,
      max_price: 13000000,
      amenities: ["parking", "lift"],
    }, ["a"], "normalized location with combined property filters");
    await expectSearch({ postal_code: "5000" }, ["c"], "postal code filter");
    await expectSearch({ q: "coastal flat" }, ["b"], "title search");
    await expectSearch({ q: "lotus garden." }, ["a"], "description search");
    await expectSearch({ q: `100%_ Loft ${fixtureId.slice(0, 6)}` }, ["a"], "escaped LIKE wildcards");
    await expectSearchIncludes({ q: "Pune" }, "a", "general search by city");
    await expectSearchIncludes({ q: "Maharashtra" }, "a", "general search by state");
    await expectSearchIncludes({ q: "Koregaon Park" }, "a", "general search by locality");
    await expectSearchIncludes({ q: "Rangareddy" }, "c", "general search by district");
    await expectSearchIncludes({ q: "500032" }, "c", "general search by postal code");
    await expectSearch({ purpose: "sale" }, ["a", "c", "d"], "sale purpose filter");
    await expectSearch({ purpose: "rent" }, ["b", "e"], "rent purpose filter");
    await expectSearch({ type: "flat" }, ["b"], "property type filter");
    await expectSearch({ type: "Plots & Land" }, ["d"], "legacy property type URL");
    await expectSearch({ min_price: 4000000, max_price: 12000000 }, ["a", "d"], "price range filter");
    await expectSearch({ bedrooms: 2 }, ["b", "e"], "exact bedroom filter");
    await expectSearch({ bathrooms: 3 }, ["c"], "minimum bathroom filter");
    await expectSearch({ min_area: 100, max_area: 150, area_unit: "sqm" }, ["c"], "area range and unit filter");
    await expectSearch({ furnishing_status: "furnished" }, ["a"], "furnishing filter");
    const amenityResults = await expectSearch({ amenities: ["parking", "lift"] }, ["a"], "combined amenity filter");
    verify(amenityResults.payload.data.pagination.total === 1, "amenity filtering does not duplicate properties");
    await expectSearch({
      city: "pune",
      purpose: "sale",
      type: "apartment",
      min_price: 10000000,
      max_price: 13000000,
      bedrooms: 3,
      bathrooms: 2,
      min_area: 1000,
      max_area: 1300,
      area_unit: "sqft",
      furnishing_status: "furnished",
      amenities: ["parking", "lift"],
    }, ["a"], "combined filters");

    const expectedSorts = {
      newest: ["a", "b", "c", "d", "e"],
      oldest: ["e", "d", "c", "b", "a"],
      price_low_to_high: ["b", "e", "d", "a", "c"],
      price_high_to_low: ["c", "a", "d", "e", "b"],
      area_low_to_high: ["d", "e", "c", "b", "a"],
      area_high_to_low: ["a", "b", "c", "e", "d"],
    };
    for (const [sortBy, expectedKeys] of Object.entries(expectedSorts)) {
      const sorted = await fixtureSearch({ sort_by: sortBy });
      verify(sorted.status === 200, `${sortBy} sorting returns HTTP 200`);
      verify(ids(sorted).join(",") === expectedKeys.map((key) => propertyIdsByKey[key]).join(","), `${sortBy} sort order is stable and correct`);
    }
    const explicitOrder = await fixtureSearch({ sort_by: "price", sort_order: "asc" });
    verify(ids(explicitOrder).join(",") === expectedSorts.price_low_to_high.map((key) => propertyIdsByKey[key]).join(","), "sort_by and sort_order work together");

    const pageOne = await fixtureSearch({ page: 1, limit: 2 });
    const pageTwo = await fixtureSearch({ page: 2, limit: 2 });
    const pageThree = await fixtureSearch({ page: 3, limit: 2 });
    verify(pageOne.payload.data.pagination.total === 5 && pageOne.payload.data.pagination.totalPages === 3, "pagination reports totals and pages");
    verify(pageOne.payload.data.pagination.hasNextPage && !pageOne.payload.data.pagination.hasPreviousPage, "first-page navigation flags");
    verify(pageTwo.payload.data.pagination.hasNextPage && pageTwo.payload.data.pagination.hasPreviousPage, "middle-page navigation flags");
    verify(pageThree.payload.data.pagination.hasPreviousPage && !pageThree.payload.data.pagination.hasNextPage, "last-page navigation flags");
    verify(new Set([...ids(pageOne), ...ids(pageTwo), ...ids(pageThree)]).size === 5, "pagination has no repeated records");

    const empty = await fixtureSearch({ city: "NoSuchPhase6City" });
    verify(empty.status === 200 && empty.payload.data.pagination.total === 0 && empty.payload.data.pagination.totalPages === 0, "empty search has zero pages");
    const invalidQueries = [
      [{ purpose: "lease" }, "invalid purpose rejected"],
      [{ min_price: 100, max_price: 50 }, "reversed price range rejected"],
      [{ min_area: 10 }, "area range without unit rejected"],
      [{ limit: 49 }, "limit above maximum rejected"],
      [{ page: 0 }, "invalid page rejected"],
      [{ sort_by: "price; DROP TABLE properties" }, "unsafe sort rejected"],
      [{ unsupported: "value" }, "unknown query parameter rejected"],
    ];
    for (const [params, label] of invalidQueries) {
      const invalid = await search(params);
      verify(invalid.status === 400, label);
    }

    const detail = await fetch(`${apiBaseUrl}/api/properties/phase6-a-${fixtureId}`);
    verify(detail.status === 200, "existing public detail API remains available");

    const plan = await client.query(
      `EXPLAIN SELECT id
       FROM properties
       WHERE property_status IN ('approved', 'active')
         AND property_purpose = $1
         AND state ILIKE $2
       ORDER BY created_at DESC, id DESC
       LIMIT $3`,
      ["sale", "%Maharashtra%", 12],
    );
    console.log("Representative search plan:", plan.rows.map((row) => row["QUERY PLAN"]).join(" | "));
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

try {
  await run();
} catch (error) {
  testFailure = error;
} finally {
  if (ownerId) {
    const cleanupClient = await pool.connect();
    try {
      await cleanupClient.query("BEGIN");
      await cleanupClient.query("DELETE FROM properties WHERE owner_id = $1", [ownerId]);
      await cleanupClient.query("DELETE FROM users WHERE id = $1", [ownerId]);
      await cleanupClient.query("COMMIT");
      const { rowCount } = await cleanupClient.query("SELECT id FROM users WHERE id = $1", [ownerId]);
      if (rowCount !== 0) throw new Error("Temporary search fixtures were not removed.");
    } catch (error) {
      try {
        await cleanupClient.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(`Cleanup rollback failed: ${rollbackError.message}`);
      }
      testFailure ??= new Error("Phase 6 verification cleanup failed.");
      console.error(`Temporary search fixture cleanup failed: ${error.message}`);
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
  console.log("Phase 6 API verification passed; temporary search fixtures were removed.");
}
