import "../config/env.js";
import assert from "node:assert/strict";
import { getDatabaseTarget, pool } from "../config/db.js";

const apiBaseUrl = process.env.PROPERTYHUB_API_URL || `http://localhost:${Number(process.env.PORT) || 5000}`;

function assertSafeTarget() {
  const target = getDatabaseTarget();
  const host = target.host?.toLowerCase().replace(/^\[|\]$/g, "");
  assert(["localhost", "127.0.0.1", "::1"].includes(host), "Location verification requires a local database.");
  assert.equal(target.database, "propertyhub", "Location verification requires the local propertyhub database.");
}

async function api(path) {
  const response = await fetch(`${apiBaseUrl}${path}`);
  const body = await response.json();
  assert.equal(response.status, 200, `${path} failed: ${body.error?.message ?? response.statusText}`);
  return body;
}

function report(condition, description) {
  assert(condition, description);
  console.log(`PASS ${description}`);
}

assertSafeTarget();

try {
  const { rows: counts } = await pool.query(
    `SELECT
       (SELECT COUNT(*)::int FROM location_states) AS states,
       (SELECT COUNT(*)::int FROM location_states WHERE state_type = 'state') AS state_count,
       (SELECT COUNT(*)::int FROM location_states WHERE state_type = 'union_territory') AS union_territories,
       (SELECT COUNT(*)::int FROM location_districts) AS districts,
       (SELECT COUNT(*)::int FROM location_cities) AS cities,
       (SELECT COUNT(*)::int FROM location_localities WHERE source = 'geonames') AS geonames_localities,
       (SELECT COUNT(*)::int FROM location_localities WHERE source = 'owner') AS owner_localities,
       (SELECT COUNT(*)::int
        FROM location_cities city
        JOIN location_districts district ON district.id = city.district_id
        WHERE district.state_id <> city.state_id) AS invalid_city_districts,
       (SELECT COUNT(*)::int
        FROM location_localities locality
        JOIN location_districts district ON district.id = locality.district_id
        WHERE district.state_id <> locality.state_id) AS invalid_locality_districts,
       (SELECT COUNT(*)::int
        FROM properties property
        LEFT JOIN location_cities city ON city.id = property.location_city_id
        WHERE property.location_city_id IS NOT NULL
          AND city.id IS NULL) AS invalid_property_cities,
       (SELECT COUNT(*)::int
        FROM location_localities
        WHERE source = 'owner' AND city_id IS NULL) AS owner_localities_without_city,
       (SELECT COUNT(*)::int
        FROM properties
        WHERE location_locality_id IS NOT NULL AND location_city_id IS NULL) AS localities_without_property_city,
       (SELECT COUNT(*)::int
        FROM properties property
        JOIN location_localities locality ON locality.id = property.location_locality_id
        WHERE property.location_city_id <> locality.city_id) AS mismatched_property_localities`,
  );
  const count = counts[0];
  report(count.states === 36 && count.state_count === 28 && count.union_territories === 8, "all 28 states and 8 union territories are present");
  report(count.districts >= 790, "LGD districts are present");
  report(count.cities > 0 && count.geonames_localities > 0, "GeoNames populated places and locality records are present");
  report(
    count.invalid_city_districts === 0
      && count.invalid_locality_districts === 0
      && count.invalid_property_cities === 0
      && count.owner_localities_without_city === 0
      && count.localities_without_property_city === 0
      && count.mismatched_property_localities === 0,
    "city, district, state, locality, and property relationships are valid",
  );

  const { states } = await api("/api/locations/states");
  const districtCounts = await Promise.all(states.map(async (state) => {
    const { districts } = await api(`/api/locations/districts?stateId=${encodeURIComponent(state.id)}`);
    report(districts.every((district) => district.stateId === state.id), `${state.name} districts belong to their state`);
    return districts.length;
  }));
  report(districtCounts.reduce((sum, value) => sum + value, 0) === count.districts, "district lookup covers the imported district table");

  const examples = [
    "Mumbai", "Pune", "Nanded", "Delhi", "Bengaluru", "Hyderabad", "Chennai",
    "Kolkata", "Ahmedabad", "Jaipur", "Lucknow", "Indore", "Patna", "Bhopal", "Guwahati",
  ];
  for (const name of examples) {
    const { locations } = await api(`/api/locations/search?q=${encodeURIComponent(name)}`);
    report(
      locations.some((location) => location.type === "city" && location.name.toLowerCase() === name.toLowerCase()),
      `${name} appears in location autocomplete`,
    );
  }

  const { locations: spellingMatches } = await api("/api/locations/search?q=Bangalore");
  report(
    spellingMatches.some((location) => location.type === "city" && location.name === "Bengaluru"),
    "Bangalore spelling variation resolves to Bengaluru",
  );
  const { locations: localityMatches } = await api("/api/locations/search?q=Bandra");
  report(localityMatches.some((location) => location.type === "locality"), "locality autocomplete returns source-backed matches");

  console.log(JSON.stringify({
    counts: {
      states: count.states,
      unionTerritories: count.union_territories,
      districts: count.districts,
      cities: count.cities,
      geonamesLocalities: count.geonames_localities,
      ownerLocalities: count.owner_localities,
    },
    requestedCityExamples: examples.length,
  }, null, 2));
} finally {
  await pool.end();
}
