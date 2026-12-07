import "../config/env.js";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { getDatabaseTarget, pool } from "../config/db.js";
import { demoOwnerEmail } from "../utils/demoOwner.js";

const demoOwnerName = "PropertyHub Demo Owner";
const locations = [
  { city: "Pune", district: "Pune", state: "Maharashtra", locality: "Koregaon Park", postalCode: "411001" },
  { city: "Mumbai", district: "Mumbai Suburban", state: "Maharashtra", locality: "Bandra West", postalCode: "400050" },
  { city: "Bengaluru", district: "Bengaluru Urban", state: "Karnataka", locality: "Indiranagar", postalCode: "560038" },
  { city: "Hyderabad", district: "Rangareddy", state: "Telangana", locality: "Gachibowli", postalCode: "500032" },
  { city: "Delhi", district: "South Delhi", state: "Delhi", locality: "Hauz Khas", postalCode: "110016" },
];
const categories = [
  { type: "apartment", label: "Apartment", salePrice: 18500000, rentPrice: 42000, area: 1450, bedrooms: 3, bathrooms: 2, furnishing: "semi_furnished", image: "photo-1600607687939-ce8a6c25118c", amenities: ["parking", "lift", "security"] },
  { type: "flat", label: "Flat", salePrice: 12800000, rentPrice: 32000, area: 1120, bedrooms: 2, bathrooms: 2, furnishing: "furnished", image: "photo-1600210492486-724fe5c67fb0", amenities: ["parking", "lift", "power-backup"] },
  { type: "house", label: "Independent House", salePrice: 24500000, rentPrice: 55000, area: 2200, bedrooms: 4, bathrooms: 3, furnishing: "semi_furnished", image: "photo-1600566753086-00f18fb6b3ea", amenities: ["parking", "garden", "security"] },
  { type: "villa", label: "Villa", salePrice: 46500000, rentPrice: 115000, area: 3200, bedrooms: 4, bathrooms: 4, furnishing: "furnished", image: "photo-1613490493576-7fde63acd811", amenities: ["parking", "garden", "swimming-pool"] },
  { type: "plot", label: "Plot", salePrice: 5800000, rentPrice: 18000, area: 2400, areaUnit: "sqft", image: "photo-1500382017468-9049fed747ef", amenities: ["water-supply"] },
  { type: "land", label: "Land", salePrice: 7200000, rentPrice: 22000, area: 0.35, areaUnit: "acre", image: "photo-1500382017468-9049fed747ef", amenities: ["water-supply", "garden"] },
  { type: "commercial", label: "Commercial Space", salePrice: 32000000, rentPrice: 135000, area: 2300, bedrooms: 0, bathrooms: 2, furnishing: "unfurnished", image: "photo-1497366754035-f200968a6e72", amenities: ["parking", "security", "power-backup"] },
  { type: "office", label: "Office", salePrice: 27500000, rentPrice: 105000, area: 1850, bedrooms: 0, bathrooms: 2, furnishing: "semi_furnished", image: "photo-1497366811353-6870744d04b2", amenities: ["parking", "lift", "power-backup"] },
  { type: "shop", label: "Shop", salePrice: 16800000, rentPrice: 65000, area: 850, bedrooms: 0, bathrooms: 1, furnishing: "unfurnished", image: "photo-1441986300917-64674bd600d8", amenities: ["parking", "security"] },
  { type: "warehouse", label: "Warehouse", salePrice: 38500000, rentPrice: 180000, area: 7200, bedrooms: 0, bathrooms: 2, furnishing: "unfurnished", image: "photo-1581091226825-a6a2a5aee158", amenities: ["parking", "security", "power-backup"] },
  { type: "industrial", label: "Industrial Property", salePrice: 62000000, rentPrice: 275000, area: 12500, bedrooms: 0, bathrooms: 3, furnishing: "unfurnished", image: "photo-1581091226825-a6a2a5aee158", amenities: ["parking", "security", "power-backup"] },
  { type: "farmhouse", label: "Farmhouse", salePrice: 38500000, rentPrice: 95000, area: 1.2, areaUnit: "acre", bedrooms: 4, bathrooms: 3, furnishing: "furnished", image: "photo-1500382017468-9049fed747ef", amenities: ["parking", "garden", "water-supply"] },
  { type: "studio", label: "Studio", salePrice: 8900000, rentPrice: 26000, area: 620, bedrooms: 1, bathrooms: 1, furnishing: "furnished", image: "photo-1600607687920-4e2a09cf159d", amenities: ["parking", "lift", "security"] },
  { type: "building", label: "Building", salePrice: 89000000, rentPrice: 420000, area: 10500, bedrooms: 0, bathrooms: 8, furnishing: "unfurnished", image: "photo-1497366754035-f200968a6e72", amenities: ["parking", "lift", "security"] },
  { type: "other", label: "Other Property", salePrice: 14500000, rentPrice: 38000, area: 1250, bedrooms: 2, bathrooms: 2, furnishing: "semi_furnished", image: "photo-1600585154340-be6161a56a0c", amenities: ["parking", "security", "garden"] },
];
const purposes = ["sale", "rent", "sale", "rent", "sale"];
const priceMultipliers = [1, 1.35, 0.95, 0.88, 1.12];
const requestedSearchCities = [
  { state: "Assam", city: "Guwahati" },
  { state: "Bihar", city: "Patna" },
  { state: "Gujarat", city: "Ahmedabad" },
  { state: "Madhya Pradesh", city: "Bhopal" },
  { state: "Madhya Pradesh", city: "Indore" },
  { state: "Maharashtra", city: "Nanded" },
  { state: "Rajasthan", city: "Jaipur" },
  { state: "Tamil Nadu", city: "Chennai" },
  { state: "Uttar Pradesh", city: "Lucknow" },
  { state: "West Bengal", city: "Kolkata" },
];
const cityFallbacks = new Map([
  ["andaman and nicobar islands", { city: "Sri Vijaya Puram", district: "South Andamans" }],
]);

function assertSafeLocalTarget() {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("Demo property seeding is permitted only with NODE_ENV=development.");
  }
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be configured before seeding demo properties.");
  }

  const target = getDatabaseTarget();
  const host = target.host?.toLowerCase().replace(/^\[|\]$/g, "");
  if (!["localhost", "127.0.0.1", "::1"].includes(host) || target.database !== "propertyhub") {
    throw new Error("Demo property seeding is restricted to the local propertyhub database.");
  }
}

function deterministicUuid(value) {
  const bytes = createHash("sha1").update(`propertyhub-demo:${value}`).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function priceFor(category, index, purpose) {
  const basePrice = purpose === "rent" ? category.rentPrice : category.salePrice;
  const multiplied = basePrice * priceMultipliers[index];
  return purpose === "rent"
    ? Math.round(multiplied / 1000) * 1000
    : Math.round(multiplied / 100000) * 100000;
}

function propertyData(category, index) {
  const location = locations[index];
  const purpose = purposes[index];
  const title = `${location.locality} ${category.label} ${String(index + 1).padStart(2, "0")}`;
  const area = Number((category.area * (1 + (index - 2) * 0.06)).toFixed(2));
  const bedrooms = category.bedrooms === undefined ? null : category.bedrooms + (category.bedrooms > 1 && index % 2 ? 1 : 0);
  const bathrooms = category.bathrooms === undefined ? null : category.bathrooms;
  const description = `${category.label} in ${location.locality}, ${location.city}, with practical access to local transport, shops, and everyday services. ${purpose === "rent" ? "Available for monthly rent." : "Available for sale."}`;

  return {
    id: deterministicUuid(`${category.type}:${index + 1}`),
    imageId: deterministicUuid(`${category.type}:${index + 1}:image`),
    slug: `propertyhub-demo-${category.type}-${location.city.toLowerCase()}-${index + 1}`,
    title,
    description,
    purpose,
    price: priceFor(category, index, purpose),
    area,
    areaUnit: category.areaUnit ?? "sqft",
    bedrooms,
    bathrooms,
    furnishing: category.furnishing ?? null,
    address: `${index + 12} ${location.locality} Main Road, ${location.city}`,
    location,
    imageUrl: `https://images.unsplash.com/${category.image}?auto=format&fit=crop&w=1400&q=85`,
    amenitySlugs: category.amenities,
    propertyType: category.type,
  };
}

function indiaPropertyData(category, index, location, seedKey) {
  const purpose = purposes[index % purposes.length];
  const area = Number((category.area * (1 + (index - 2) * 0.06)).toFixed(2));
  const bedrooms = category.bedrooms === undefined ? null : category.bedrooms + (category.bedrooms > 1 && index % 2 ? 1 : 0);
  const title = `${location.city}, ${location.state} ${category.label} Demo ${String(index + 1).padStart(2, "0")}`;
  const districtContext = location.district && location.district.toLowerCase() !== location.city.toLowerCase()
    ? `, ${location.district}`
    : "";
  const slugPart = (value) => value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return {
    id: deterministicUuid(seedKey),
    imageId: deterministicUuid(`${seedKey}:image`),
    slug: `propertyhub-demo-india-${slugPart(location.state)}-${slugPart(location.city) || "place"}-${index + 1}-${category.type}`,
    title,
    description: `Illustrative demo listing only; this is not a verified or real property. The price and availability are fictional. Sample ${category.label.toLowerCase()} in ${location.city}${districtContext}, ${location.state}.`,
    purpose,
    price: priceFor(category, index, purpose),
    area,
    areaUnit: category.areaUnit ?? "sqft",
    bedrooms,
    bathrooms: category.bathrooms === undefined ? null : category.bathrooms,
    furnishing: category.furnishing ?? null,
    address: `Illustrative demo location in ${location.city}, ${location.state}`,
    location,
    locationCityId: location.cityId ?? null,
    imageUrl: `https://images.unsplash.com/${category.image}?auto=format&fit=crop&w=1400&q=85`,
    amenitySlugs: category.amenities,
    propertyType: category.type,
  };
}

async function ensureDemoOwner(client) {
  const { rows } = await client.query(
    "SELECT id, full_name, role, is_active FROM users WHERE LOWER(email) = $1",
    [demoOwnerEmail],
  );
  if (rows[0]) {
    if (rows[0].role !== "owner" || rows[0].full_name !== demoOwnerName || !rows[0].is_active) {
      throw new Error("The reserved demo-owner email is already used by a different or inactive account; no account was changed.");
    }
    return rows[0].id;
  }

  const initialPassword = randomBytes(48).toString("base64url");
  const passwordHash = await bcrypt.hash(initialPassword, 12);
  const { rows: inserted } = await client.query(
    `INSERT INTO users (id, full_name, email, password_hash, role, is_active, is_email_verified)
     VALUES ($1, $2, $3, $4, 'owner', TRUE, FALSE)
     RETURNING id`,
    [randomUUID(), demoOwnerName, demoOwnerEmail, passwordHash],
  );
  return inserted[0].id;
}

async function seedProperty(client, ownerId, adminId, property, category, amenitiesBySlug) {
  const { rowCount } = await client.query(
    `INSERT INTO properties (
       id, owner_id, title, slug, description, property_purpose, property_type, price,
       bedrooms, bathrooms, area, area_unit, furnishing_status, address, locality,
       city, district, state, postal_code, location_city_id, property_status, reviewed_by, reviewed_at
     )
     VALUES (
       $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
       $17, $18, $19, $20, 'approved', $21, NOW()
     )
     ON CONFLICT (id) DO NOTHING`,
    [
      property.id,
      ownerId,
      property.title,
      property.slug,
      property.description,
      property.purpose,
      property.propertyType,
      property.price,
      property.bedrooms,
      property.bathrooms,
      property.area,
      property.areaUnit,
      property.furnishing,
      property.address,
      property.location.locality,
      property.location.city,
      property.location.district,
      property.location.state,
      property.location.postalCode,
      property.locationCityId ?? null,
      adminId,
    ],
  );

  const { rows: existing } = await client.query(
    `SELECT owner_id, slug, property_type, property_status
     FROM properties WHERE id = $1`,
    [property.id],
  );
  if (
    !existing[0]
    || existing[0].owner_id !== ownerId
    || existing[0].slug !== property.slug
    || existing[0].property_type !== property.propertyType
    || existing[0].property_status !== "approved"
  ) {
    throw new Error(`The deterministic demo listing ${property.slug} conflicts with an unrelated record; no existing record was changed.`);
  }

  await client.query(
    `INSERT INTO property_images (id, property_id, image_url, alt_text, is_primary)
     VALUES ($1, $2, $3, $4, TRUE)
     ON CONFLICT (id) DO NOTHING`,
    [property.imageId, property.id, property.imageUrl, `Illustrative demo ${category.label} in ${property.location.city}`],
  );
  for (const slug of property.amenitySlugs) {
    const amenityId = amenitiesBySlug.get(slug);
    if (!amenityId) throw new Error(`Required demo amenity "${slug}" is missing; run the amenity seed first.`);
    await client.query(
      `INSERT INTO property_amenities (property_id, amenity_id)
       VALUES ($1, $2)
       ON CONFLICT (property_id, amenity_id) DO NOTHING`,
      [property.id, amenityId],
    );
  }

  if (rowCount > 0) {
    await client.query(
      `INSERT INTO admin_audit_logs (admin_id, action_type, target_type, target_id, metadata)
       VALUES ($1, 'property.demo_seed', 'property', $2, $3::jsonb)`,
      [adminId, property.id, JSON.stringify({ source: "demo-seed", status: "approved", propertyType: category.type })],
    );
  }
  return rowCount;
}

async function loadDemoStates(client, ownerId) {
  const { rows } = await client.query(
    `SELECT state.id::text AS id, state.name, state.state_type,
            COUNT(property.id)::int AS demo_count
     FROM location_states state
     LEFT JOIN properties property
       ON property.owner_id = $1
      AND lower(btrim(property.state)) = state.normalized_name
      AND property.property_status IN ('approved', 'active')
     GROUP BY state.id, state.name, state.state_type
     ORDER BY state.name`,
    [ownerId],
  );
  return rows;
}

async function loadDistributedCities(client, stateIds) {
  if (stateIds.length === 0) return [];
  const { rows } = await client.query(
    `WITH single_district AS (
       SELECT state_id, MIN(id) AS district_id, MIN(name) AS district_name
       FROM location_districts
       GROUP BY state_id
       HAVING COUNT(*) = 1
     )
     SELECT state.id::text AS state_id, state.name AS state,
            city.id::text AS city_id, city.name AS city,
            city.population,
            COALESCE(city.district_id, single_district.district_id)::text AS district_id,
            COALESCE(district.name, single_district.district_name) AS district
     FROM location_states state
     JOIN location_cities city ON city.state_id = state.id
     LEFT JOIN location_districts district ON district.id = city.district_id
     LEFT JOIN single_district ON single_district.state_id = state.id
     WHERE state.id = ANY($1::bigint[])
       AND (city.district_id IS NOT NULL OR single_district.district_id IS NOT NULL)
     ORDER BY state.name, city.population DESC, city.name, city.id`,
    [stateIds],
  );
  return rows;
}

async function loadRequestedSearchCities(client) {
  const { rows } = await client.query(
    `WITH requested AS (
       SELECT * FROM unnest($1::text[], $2::text[]) AS names(state_name, city_name)
     ),
     single_district AS (
       SELECT state_id, MIN(id) AS district_id, MIN(name) AS district_name
       FROM location_districts
       GROUP BY state_id
       HAVING COUNT(*) = 1
     )
     SELECT state.id::text AS state_id, state.name AS state,
            city.id::text AS city_id, city.name AS city,
            COALESCE(city.district_id, single_district.district_id)::text AS district_id,
            COALESCE(district.name, single_district.district_name) AS district
     FROM requested
     JOIN location_states state ON state.normalized_name = lower(requested.state_name)
     JOIN location_cities city
       ON city.state_id = state.id
      AND city.normalized_name = lower(requested.city_name)
     LEFT JOIN location_districts district ON district.id = city.district_id
     LEFT JOIN single_district ON single_district.state_id = state.id`,
    [
      requestedSearchCities.map((location) => location.state),
      requestedSearchCities.map((location) => location.city),
    ],
  );
  const found = new Set(rows.map((row) => `${row.state.toLowerCase()}\u0000${row.city.toLowerCase()}`));
  const missing = requestedSearchCities.filter(
    (location) => !found.has(`${location.state.toLowerCase()}\u0000${location.city.toLowerCase()}`),
  );
  if (missing.length > 0) {
    throw new Error(`Required search cities are absent from the location catalog: ${missing.map(({ city, state }) => `${city}, ${state}`).join("; ")}.`);
  }
  return rows;
}

function chooseCityLocations(candidates, requiredCities, count) {
  const selected = [];
  const seen = new Set();
  const distributed = candidates.length <= count
    ? candidates
    : [0, 0.25, 0.5, 0.75, 1].map((fraction) => candidates[Math.round((candidates.length - 1) * fraction)]);
  for (const location of [...requiredCities, ...distributed]) {
    if (seen.has(location.cityId)) continue;
    selected.push(location);
    seen.add(location.cityId);
    if (selected.length === count) break;
  }
  return selected;
}

async function loadOfficialFallback(client, state) {
  const fallback = cityFallbacks.get(state.name.toLowerCase());
  if (!fallback) return null;
  const { rows } = await client.query(
    `SELECT state.name AS state, district.name AS district
     FROM location_states state
     JOIN location_districts district ON district.state_id = state.id
     WHERE state.id = $1
       AND lower(district.name) = lower($2)`,
    [state.id, fallback.district],
  );
  if (!rows[0]) {
    throw new Error(`The official city fallback for ${state.name} has no matching LGD district.`);
  }
  return { state: rows[0].state, district: rows[0].district, city: fallback.city, cityId: null, postalCode: null, locality: null };
}

async function verifyDemoCoverage(client, ownerId) {
  const { rows: states } = await client.query(
    `SELECT state.name, COUNT(property.id)::int AS count
     FROM location_states state
     LEFT JOIN properties property
       ON property.owner_id = $1
      AND lower(btrim(property.state)) = state.normalized_name
      AND property.property_status IN ('approved', 'active')
     GROUP BY state.id, state.name
     ORDER BY state.name`,
    [ownerId],
  );
  const missingStates = states.filter((state) => state.count < 5);
  if (missingStates.length > 0) {
    throw new Error(`Demo coverage must include at least five approved listings per state/UT: ${missingStates.map((state) => `${state.name} (${state.count})`).join(", ")}.`);
  }

  const { rows: types } = await client.query(
    `SELECT property_type, COUNT(*)::int AS count
     FROM properties
     WHERE owner_id = $1 AND property_status IN ('approved', 'active')
     GROUP BY property_type
     ORDER BY property_type`,
    [ownerId],
  );
  const typeCounts = new Map(types.map((row) => [row.property_type, row.count]));
  const missingTypes = categories.filter((category) => (typeCounts.get(category.type) ?? 0) < 5);
  if (missingTypes.length > 0) {
    throw new Error(`Demo coverage must include at least five listings per supported type: ${missingTypes.map((category) => category.type).join(", ")}.`);
  }
  return { states, types };
}

assertSafeLocalTarget();

const client = await pool.connect();
let transactionStarted = false;
try {
  await client.query("BEGIN");
  transactionStarted = true;
  await client.query("SELECT pg_advisory_xact_lock(hashtext('propertyhub-demo-property-seed'))");

  const { rows: admins } = await client.query(
    "SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE ORDER BY created_at, id LIMIT 1",
  );
  if (!admins[0]) throw new Error("Create an active admin account before seeding public demo listings.");
  const ownerId = await ensureDemoOwner(client);
  const requiredAmenitySlugs = [...new Set(categories.flatMap((category) => category.amenities))];
  const { rows: amenityRows } = await client.query(
    "SELECT id, slug FROM amenities WHERE slug = ANY($1::text[])",
    [requiredAmenitySlugs],
  );
  const amenitiesBySlug = new Map(amenityRows.map((amenity) => [amenity.slug, amenity.id]));

  let inserted = 0;
  for (const category of categories) {
    for (let index = 0; index < locations.length; index += 1) {
      inserted += await seedProperty(
        client,
        ownerId,
        admins[0].id,
        propertyData(category, index),
        category,
        amenitiesBySlug,
      );
    }
  }

  const states = await loadDemoStates(client, ownerId);
  const undercoveredStates = states.filter((state) => state.demo_count < 5);
  const candidates = await loadDistributedCities(client, undercoveredStates.map((state) => state.id));
  const requestedCities = await loadRequestedSearchCities(client);
  const candidatesByState = new Map();
  for (const candidate of candidates) {
    const list = candidatesByState.get(candidate.state_id) ?? [];
    list.push({
      city: candidate.city,
      cityId: candidate.city_id,
      district: candidate.district,
      districtId: candidate.district_id,
      state: candidate.state,
      locality: null,
      postalCode: null,
    });
    candidatesByState.set(candidate.state_id, list);
  }
  const requiredByState = new Map();
  for (const location of requestedCities) {
    if (location.state.toLowerCase() === "maharashtra") continue;
    const list = requiredByState.get(location.state_id) ?? [];
    list.push({
      city: location.city,
      cityId: location.city_id,
      district: location.district,
      districtId: location.district_id,
      state: location.state,
      locality: null,
      postalCode: null,
    });
    requiredByState.set(location.state_id, list);
  }

  let additionalIndex = 0;
  for (const state of undercoveredStates) {
    const needed = 5 - state.demo_count;
    const selected = chooseCityLocations(
      candidatesByState.get(state.id) ?? [],
      requiredByState.get(state.id) ?? [],
      5,
    );
    if (selected.length === 0) {
      const fallback = await loadOfficialFallback(client, state);
      if (!fallback) throw new Error(`No source-backed city with a valid district is available for ${state.name}.`);
      selected.push(fallback);
    }

    for (let slot = 0; slot < needed; slot += 1) {
      const location = selected[slot % selected.length];
      const category = categories[additionalIndex % categories.length];
      const seedKey = `india:${state.id}:${location.cityId ?? location.city}:${slot + 1}:${category.type}`;
      inserted += await seedProperty(
        client,
        ownerId,
        admins[0].id,
        indiaPropertyData(category, slot, location, seedKey),
        category,
        amenitiesBySlug,
      );
      additionalIndex += 1;
    }
  }

  const nanded = requestedCities.find((location) => location.state.toLowerCase() === "maharashtra" && location.city.toLowerCase() === "nanded");
  if (!nanded) throw new Error("Nanded is required for the India-wide demo search checks.");
  const nandedLocation = {
    city: nanded.city,
    cityId: nanded.city_id,
    district: nanded.district,
    districtId: nanded.district_id,
    state: nanded.state,
    locality: null,
    postalCode: null,
  };
  inserted += await seedProperty(
    client,
    ownerId,
    admins[0].id,
    indiaPropertyData(categories[0], 0, nandedLocation, `india:required:${nanded.state_id}:${nanded.city_id}:apartment`),
    categories[0],
    amenitiesBySlug,
  );

  const { states: verifiedStates, types } = await verifyDemoCoverage(client, ownerId);
  await client.query("COMMIT");
  transactionStarted = false;
  console.log(`Demo property seed complete. Added ${inserted} listings; existing demo listings were preserved.`);
  for (const state of verifiedStates) console.log(`${state.name}: ${state.count} approved public demo listings`);
  for (const type of types) console.log(`${type.property_type}: ${type.count} approved public demo listings`);
  console.log(`Demo owner: ${demoOwnerEmail}. To set a local password, use the development reset-link utility.`);
} catch (error) {
  if (transactionStarted) await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
