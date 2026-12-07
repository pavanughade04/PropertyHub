import { pool } from "../config/db.js";

function escapeLike(value) {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function matchingClause(nameColumn, alternateNamesColumn, parameter = "$1") {
  return `(
    ${nameColumn} ILIKE ${parameter}
    OR EXISTS (
      SELECT 1
      FROM unnest(${alternateNamesColumn}) AS alternate_name
      WHERE alternate_name ILIKE ${parameter}
    )
  )`;
}

function cityLabel(city) {
  const hierarchy = [city.name, city.districtName, city.stateName].filter(Boolean).join(", ");
  return Number(city.sameNameCount) > 1
    ? `${hierarchy} (population ${Number(city.population).toLocaleString("en-IN")})`
    : hierarchy;
}

export async function listLocationStates() {
  const { rows } = await pool.query(
    `SELECT id, name, state_type AS "stateType"
     FROM location_states
     WHERE country_id = (SELECT id FROM location_countries WHERE iso_code = 'IN')
     ORDER BY state_type, name`,
  );
  return rows;
}

export async function listLocationDistricts(stateId) {
  const { rows } = await pool.query(
    `SELECT id, state_id AS "stateId", name
     FROM location_districts
     WHERE state_id = $1
     ORDER BY name`,
    [stateId],
  );
  return rows;
}

export async function listLocationCities({ stateId, districtId, q, limit = 30 }) {
  const values = [stateId];
  const clauses = ["city.state_id = $1"];
  if (districtId) {
    values.push(districtId);
    clauses.push(`city.district_id = $${values.length}`);
  }
  if (q) {
    values.push(`%${escapeLike(q)}%`);
    const parameter = `$${values.length}`;
    clauses.push(`(
      city.name ILIKE ${parameter}
      OR city.ascii_name ILIKE ${parameter}
      OR EXISTS (
        SELECT 1 FROM unnest(city.alternate_names) AS alternate_name
        WHERE alternate_name ILIKE ${parameter}
      )
    )`);
  }
  values.push(limit);
  const { rows } = await pool.query(
    `SELECT city.id, city.state_id AS "stateId",
            city.district_id AS "districtId", city.name,
            city.population, district.name AS "districtName",
            state.name AS "stateName",
            COUNT(*) OVER (
              PARTITION BY city.state_id, city.district_id, city.normalized_name
            ) AS "sameNameCount"
     FROM location_cities city
     JOIN location_states state ON state.id = city.state_id
     LEFT JOIN location_districts district ON district.id = city.district_id
     WHERE ${clauses.join(" AND ")}
     ORDER BY city.population DESC, city.name
     LIMIT $${values.length}`,
    values,
  );
  return rows.map((city) => ({
    ...city,
    type: "city",
    label: cityLabel(city),
  }));
}

export async function listLocationLocalities({ cityId, q, limit = 30 }) {
  const values = [cityId];
  const clauses = ["locality.city_id = $1"];
  if (q) {
    values.push(`%${escapeLike(q)}%`);
    const parameter = `$${values.length}`;
    clauses.push(`(
      locality.name ILIKE ${parameter}
      OR locality.ascii_name ILIKE ${parameter}
      OR EXISTS (
        SELECT 1 FROM unnest(locality.alternate_names) AS alternate_name
        WHERE alternate_name ILIKE ${parameter}
      )
    )`);
  }
  values.push(limit);
  const { rows } = await pool.query(
    `SELECT locality.id, locality.city_id AS "cityId", locality.name,
            locality.source
     FROM location_localities locality
     WHERE ${clauses.join(" AND ")}
     ORDER BY locality.source, locality.name
     LIMIT $${values.length}`,
    values,
  );
  return rows;
}

export async function searchLocations(q) {
  const pattern = `%${escapeLike(q)}%`;
  const stateMatches = matchingClause("state.name", "state.alternate_names");
  const districtMatches = matchingClause("district.name", "district.alternate_names");
  const cityMatches = `(
    city.name ILIKE $1 OR city.ascii_name ILIKE $1
    OR EXISTS (
      SELECT 1 FROM unnest(city.alternate_names) AS alternate_name
      WHERE alternate_name ILIKE $1
    )
  )`;
  const localityMatches = `(
    locality.name ILIKE $1 OR locality.ascii_name ILIKE $1
    OR EXISTS (
      SELECT 1 FROM unnest(locality.alternate_names) AS alternate_name
      WHERE alternate_name ILIKE $1
    )
  )`;

  const [states, districts, cities, localities] = await Promise.all([
    pool.query(
      `SELECT state.id, state.name
       FROM location_states state
       WHERE ${stateMatches}
       ORDER BY state.name
       LIMIT 8`,
      [pattern],
    ),
    pool.query(
      `SELECT district.id, district.name, state.id AS "stateId",
              state.name AS "stateName"
       FROM location_districts district
       JOIN location_states state ON state.id = district.state_id
       WHERE ${districtMatches}
       ORDER BY district.name
       LIMIT 8`,
      [pattern],
    ),
    pool.query(
      `SELECT city.id, city.name, city.state_id AS "stateId",
              city.district_id AS "districtId", state.name AS "stateName",
              district.name AS "districtName", city.population,
              COUNT(*) OVER (
                PARTITION BY city.state_id, city.district_id, city.normalized_name
              ) AS "sameNameCount"
       FROM location_cities city
       JOIN location_states state ON state.id = city.state_id
       LEFT JOIN location_districts district ON district.id = city.district_id
       WHERE ${cityMatches}
       ORDER BY city.population DESC, city.name
       LIMIT 12`,
      [pattern],
    ),
    pool.query(
      `SELECT locality.id, locality.name, locality.city_id AS "cityId",
              locality.state_id AS "stateId",
              COALESCE(locality.district_id, city.district_id) AS "districtId",
              city.name AS "cityName", state.name AS "stateName",
              district.name AS "districtName"
       FROM location_localities locality
       LEFT JOIN location_cities city ON city.id = locality.city_id
       JOIN location_states state ON state.id = locality.state_id
       LEFT JOIN location_districts district
         ON district.id = COALESCE(locality.district_id, city.district_id)
       WHERE ${localityMatches}
       ORDER BY locality.name
       LIMIT 8`,
      [pattern],
    ),
  ]);

  const results = [
    ...states.rows.map((item) => ({
      ...item,
      type: "state",
      label: item.name,
    })),
    ...districts.rows.map((item) => ({
      ...item,
      type: "district",
      label: `${item.name}, ${item.stateName}`,
    })),
    ...cities.rows.map((item) => ({
      ...item,
      type: "city",
      label: cityLabel(item),
    })),
    ...localities.rows.map((item) => ({
      ...item,
      type: "locality",
      label: [item.name, item.cityName, item.districtName, item.stateName].filter(Boolean).join(", "),
    })),
  ];

  return results
    .sort((left, right) => {
      const leftPrefix = left.name.toLowerCase().startsWith(q.toLowerCase()) ? 0 : 1;
      const rightPrefix = right.name.toLowerCase().startsWith(q.toLowerCase()) ? 0 : 1;
      if (leftPrefix !== rightPrefix) return leftPrefix - rightPrefix;
      const order = { city: 0, locality: 1, district: 2, state: 3 };
      return order[left.type] - order[right.type] || left.label.localeCompare(right.label);
    })
    .slice(0, 12);
}
