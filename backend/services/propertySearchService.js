import { pool } from "../config/db.js";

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
    )`);
  }

  addTextFilter("p.city", filters.city);
  addTextFilter("p.state", filters.state);
  addTextFilter("p.district", filters.district);
  addTextFilter("p.locality", filters.locality);
  addTextFilter("p.postal_code", filters.postalCode);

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
            p.area_unit, p.furnishing_status,
            primary_image.image_url AS primary_image_url,
            primary_image.alt_text AS primary_image_alt_text
     FROM properties p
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
