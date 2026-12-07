import { pool } from "../config/db.js";
import { publicUser } from "./authService.js";

const publicPropertyColumns = `
  p.id, p.title, p.slug, p.description, p.property_purpose,
  p.property_type, p.price, p.currency, p.city, p.state, p.locality,
  p.bedrooms, p.bathrooms, p.area, p.area_unit, p.furnishing_status
`;
const primaryImageColumns = `
  primary_image.image_url AS primary_image_url,
  primary_image.alt_text AS primary_image_alt_text
`;
const primaryImageJoin = `
  LEFT JOIN LATERAL (
    SELECT image.image_url, image.alt_text
    FROM property_images image
    WHERE image.property_id = p.id
    ORDER BY image.is_primary DESC, image.display_order ASC, image.created_at ASC, image.id ASC
    LIMIT 1
  ) primary_image ON TRUE
`;
const publicPropertyStatuses = "('approved', 'active')";

function publicPropertyQuery(additionalColumns = "") {
  const extraColumns = additionalColumns ? `${additionalColumns},` : "";
  return `
    SELECT ${extraColumns} ${publicPropertyColumns}, ${primaryImageColumns}
    FROM properties p
    ${primaryImageJoin}
  `;
}

export class CustomerError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
    this.expose = true;
  }
}

function serializeCustomerProperty(row) {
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
    locality: row.locality,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    area: row.area,
    areaUnit: row.area_unit,
    furnishingStatus: row.furnishing_status,
    primaryImage: row.primary_image_url
      ? { imageUrl: row.primary_image_url, altText: row.primary_image_alt_text }
      : null,
    ...(row.saved_at ? { savedAt: row.saved_at } : {}),
    ...(row.viewed_at ? { viewedAt: row.viewed_at } : {}),
  };
}

async function findCustomer(userId) {
  const { rows } = await pool.query(
    `SELECT id, full_name, email, phone, role, is_active, is_email_verified, created_at, updated_at
     FROM users
     WHERE id = $1 AND role = 'customer'`,
    [userId],
  );
  if (!rows[0]) throw new CustomerError(404, "CUSTOMER_NOT_FOUND", "Customer profile is unavailable.");
  return rows[0];
}

export async function getCustomerProfile(userId) {
  return publicUser(await findCustomer(userId));
}

export async function updateCustomerProfile(userId, fields) {
  const hasPhone = Object.hasOwn(fields, "phone");
  const phone = typeof fields.phone === "string" && fields.phone.trim() ? fields.phone.trim() : null;
  const { rows } = await pool.query(
    `UPDATE users
     SET full_name = $1,
         phone = CASE WHEN $2 THEN $3 ELSE phone END,
         updated_at = NOW()
     WHERE id = $4 AND role = 'customer'
     RETURNING id, full_name, email, phone, role, is_active, is_email_verified, created_at, updated_at`,
    [fields.fullName.trim(), hasPhone, phone, userId],
  );
  if (!rows[0]) throw new CustomerError(404, "CUSTOMER_NOT_FOUND", "Customer profile is unavailable.");
  return publicUser(rows[0]);
}

async function listRecentlyViewed(userId, limit) {
  const { rows } = await pool.query(
    `${publicPropertyQuery("recent.viewed_at AS viewed_at")}
     JOIN customer_recently_viewed recent ON recent.property_id = p.id
     WHERE recent.customer_id = $1
       AND p.property_status IN ${publicPropertyStatuses}
     ORDER BY recent.viewed_at DESC, recent.id DESC
     LIMIT $2`,
    [userId, limit],
  );
  return rows.map(serializeCustomerProperty);
}

export async function getCustomerDashboard(userId) {
  const [profile, countResult, recentlyViewed] = await Promise.all([
    getCustomerProfile(userId),
    pool.query(
      `SELECT COUNT(*)::bigint AS total
       FROM favorites favorite
       JOIN properties property ON property.id = favorite.property_id
       WHERE favorite.user_id = $1
         AND property.property_status IN ${publicPropertyStatuses}`,
      [userId],
    ),
    listRecentlyViewed(userId, 4),
  ]);
  return {
    profile,
    favoriteCount: Number(countResult.rows[0].total),
    recentlyViewed,
  };
}

export async function listCustomerFavorites(userId, { page, limit }) {
  const countQuery = pool.query(
    `SELECT COUNT(*)::bigint AS total
     FROM favorites favorite
     JOIN properties property ON property.id = favorite.property_id
     WHERE favorite.user_id = $1
       AND property.property_status IN ${publicPropertyStatuses}`,
    [userId],
  );
  const offset = (page - 1) * limit;
  const propertiesQuery = pool.query(
    `${publicPropertyQuery()}
     JOIN favorites favorite ON favorite.property_id = p.id
     WHERE favorite.user_id = $1
       AND p.property_status IN ${publicPropertyStatuses}
     ORDER BY favorite.created_at DESC, favorite.id DESC
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset],
  );
  const [countResult, propertiesResult] = await Promise.all([countQuery, propertiesQuery]);
  const total = Number(countResult.rows[0].total);
  const totalPages = Math.ceil(total / limit);

  return {
    favorites: propertiesResult.rows.map(serializeCustomerProperty),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}

export async function checkCustomerFavorite(userId, propertyId) {
  const { rows } = await pool.query(
    `SELECT EXISTS (
       SELECT 1
       FROM favorites favorite
       JOIN properties property ON property.id = favorite.property_id
       WHERE favorite.user_id = $1
         AND favorite.property_id = $2
         AND property.property_status IN ${publicPropertyStatuses}
     ) AS is_favorite`,
    [userId, propertyId],
  );
  return rows[0].is_favorite;
}

export async function addCustomerFavorite(userId, propertyId) {
  const { rows } = await pool.query(
    `WITH eligible_property AS (
       SELECT id
       FROM properties
       WHERE id = $2 AND property_status IN ${publicPropertyStatuses}
     ),
     inserted_favorite AS (
       INSERT INTO favorites (user_id, property_id)
       SELECT $1, eligible_property.id
       FROM eligible_property
       ON CONFLICT (user_id, property_id) DO NOTHING
       RETURNING property_id
     )
     SELECT eligible_property.id AS property_id,
            EXISTS (SELECT 1 FROM inserted_favorite) AS created
     FROM eligible_property`,
    [userId, propertyId],
  );
  if (!rows[0]) throw new CustomerError(404, "PROPERTY_UNAVAILABLE", "This property is not available to save.");
  return { propertyId: rows[0].property_id, created: rows[0].created };
}

export async function removeCustomerFavorite(userId, propertyId) {
  await pool.query(
    "DELETE FROM favorites WHERE user_id = $1 AND property_id = $2",
    [userId, propertyId],
  );
}

export async function recordCustomerPropertyView(userId, propertyId) {
  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const { rowCount: customerCount } = await client.query(
      "SELECT id FROM users WHERE id = $1 AND role = 'customer' FOR UPDATE",
      [userId],
    );
    if (customerCount === 0) {
      throw new CustomerError(404, "CUSTOMER_NOT_FOUND", "Customer profile is unavailable.");
    }

    const { rowCount: propertyCount } = await client.query(
      `SELECT id FROM properties
       WHERE id = $1 AND property_status IN ${publicPropertyStatuses}`,
      [propertyId],
    );
    if (propertyCount === 0) {
      throw new CustomerError(404, "PROPERTY_UNAVAILABLE", "This property is not available to view.");
    }

    const { rows } = await client.query(
      `INSERT INTO customer_recently_viewed (customer_id, property_id)
       VALUES ($1, $2)
       ON CONFLICT (customer_id, property_id)
       DO UPDATE SET viewed_at = EXCLUDED.viewed_at
       RETURNING viewed_at`,
      [userId, propertyId],
    );
    await client.query(
      `DELETE FROM customer_recently_viewed recent
       WHERE recent.customer_id = $1
         AND recent.id IN (
           SELECT id
           FROM customer_recently_viewed
           WHERE customer_id = $1
           ORDER BY viewed_at DESC, id DESC
           OFFSET 20
         )`,
      [userId],
    );

    await client.query("COMMIT");
    transactionStarted = false;
    return rows[0].viewed_at;
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function listCustomerRecentlyViewed(userId) {
  return listRecentlyViewed(userId, 20);
}
