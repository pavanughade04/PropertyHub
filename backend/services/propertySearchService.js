import { pool } from "../config/db.js";
import { demoOwnerEmail } from "../utils/demoOwner.js";

const sortColumns = {
  newest: ["p.created_at", "DESC"],
  oldest: ["p.created_at", "ASC"],
  price_low_to_high: ["p.price", "ASC"],
  price_high_to_low: ["p.price", "DESC"],
  area_low_to_high: ["p.area", "ASC"],
  area_high_to_low: ["p.area", "DESC"],
  price: ["p.price", "DESC"],
  area: ["p.area", "DESC"],
  created_at: ["p.created_at", "DESC"],
};

function escapeLike(value) {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function buildSearchWhere(filters) {
  const values = [];
  const clauses = ["p.property_status IN ('approved', 'active')"];
  const parameter = (value) => {
    values.push(value);
    return `$${values.length}`;
  };
  const addTextFilter = (column, value) => {
    if (value) clauses.push(`${column} ILIKE ${parameter(`%${escapeLike(value)}%`)}`);
  };
  const addLocationTextFilter = (legacyColumn, nameColumn, asciiColumn, aliasesColumn, value) => {
    if (!value) return;
    const text = parameter(`%${escapeLike(value)}%`);
    clauses.push(`(
      ${legacyColumn} ILIKE ${text}
      OR ${nameColumn} ILIKE ${text}
      OR ${asciiColumn} ILIKE ${text}
      OR EXISTS (
        SELECT 1 FROM unnest(${aliasesColumn}) AS alternate_name
        WHERE alternate_name ILIKE ${text}
      )
    )`);
  };

  if (filters.q) {
    const textSearch = parameter(`%${escapeLike(filters.q)}%`);
    clauses.push(`(
      p.title ILIKE ${textSearch}
      OR COALESCE(p.description, '') ILIKE ${textSearch}
      OR p.city ILIKE ${textSearch}
      OR COALESCE(p.locality, '') ILIKE ${textSearch}
      OR COALESCE(p.district, '') ILIKE ${textSearch}
      OR p.state ILIKE ${textSearch}
      OR COALESCE(p.postal_code, '') ILIKE ${textSearch}
      OR registered_city.name ILIKE ${textSearch}
      OR registered_city.ascii_name ILIKE ${textSearch}
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(registered_city.alternate_names, '{}')) AS alternate_name
        WHERE alternate_name ILIKE ${textSearch}
      )
      OR registered_district.name ILIKE ${textSearch}
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(registered_district.alternate_names, '{}')) AS alternate_name
        WHERE alternate_name ILIKE ${textSearch}
      )
      OR registered_state.name ILIKE ${textSearch}
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(registered_state.alternate_names, '{}')) AS alternate_name
        WHERE alternate_name ILIKE ${textSearch}
      )
      OR registered_locality.name ILIKE ${textSearch}
      OR registered_locality.ascii_name ILIKE ${textSearch}
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(registered_locality.alternate_names, '{}')) AS alternate_name
        WHERE alternate_name ILIKE ${textSearch}
      )
    )`);
  }

  addLocationTextFilter(
    "p.city", "registered_city.name", "registered_city.ascii_name",
    "registered_city.alternate_names", filters.city,
  );
  addLocationTextFilter(
    "p.state", "registered_state.name", "registered_state.name",
    "registered_state.alternate_names", filters.state,
  );
  addLocationTextFilter(
    "p.district", "registered_district.name", "registered_district.name",
    "registered_district.alternate_names", filters.district,
  );
  addLocationTextFilter(
    "p.locality", "registered_locality.name", "registered_locality.ascii_name",
    "registered_locality.alternate_names", filters.locality,
  );
  addTextFilter("p.postal_code", filters.postalCode);

  if (filters.stateId) {
    const stateId = parameter(filters.stateId);
    clauses.push(`(
      registered_state.id = ${stateId}
      OR (
        p.location_city_id IS NULL
        AND EXISTS (
          SELECT 1 FROM location_states selected_state
          WHERE selected_state.id = ${stateId}
            AND (
              lower(btrim(p.state)) = selected_state.normalized_name
              OR EXISTS (
                SELECT 1 FROM unnest(selected_state.alternate_names) AS alternate_name
                WHERE lower(alternate_name) = lower(btrim(p.state))
              )
            )
        )
      )
    )`);
  }
  if (filters.districtId) {
    const districtId = parameter(filters.districtId);
    clauses.push(`(
      registered_district.id = ${districtId}
      OR (
        p.location_city_id IS NULL
        AND EXISTS (
          SELECT 1
          FROM location_districts selected_district
          JOIN location_states selected_state ON selected_state.id = selected_district.state_id
          WHERE selected_district.id = ${districtId}
            AND lower(btrim(p.district)) = selected_district.normalized_name
            AND lower(btrim(p.state)) = selected_state.normalized_name
        )
      )
    )`);
  }
  if (filters.cityId) {
    const cityId = parameter(filters.cityId);
    clauses.push(`(
      registered_city.id = ${cityId}
      OR (
        p.location_city_id IS NULL
        AND EXISTS (
          SELECT 1
          FROM location_cities selected_city
          JOIN location_states selected_state ON selected_state.id = selected_city.state_id
          WHERE selected_city.id = ${cityId}
            AND (
              lower(btrim(p.city)) = selected_city.normalized_name
              OR lower(btrim(p.city)) = lower(selected_city.ascii_name)
              OR EXISTS (
                SELECT 1 FROM unnest(selected_city.alternate_names) AS alternate_name
                WHERE lower(alternate_name) = lower(btrim(p.city))
              )
            )
            AND lower(btrim(p.state)) = selected_state.normalized_name
        )
      )
    )`);
  }
  if (filters.localityId) {
    clauses.push(`registered_locality.id = ${parameter(filters.localityId)}`);
  }

  const exactFilters = [
    ["p.property_purpose", filters.purpose],
    ["p.property_type", filters.propertyType],
    ["p.bedrooms", filters.bedrooms],
    ["p.area_unit", filters.areaUnit],
    ["p.furnishing_status", filters.furnishingStatus],
  ];
  for (const [column, value] of exactFilters) {
    if (value !== undefined) clauses.push(`${column} = ${parameter(value)}`);
  }

  if (filters.minPrice !== undefined) clauses.push(`p.price >= ${parameter(filters.minPrice)}`);
  if (filters.maxPrice !== undefined) clauses.push(`p.price <= ${parameter(filters.maxPrice)}`);
  if (filters.minBathrooms !== undefined) clauses.push(`p.bathrooms >= ${parameter(filters.minBathrooms)}`);
  if (filters.minArea !== undefined) clauses.push(`p.area >= ${parameter(filters.minArea)}`);
  if (filters.maxArea !== undefined) clauses.push(`p.area <= ${parameter(filters.maxArea)}`);

  if (filters.amenities.length > 0) {
    const amenityParameter = parameter(filters.amenities);
    clauses.push(`(
      SELECT COUNT(DISTINCT amenity.slug)
      FROM property_amenities property_amenity
      JOIN amenities amenity ON amenity.id = property_amenity.amenity_id
      WHERE property_amenity.property_id = p.id
        AND amenity.slug = ANY(${amenityParameter}::text[])
    ) = cardinality(${amenityParameter}::text[])`);
  }

  return { where: clauses.join("\n AND "), values };
}

const locationJoins = `
  LEFT JOIN location_cities registered_city ON registered_city.id = p.location_city_id
  LEFT JOIN location_states registered_state ON registered_state.id = registered_city.state_id
  LEFT JOIN location_districts registered_district ON registered_district.id = registered_city.district_id
  LEFT JOIN location_localities registered_locality ON registered_locality.id = p.location_locality_id
`;

function orderBy(sortBy, requestedOrder) {
  const [column, defaultOrder] = sortColumns[sortBy] ?? sortColumns.newest;
  const direction = requestedOrder?.toUpperCase() ?? defaultOrder;
  const tieDirection = sortBy === "oldest" ? "ASC" : "DESC";
  return `${column} ${direction} NULLS LAST, p.created_at DESC, p.id ${tieDirection}`;
}

function serializeSearchProperty(row) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    propertyPurpose: row.property_purpose,
    propertyType: row.property_type,
    price: row.price,
    currency: row.currency,
    city: row.city,
    state: row.state,
    district: row.district,
    locality: row.locality,
    postalCode: row.postal_code,
    isDemo: row.owner_email?.toLowerCase() === demoOwnerEmail,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    area: row.area,
    areaUnit: row.area_unit,
    furnishingStatus: row.furnishing_status,
    primaryImage: row.primary_image_url
      ? { imageUrl: row.primary_image_url, altText: row.primary_image_alt_text }
      : null,
  };
}

export async function searchPublicProperties(filters) {
  const { where, values } = buildSearchWhere(filters);
  const countResult = await pool.query(
    `SELECT COUNT(*)::bigint AS total
     FROM properties p
     ${locationJoins}
     WHERE ${where}`,
    values,
  );
  const total = Number(countResult.rows[0].total);
  const offset = (filters.page - 1) * filters.limit;
  const limitParameter = `$${values.length + 1}`;
  const offsetParameter = `$${values.length + 2}`;
  const { rows } = await pool.query(
    `SELECT p.id, p.title, p.slug, p.description, p.property_purpose,
            p.property_type, p.price, p.currency, p.city, p.state, p.district,
            p.locality, p.postal_code, p.bedrooms, p.bathrooms, p.area,
            p.area_unit, p.furnishing_status, property_owner.email AS owner_email,
            primary_image.image_url AS primary_image_url,
            primary_image.alt_text AS primary_image_alt_text
     FROM properties p
     ${locationJoins}
     JOIN users property_owner ON property_owner.id = p.owner_id
     LEFT JOIN LATERAL (
       SELECT image.image_url, image.alt_text
       FROM property_images image
       WHERE image.property_id = p.id
       ORDER BY image.is_primary DESC, image.display_order ASC, image.created_at ASC, image.id ASC
       LIMIT 1
     ) primary_image ON TRUE
     WHERE ${where}
     ORDER BY ${orderBy(filters.sortBy, filters.sortOrder)}
     LIMIT ${limitParameter} OFFSET ${offsetParameter}`,
    [...values, filters.limit, offset],
  );
  const totalPages = Math.ceil(total / filters.limit);

  return {
    properties: rows.map(serializeSearchProperty),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages,
      hasNextPage: filters.page < totalPages,
      hasPreviousPage: filters.page > 1,
    },
  };
}
