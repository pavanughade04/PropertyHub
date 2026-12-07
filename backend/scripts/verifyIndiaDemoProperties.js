import { pool } from "../config/db.js";
import { demoOwnerEmail } from "../utils/demoOwner.js";

const apiBaseUrl = process.env.PROPERTYHUB_API_URL || `http://localhost:${Number(process.env.PORT) || 5000}`;
const searchCities = [
  "Mumbai",
  "Pune",
  "Nanded",
  "Delhi",
  "Bengaluru",
  "Hyderabad",
  "Chennai",
  "Kolkata",
  "Ahmedabad",
  "Jaipur",
  "Lucknow",
  "Indore",
  "Patna",
  "Bhopal",
  "Guwahati",
];
const propertyTypes = [
  "apartment", "flat", "house", "villa", "plot", "land", "commercial", "office",
  "shop", "warehouse", "industrial", "farmhouse", "studio", "building", "other",
];

function verify(condition, label) {
  if (!condition) throw new Error(`India-wide demo verification failed: ${label}.`);
  console.log(`PASS ${label}`);
}

async function getApi(path) {
  const response = await fetch(`${apiBaseUrl}${path}`);
  let payload = {};
  try {
    payload = await response.json();
  } catch {
    throw new Error(`${path} returned invalid JSON.`);
  }
  if (!response.ok || payload.success === false) {
    throw new Error(`${path} returned HTTP ${response.status}: ${payload.error?.message || "request failed"}`);
  }
  return payload;
}

async function search(filters = {}) {
  const params = new URLSearchParams({ limit: "48", ...filters });
  const payload = await getApi(`/api/properties?${params}`);
  if (!payload.success || !payload.data?.pagination || !Array.isArray(payload.data.properties)) {
    throw new Error("Property search returned an unexpected response shape.");
  }
  return payload.data;
}

let failure;
try {
  const { rows: owners } = await pool.query(
    "SELECT id FROM users WHERE lower(email) = lower($1) AND role = 'owner' AND is_active = TRUE",
    [demoOwnerEmail],
  );
  verify(owners.length === 1, "reserved demo owner exists and is active");
  const ownerId = owners[0].id;

  const [totals, stateCounts, typeCounts, cityCounts, quality, duplicates, locations] = await Promise.all([
    pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM properties) AS total_properties,
         COUNT(*)::int AS demo_properties,
         COUNT(*) FILTER (WHERE property_status IN ('approved', 'active'))::int AS approved_demo_properties,
         COUNT(*) FILTER (WHERE slug NOT LIKE 'propertyhub-demo-india-%')::int AS original_demo_properties,
         COUNT(*) FILTER (WHERE slug LIKE 'propertyhub-demo-india-%')::int AS added_india_demo_properties
       FROM properties WHERE owner_id = $1`,
      [ownerId],
    ),
    pool.query(
      `SELECT state.name, state.state_type, COUNT(property.id)::int AS count
       FROM location_states state
       LEFT JOIN properties property
         ON property.owner_id = $1
        AND lower(btrim(property.state)) = state.normalized_name
        AND property.property_status IN ('approved', 'active')
       GROUP BY state.id, state.name, state.state_type
       ORDER BY state.name`,
      [ownerId],
    ),
    pool.query(
      `SELECT property_type, COUNT(*)::int AS count
       FROM properties
       WHERE owner_id = $1 AND property_status IN ('approved', 'active')
       GROUP BY property_type
       ORDER BY property_type`,
      [ownerId],
    ),
    pool.query(
      `SELECT state, COUNT(DISTINCT city)::int AS city_count,
              string_agg(DISTINCT city, ', ' ORDER BY city) AS cities
       FROM properties
       WHERE owner_id = $1 AND property_status IN ('approved', 'active')
       GROUP BY state
       ORDER BY state`,
      [ownerId],
    ),
    pool.query(
      `WITH district_counts AS (
         SELECT state_id, COUNT(*)::int AS count, MIN(name) AS only_district
         FROM location_districts
         GROUP BY state_id
       )
       SELECT
         COUNT(*) FILTER (
           WHERE property.location_city_id IS NOT NULL
             AND (city.id IS NULL OR lower(city.name) <> lower(property.city)
               OR lower(state.name) <> lower(property.state)
               OR (city.district_id IS NOT NULL AND lower(COALESCE(district.name, '')) <> lower(COALESCE(property.district, '')))
               OR (city.district_id IS NULL AND property.district IS NOT NULL
                 AND (district_counts.count <> 1 OR lower(property.district) <> lower(district_counts.only_district))))
         )::int AS invalid_normalized_relationships,
         COUNT(*) FILTER (WHERE NOT EXISTS (
           SELECT 1 FROM property_images image
           WHERE image.property_id = property.id AND image.image_url LIKE 'https://%'
         ))::int AS missing_https_images,
         COUNT(*) FILTER (WHERE NOT EXISTS (
           SELECT 1 FROM property_amenities amenity
           WHERE amenity.property_id = property.id
         ))::int AS missing_amenities,
         COUNT(*) FILTER (
           WHERE property.slug LIKE 'propertyhub-demo-india-%'
             AND (property.description NOT ILIKE '%illustrative demo listing%'
               OR property.description NOT ILIKE '%not a verified or real property%')
         )::int AS missing_demo_disclosure,
         COUNT(*) FILTER (WHERE property.location_city_id IS NOT NULL)::int AS normalized_city_ids,
         COUNT(*) FILTER (
           WHERE property.city = 'Sri Vijaya Puram'
             AND property.state = 'Andaman And Nicobar Islands'
             AND property.district = 'South Andamans'
             AND property.location_city_id IS NULL
         )::int AS official_andaman_fallbacks
       FROM properties property
       LEFT JOIN location_cities city ON city.id = property.location_city_id
       LEFT JOIN location_states state ON state.id = city.state_id
       LEFT JOIN location_districts district ON district.id = city.district_id
       LEFT JOIN district_counts ON district_counts.state_id = state.id
       WHERE property.owner_id = $1
         AND property.slug LIKE 'propertyhub-demo-india-%'`,
      [ownerId],
    ),
    pool.query(
      `SELECT COUNT(*)::int AS duplicate_groups
       FROM (
         SELECT lower(btrim(title)) AS value
         FROM properties WHERE owner_id = $1
         GROUP BY lower(btrim(title)) HAVING COUNT(*) > 1
         UNION ALL
         SELECT lower(btrim(slug)) AS value
         FROM properties WHERE owner_id = $1
         GROUP BY lower(btrim(slug)) HAVING COUNT(*) > 1
       ) duplicates`,
      [ownerId],
    ),
    pool.query(
      `SELECT
         (SELECT id::text FROM location_states WHERE normalized_name = 'maharashtra') AS maharashtra_id,
         (SELECT id::text FROM location_states WHERE normalized_name = 'assam') AS assam_id,
         (SELECT city.id::text FROM location_cities city JOIN location_states state ON state.id = city.state_id
          WHERE state.normalized_name = 'maharashtra' AND city.normalized_name = 'nanded') AS nanded_city_id,
         (SELECT city.district_id::text FROM location_cities city JOIN location_states state ON state.id = city.state_id
          WHERE state.normalized_name = 'maharashtra' AND city.normalized_name = 'nanded') AS nanded_district_id`,
    ),
  ]);

  const total = totals.rows[0];
  const qualityCounts = quality.rows[0];
  verify(Number(total.demo_properties) >= 180, "expanded demo dataset meets the approximate 180-listing target");
  verify(Number(total.approved_demo_properties) === Number(total.demo_properties), "all demo properties are approved or active");
  verify(Number(total.original_demo_properties) === 75, "all 75 original demo listings remain");
  verify(Number(total.added_india_demo_properties) >= 160, "India-wide listings were added without replacing the original set");
  verify(stateCounts.rows.length === 36 && stateCounts.rows.every((state) => state.count >= 5), "all 28 states and 8 UTs have at least five approved demo listings");
  verify(propertyTypes.every((type) => typeCounts.rows.find((row) => row.property_type === type)?.count >= 5), "every supported property type has at least five demo listings");
  verify(Number(duplicates.rows[0].duplicate_groups) === 0, "demo listing titles and slugs are unique");
  verify(Number(qualityCounts.invalid_normalized_relationships) === 0, "normalized city, state, and available district relationships are valid");
  verify(Number(qualityCounts.missing_https_images) === 0, "every new listing has an HTTPS primary image");
  verify(Number(qualityCounts.missing_amenities) === 0, "every new listing has at least one amenity");
  verify(Number(qualityCounts.missing_demo_disclosure) === 0, "new listing descriptions clearly disclose illustrative demo data");
  verify(Number(qualityCounts.normalized_city_ids) === Number(total.added_india_demo_properties) - 5, "all available city records use normalized city IDs");
  verify(Number(qualityCounts.official_andaman_fallbacks) === 5, "Andaman city fallback uses the documented official city and LGD district");

  const stateCitySummary = cityCounts.rows.map((row) => ({
    state: row.state,
    cityCount: row.city_count,
    cities: row.cities,
  }));
  console.log("DATASET COUNTS", JSON.stringify({
    totalProperties: total.total_properties,
    demoProperties: total.demo_properties,
    approvedDemoProperties: total.approved_demo_properties,
    originalDemoProperties: total.original_demo_properties,
    addedIndiaDemoProperties: total.added_india_demo_properties,
    byState: stateCounts.rows,
    byType: typeCounts.rows,
    citiesByState: stateCitySummary,
  }));

  for (const city of searchCities) {
    const result = await search({ city });
    verify(
      result.pagination.total > 0 && result.properties.some((property) => property.isDemo),
      `public city search returns illustrative listings for ${city}`,
    );
  }

  const nanded = locations.rows[0];
  verify(Boolean(nanded.maharashtra_id && nanded.assam_id && nanded.nanded_city_id && nanded.nanded_district_id), "state, district, and Nanded city filters are available");
  const [stateFilter, districtFilter, cityFilter, typeFilter, saleFilter, rentFilter, combined] = await Promise.all([
    search({ state_id: nanded.assam_id }),
    search({ district_id: nanded.nanded_district_id }),
    search({ city_id: nanded.nanded_city_id }),
    search({ type: "warehouse" }),
    search({ purpose: "sale" }),
    search({ purpose: "rent" }),
    search({
      city_id: nanded.nanded_city_id,
      purpose: "sale",
      type: "apartment",
      min_price: "10000000",
      max_price: "20000000",
    }),
  ]);
  verify(stateFilter.pagination.total >= 5, "state-ID filter returns state listings");
  verify(districtFilter.properties.some((property) => property.city === "Nanded"), "district-ID filter finds Nanded listings");
  verify(cityFilter.properties.some((property) => property.city === "Nanded"), "city-ID filter finds Nanded listings");
  verify(typeFilter.properties.length > 0 && typeFilter.properties.every((property) => property.propertyType === "warehouse"), "property-type filter returns only the selected type");
  verify(saleFilter.properties.length > 0 && saleFilter.properties.every((property) => property.propertyPurpose === "sale"), "sale-purpose filter works");
  verify(rentFilter.properties.length > 0 && rentFilter.properties.every((property) => property.propertyPurpose === "rent"), "rent-purpose filter works");
  verify(combined.pagination.total > 0 && combined.properties.every((property) => property.city === "Nanded" && property.propertyType === "apartment" && property.propertyPurpose === "sale"), "combined city, type, purpose, and price filters work");

  const [pageOne, pageTwo, lowToHigh, highToLow] = await Promise.all([
    search({ state_id: nanded.maharashtra_id, page: "1", limit: "2", sort_by: "newest" }),
    search({ state_id: nanded.maharashtra_id, page: "2", limit: "2", sort_by: "newest" }),
    search({ state_id: nanded.maharashtra_id, sort_by: "price_low_to_high" }),
    search({ state_id: nanded.maharashtra_id, sort_by: "price_high_to_low" }),
  ]);
  verify(pageOne.pagination.total > 2 && pageOne.properties.length === 2 && pageTwo.properties.length === 2, "pagination returns stable separate result pages");
  verify(!pageOne.properties.some((property) => pageTwo.properties.some((next) => next.id === property.id)), "pagination does not repeat listings across pages");
  verify(lowToHigh.properties[0].price <= lowToHigh.properties[lowToHigh.properties.length - 1].price, "ascending price sorting works");
  verify(highToLow.properties[0].price >= highToLow.properties[highToLow.properties.length - 1].price, "descending price sorting works");

  const autocomplete = await getApi("/api/locations/search?q=Nanded");
  verify(autocomplete.locations.some((location) => location.type === "city" && location.name === "Nanded"), "location autocomplete still finds Nanded");
  const nandedListing = cityFilter.properties.find((property) => property.city === "Nanded");
  const detail = await getApi(`/api/properties/${encodeURIComponent(nandedListing.slug)}`);
  verify(detail.property.isDemo === true && !Object.hasOwn(detail.property, "ownerEmail"), "property details disclose demo status without exposing the owner's email");
  console.log("India-wide demo property verification passed.");
} catch (error) {
  failure = error;
} finally {
  await pool.end();
}

if (failure) throw failure;
