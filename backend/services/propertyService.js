import { pool } from "../config/db.js";
import { randomUUID } from "node:crypto";

const maxImagesPerProperty = 12;

export class PropertyError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
    this.expose = true;
  }
}

const detailQuery = `
  SELECT p.id, p.owner_id, p.title, p.slug, p.description, p.property_purpose,
         p.property_type, p.price, p.currency, p.bedrooms, p.bathrooms,
         p.balconies, p.area, p.area_unit, p.furnishing_status, p.parking_spaces,
         p.floor_number, p.total_floors, p.address, p.locality, p.city, p.district,
         p.state, p.postal_code, p.country, p.latitude, p.longitude,
         p.property_status, p.rejection_reason, p.reviewed_by, p.reviewed_at,
         p.created_at, p.updated_at, owner.full_name AS owner_full_name,
         COALESCE((
           SELECT json_agg(
             json_build_object(
               'id', image.id,
               'imageUrl', image.image_url,
               'cloudinaryPublicId', image.cloudinary_public_id,
               'altText', image.alt_text,
               'displayOrder', image.display_order,
               'isPrimary', image.is_primary,
               'createdAt', image.created_at
             )
             ORDER BY image.display_order, image.created_at, image.id
           )
           FROM property_images image
           WHERE image.property_id = p.id
         ), '[]'::json) AS images,
         COALESCE((
           SELECT json_agg(
             json_build_object(
               'id', amenity.id,
               'name', amenity.name,
               'slug', amenity.slug,
               'category', amenity.category
             )
             ORDER BY amenity.name
           )
           FROM property_amenities property_amenity
           JOIN amenities amenity ON amenity.id = property_amenity.amenity_id
           WHERE property_amenity.property_id = p.id
         ), '[]'::json) AS amenities
  FROM properties p
  JOIN users owner ON owner.id = p.owner_id
`;

function serializeImage(image, { publicView = false } = {}) {
  const { cloudinaryPublicId, ...safeImage } = image;
  return publicView ? safeImage : { ...safeImage, cloudinaryPublicId };
}

function serializeProperty(row, { publicView = false } = {}) {
  const property = {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    propertyPurpose: row.property_purpose,
    propertyType: row.property_type,
    price: row.price,
    currency: row.currency,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    balconies: row.balconies,
    area: row.area,
    areaUnit: row.area_unit,
    furnishingStatus: row.furnishing_status,
    parkingSpaces: row.parking_spaces,
    floorNumber: row.floor_number,
    totalFloors: row.total_floors,
    address: row.address,
    locality: row.locality,
    city: row.city,
    district: row.district,
    state: row.state,
    postalCode: row.postal_code,
    country: row.country,
    latitude: row.latitude,
    longitude: row.longitude,
    propertyStatus: row.property_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    owner: { fullName: row.owner_full_name },
    images: (row.images ?? []).map((image) => serializeImage(image, { publicView })),
    amenities: row.amenities ?? [],
  };

  if (!publicView) {
    property.ownerId = row.owner_id;
    property.rejectionReason = row.rejection_reason;
    property.reviewedBy = row.reviewed_by;
    property.reviewedAt = row.reviewed_at;
  }

  return property;
}

async function getDetail(client, whereClause, values, options) {
  const { rows } = await client.query(`${detailQuery} WHERE ${whereClause}`, values);
  return rows[0] ? serializeProperty(rows[0], options) : null;
}

async function withTransaction(operation) {
  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;
    const result = await operation(client);
    await client.query("COMMIT");
    transactionStarted = false;
    return result;
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function slugBase(title) {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180)
    .replace(/-+$/g, "");
  return base || "property";
}

async function createUniqueSlug(client, title) {
  const base = slugBase(title);
  for (let suffix = 0; suffix < 1000; suffix += 1) {
    const candidate = suffix === 0 ? base : `${base}-${suffix}`;
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [candidate]);
    const { rowCount } = await client.query("SELECT 1 FROM properties WHERE slug = $1", [candidate]);
    if (rowCount === 0) return candidate;
  }
  return `${base.slice(0, 175)}-${randomUUID()}`;
}

async function ensureAmenitiesExist(client, amenityIds) {
  if (amenityIds.length === 0) return;
  const { rowCount } = await client.query(
    "SELECT id FROM amenities WHERE id = ANY($1::uuid[])",
    [amenityIds],
  );
  if (rowCount !== amenityIds.length) {
    throw new PropertyError(400, "INVALID_AMENITY", "One or more selected amenities are unavailable.");
  }
}

async function setPropertyAmenities(client, propertyId, amenityIds) {
  await client.query("DELETE FROM property_amenities WHERE property_id = $1", [propertyId]);
  if (amenityIds.length > 0) {
    await client.query(
      `INSERT INTO property_amenities (property_id, amenity_id)
       SELECT $1, unnest($2::uuid[])`,
      [propertyId, amenityIds],
    );
  }
}

function assertEditable(status) {
  if (status === "sold" || status === "rented") {
    throw new PropertyError(409, "PROPERTY_FINALIZED", "Sold or rented properties cannot be edited.");
  }
}

async function lockOwnedProperty(client, ownerId, propertyId) {
  const { rows } = await client.query(
    `SELECT property_status
     FROM properties
     WHERE id = $1 AND owner_id = $2
     FOR UPDATE`,
    [propertyId, ownerId],
  );
  if (!rows[0]) {
    throw new PropertyError(404, "PROPERTY_NOT_FOUND", "Property was not found.");
  }
  assertEditable(rows[0].property_status);
}

async function markForReview(client, propertyId) {
  await client.query(
    `UPDATE properties
     SET property_status = 'pending',
         rejection_reason = NULL,
         reviewed_by = NULL,
         reviewed_at = NULL,
         updated_at = NOW()
     WHERE id = $1`,
    [propertyId],
  );
}

async function insertProperty(client, ownerId, data, slug) {
  const { rows } = await client.query(
    `INSERT INTO properties (
       owner_id, title, slug, description, property_purpose, property_type, price,
       bedrooms, bathrooms, balconies, area, area_unit, furnishing_status,
       parking_spaces, floor_number, total_floors, address, locality, city,
       district, state, postal_code, latitude, longitude, property_status
     )
     VALUES (
       $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
       $16, $17, $18, $19, $20, $21, $22, $23, $24, 'pending'
     )
     RETURNING id`,
    [
      ownerId,
      data.title,
      slug,
      data.description || null,
      data.propertyPurpose,
      data.propertyType,
      data.price,
      data.bedrooms,
      data.bathrooms,
      data.balconies,
      data.area,
      data.areaUnit,
      data.furnishingStatus,
      data.parkingSpaces,
      data.floorNumber,
      data.totalFloors,
      data.address,
      data.locality,
      data.city,
      data.district,
      data.state,
      data.postalCode,
      data.latitude,
      data.longitude,
    ],
  );
  return rows[0].id;
}

export async function listOwnerProperties(ownerId) {
  const { rows } = await pool.query(
    `WITH owner_properties AS (
       ${detailQuery}
       WHERE p.owner_id = $1
     )
     SELECT owner_properties.*,
            COALESCE(views.view_count, 0)::int AS view_count
     FROM owner_properties
     LEFT JOIN LATERAL (
       SELECT COUNT(*) AS view_count
       FROM property_views view
       WHERE view.property_id = owner_properties.id
     ) views ON TRUE
     ORDER BY owner_properties.updated_at DESC, owner_properties.created_at DESC`,
    [ownerId],
  );
  return rows.map((row) => ({ ...serializeProperty(row), viewCount: row.view_count }));
}

export async function getOwnerProperty(ownerId, propertyId) {
  const property = await getDetail(pool, "p.id = $1 AND p.owner_id = $2", [propertyId, ownerId]);
  if (!property) throw new PropertyError(404, "PROPERTY_NOT_FOUND", "Property was not found.");
  return property;
}

export async function createOwnerProperty(ownerId, data) {
  return withTransaction(async (client) => {
    await ensureAmenitiesExist(client, data.amenities);
    const slug = await createUniqueSlug(client, data.title);
    const propertyId = await insertProperty(client, ownerId, data, slug);
    await setPropertyAmenities(client, propertyId, data.amenities);
    return getDetail(client, "p.id = $1", [propertyId]);
  });
}

export async function updateOwnerProperty(ownerId, propertyId, data) {
  return withTransaction(async (client) => {
    await lockOwnedProperty(client, ownerId, propertyId);
    await ensureAmenitiesExist(client, data.amenities);
    await client.query(
      `UPDATE properties
       SET title = $1,
           description = $2,
           property_purpose = $3,
           property_type = $4,
           price = $5,
           bedrooms = $6,
           bathrooms = $7,
           balconies = $8,
           area = $9,
           area_unit = $10,
           furnishing_status = $11,
           parking_spaces = $12,
           floor_number = $13,
           total_floors = $14,
           address = $15,
           locality = $16,
           city = $17,
           district = $18,
           state = $19,
           postal_code = $20,
           latitude = $21,
           longitude = $22,
           property_status = 'pending',
           rejection_reason = NULL,
           reviewed_by = NULL,
           reviewed_at = NULL,
           updated_at = NOW()
       WHERE id = $23 AND owner_id = $24`,
      [
        data.title,
        data.description || null,
        data.propertyPurpose,
        data.propertyType,
        data.price,
        data.bedrooms,
        data.bathrooms,
        data.balconies,
        data.area,
        data.areaUnit,
        data.furnishingStatus,
        data.parkingSpaces,
        data.floorNumber,
        data.totalFloors,
        data.address,
        data.locality,
        data.city,
        data.district,
        data.state,
        data.postalCode,
        data.latitude,
        data.longitude,
        propertyId,
        ownerId,
      ],
    );
    await setPropertyAmenities(client, propertyId, data.amenities);
    return getDetail(client, "p.id = $1", [propertyId]);
  });
}

export async function updateOwnerAvailability(ownerId, propertyId, status) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT property_status, property_purpose, reviewed_by, reviewed_at
       FROM properties
       WHERE id = $1 AND owner_id = $2
       FOR UPDATE`,
      [propertyId, ownerId],
    );
    const property = rows[0];
    if (!property) {
      throw new PropertyError(404, "PROPERTY_NOT_FOUND", "Property was not found.");
    }
    if (property.property_status === status) {
      return getDetail(client, "p.id = $1 AND p.owner_id = $2", [propertyId, ownerId]);
    }
    if (property.property_status === "sold" || property.property_status === "rented") {
      throw new PropertyError(409, "PROPERTY_FINALIZED", "Sold or rented listings cannot be reopened.");
    }
    if (
      !["approved", "active", "inactive"].includes(property.property_status)
      || !property.reviewed_by
      || !property.reviewed_at
    ) {
      throw new PropertyError(409, "INVALID_PROPERTY_STATUS", "Only admin-approved listings can change availability.");
    }
    if (status === "sold" && property.property_purpose !== "sale") {
      throw new PropertyError(409, "INVALID_AVAILABILITY", "Only a sale listing can be marked sold.");
    }
    if (status === "rented" && property.property_purpose !== "rent") {
      throw new PropertyError(409, "INVALID_AVAILABILITY", "Only a rental listing can be marked rented.");
    }
    await client.query(
      `UPDATE properties
       SET property_status = $1, updated_at = NOW()
       WHERE id = $2 AND owner_id = $3`,
      [status, propertyId, ownerId],
    );
    return getDetail(client, "p.id = $1 AND p.owner_id = $2", [propertyId, ownerId]);
  });
}

export async function deleteOwnerProperty(ownerId, propertyId) {
  await withTransaction(async (client) => {
    const { rowCount } = await client.query(
      "DELETE FROM properties WHERE id = $1 AND owner_id = $2",
      [propertyId, ownerId],
    );
    if (rowCount === 0) {
      throw new PropertyError(404, "PROPERTY_NOT_FOUND", "Property was not found.");
    }
  });
}

export async function addOwnerImage(ownerId, propertyId, data) {
  return withTransaction(async (client) => {
    await lockOwnedProperty(client, ownerId, propertyId);
    const { rows: countRows } = await client.query(
      "SELECT COUNT(*)::int AS count FROM property_images WHERE property_id = $1",
      [propertyId],
    );
    const existingCount = countRows[0].count;
    if (existingCount >= maxImagesPerProperty) {
      throw new PropertyError(409, "IMAGE_LIMIT_REACHED", `A property can have at most ${maxImagesPerProperty} images.`);
    }

    const isPrimary = data.isPrimary ?? existingCount === 0;
    if (isPrimary) {
      await client.query("UPDATE property_images SET is_primary = FALSE WHERE property_id = $1", [propertyId]);
    }
    const { rows } = await client.query(
      `INSERT INTO property_images (property_id, image_url, alt_text, display_order, is_primary)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, image_url, alt_text, display_order, is_primary, created_at`,
      [propertyId, data.imageUrl, data.altText || null, data.displayOrder ?? existingCount, isPrimary],
    );
    await markForReview(client, propertyId);
    const image = rows[0];
    return {
      id: image.id,
      imageUrl: image.image_url,
      altText: image.alt_text,
      displayOrder: image.display_order,
      isPrimary: image.is_primary,
      createdAt: image.created_at,
    };
  });
}

export async function setOwnerPrimaryImage(ownerId, propertyId, imageId) {
  return withTransaction(async (client) => {
    await lockOwnedProperty(client, ownerId, propertyId);
    const { rows } = await client.query(
      "SELECT id, is_primary FROM property_images WHERE id = $1 AND property_id = $2",
      [imageId, propertyId],
    );
    if (!rows[0]) throw new PropertyError(404, "IMAGE_NOT_FOUND", "Property image was not found.");
    if (!rows[0].is_primary) {
      await client.query("UPDATE property_images SET is_primary = FALSE WHERE property_id = $1", [propertyId]);
      await client.query("UPDATE property_images SET is_primary = TRUE WHERE id = $1", [imageId]);
      await markForReview(client, propertyId);
    }
  });
}

export async function deleteOwnerImage(ownerId, propertyId, imageId) {
  return withTransaction(async (client) => {
    await lockOwnedProperty(client, ownerId, propertyId);
    const { rows } = await client.query(
      `SELECT id, is_primary, cloudinary_public_id
       FROM property_images
       WHERE id = $1 AND property_id = $2`,
      [imageId, propertyId],
    );
    const image = rows[0];
    if (!image) throw new PropertyError(404, "IMAGE_NOT_FOUND", "Property image was not found.");
    if (image.cloudinary_public_id) {
      throw new PropertyError(
        409,
        "REMOTE_IMAGE_CLEANUP_UNAVAILABLE",
        "This image is managed by a remote provider and cannot be removed without its cleanup integration.",
      );
    }

    await client.query("DELETE FROM property_images WHERE id = $1", [imageId]);
    if (image.is_primary) {
      const { rows: nextImages } = await client.query(
        `SELECT id
         FROM property_images
         WHERE property_id = $1
         ORDER BY display_order, created_at, id
         LIMIT 1`,
        [propertyId],
      );
      if (nextImages[0]) {
        await client.query("UPDATE property_images SET is_primary = TRUE WHERE id = $1", [nextImages[0].id]);
      }
    }
    await markForReview(client, propertyId);
  });
}

export async function listPendingProperties() {
  const { rows } = await pool.query(
    `${detailQuery}
     WHERE p.property_status = 'pending'
     ORDER BY p.created_at ASC`,
  );
  return rows.map((row) => serializeProperty(row));
}

export async function getAdminProperty(propertyId) {
  const property = await getDetail(pool, "p.id = $1", [propertyId]);
  if (!property) throw new PropertyError(404, "PROPERTY_NOT_FOUND", "Property was not found.");
  return property;
}

async function reviewPendingProperty(propertyId, adminId, status, rejectionReason = null) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      "SELECT property_status FROM properties WHERE id = $1 FOR UPDATE",
      [propertyId],
    );
    if (!rows[0]) throw new PropertyError(404, "PROPERTY_NOT_FOUND", "Property was not found.");
    if (rows[0].property_status !== "pending") {
      throw new PropertyError(409, "INVALID_PROPERTY_STATUS", "Only pending properties can be reviewed.");
    }
    await client.query(
      `UPDATE properties
       SET property_status = $1,
           reviewed_by = $2,
           reviewed_at = NOW(),
           rejection_reason = $3,
           updated_at = NOW()
       WHERE id = $4`,
      [status, adminId, rejectionReason, propertyId],
    );
    await client.query(
      `INSERT INTO admin_audit_logs
       (admin_id, action_type, target_type, target_id, metadata)
       VALUES ($1, $2, 'property', $3, $4::jsonb)`,
      [
        adminId,
        status === "approved" ? "property.approve" : "property.reject",
        propertyId,
        JSON.stringify(rejectionReason ? { reason: rejectionReason } : {}),
      ],
    );
    return getDetail(client, "p.id = $1", [propertyId]);
  });
}

export function approveProperty(propertyId, adminId) {
  return reviewPendingProperty(propertyId, adminId, "approved");
}

export function rejectProperty(propertyId, adminId, reason) {
  return reviewPendingProperty(propertyId, adminId, "rejected", reason);
}

export async function getPublicProperty(slug) {
  const property = await getDetail(
    pool,
    "p.slug = $1 AND p.property_status IN ('approved', 'active')",
    [slug],
    { publicView: true },
  );
  if (!property) throw new PropertyError(404, "PROPERTY_NOT_FOUND", "Property was not found.");
  return property;
}

export async function listAmenities() {
  const { rows } = await pool.query(
    "SELECT id, name, slug, category FROM amenities ORDER BY category, name",
  );
  return rows;
}
