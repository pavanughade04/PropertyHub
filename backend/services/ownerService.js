import { pool } from "../config/db.js";
import { publicUser } from "./authService.js";

export class OwnerError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function getOwnerDashboard(ownerId) {
  const [summaryResult, recentResult] = await Promise.all([
    pool.query(
      `SELECT
         COUNT(*)::int AS total_properties,
         COUNT(*) FILTER (WHERE property_status IN ('approved', 'active'))::int AS active_properties,
         COUNT(*) FILTER (WHERE property_status = 'pending')::int AS pending_properties,
         COUNT(*) FILTER (WHERE property_status = 'rejected')::int AS rejected_properties,
         COUNT(*) FILTER (WHERE property_status = 'inactive')::int AS inactive_properties,
         COUNT(*) FILTER (WHERE property_status = 'sold')::int AS sold_properties,
         COUNT(*) FILTER (WHERE property_status = 'rented')::int AS rented_properties,
         (SELECT COUNT(*)::int
          FROM property_views property_view
          JOIN properties viewed_property ON viewed_property.id = property_view.property_id
          WHERE viewed_property.owner_id = $1) AS total_views,
         (SELECT COUNT(*)::int
          FROM property_views property_view
          JOIN properties viewed_property ON viewed_property.id = property_view.property_id
          WHERE viewed_property.owner_id = $1
            AND property_view.viewed_at >= NOW() - INTERVAL '30 days') AS views_last_30_days,
         (SELECT COUNT(*)::int
          FROM property_inquiries inquiry
          JOIN properties inquiry_property ON inquiry_property.id = inquiry.property_id
          WHERE inquiry_property.owner_id = $1) AS total_inquiries,
         (SELECT COUNT(*)::int
          FROM property_inquiries inquiry
          JOIN properties inquiry_property ON inquiry_property.id = inquiry.property_id
          WHERE inquiry_property.owner_id = $1 AND inquiry.inquiry_status = 'new') AS new_inquiries
       FROM properties
       WHERE owner_id = $1`,
      [ownerId],
    ),
    pool.query(
      `SELECT p.id, p.title, p.slug, p.property_status, p.rejection_reason,
              p.property_purpose, p.price, p.currency, p.city, p.state, p.created_at,
              COALESCE(images.image_count, 0)::int AS image_count,
              COALESCE(views.view_count, 0)::int AS view_count,
              COALESCE(views.views_last_30_days, 0)::int AS views_last_30_days,
              primary_image.image_url AS primary_image_url,
              primary_image.alt_text AS primary_image_alt_text
       FROM properties p
       LEFT JOIN LATERAL (
         SELECT COUNT(*) AS image_count
         FROM property_images image
         WHERE image.property_id = p.id
       ) images ON TRUE
       LEFT JOIN LATERAL (
         SELECT COUNT(*) AS view_count,
                COUNT(*) FILTER (WHERE property_view.viewed_at >= NOW() - INTERVAL '30 days') AS views_last_30_days
         FROM property_views property_view
         WHERE property_view.property_id = p.id
       ) views ON TRUE
       LEFT JOIN LATERAL (
         SELECT image.image_url, image.alt_text
         FROM property_images image
         WHERE image.property_id = p.id
         ORDER BY image.is_primary DESC, image.display_order, image.created_at, image.id
         LIMIT 1
       ) primary_image ON TRUE
       WHERE p.owner_id = $1
       ORDER BY p.created_at DESC, p.id DESC
       LIMIT 5`,
      [ownerId],
    ),
  ]);
  const stats = summaryResult.rows[0];
  return {
    statistics: {
      totalProperties: stats.total_properties,
      activeProperties: stats.active_properties,
      pendingProperties: stats.pending_properties,
      rejectedProperties: stats.rejected_properties,
      inactiveProperties: stats.inactive_properties,
      soldProperties: stats.sold_properties,
      rentedProperties: stats.rented_properties,
      totalViews: stats.total_views,
      viewsLast30Days: stats.views_last_30_days,
      totalInquiries: stats.total_inquiries,
      newInquiries: stats.new_inquiries,
    },
    recentProperties: recentResult.rows.map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      propertyStatus: row.property_status,
      rejectionReason: row.rejection_reason,
      propertyPurpose: row.property_purpose,
      price: row.price,
      currency: row.currency,
      city: row.city,
      state: row.state,
      createdAt: row.created_at,
      imageCount: row.image_count,
      viewCount: row.view_count,
      viewsLast30Days: row.views_last_30_days,
      primaryImage: row.primary_image_url
        ? { imageUrl: row.primary_image_url, altText: row.primary_image_alt_text }
        : null,
    })),
  };
}

export async function getOwnerAnalytics(ownerId) {
  const [summaryResult, trendResult, topPropertiesResult] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS total_views,
              COUNT(*) FILTER (WHERE property_view.viewed_at >= NOW() - INTERVAL '30 days')::int AS views_last_30_days
       FROM property_views property_view
       JOIN properties property ON property.id = property_view.property_id
       WHERE property.owner_id = $1`,
      [ownerId],
    ),
    pool.query(
      `WITH dates AS (
         SELECT generate_series(
           CURRENT_DATE - INTERVAL '29 days',
           CURRENT_DATE,
           INTERVAL '1 day'
         )::date AS view_date
       )
       SELECT TO_CHAR(dates.view_date, 'YYYY-MM-DD') AS view_date,
              COUNT(property_view.id)::int AS view_count
       FROM dates
       LEFT JOIN properties property ON property.owner_id = $1
       LEFT JOIN property_views property_view
         ON property_view.property_id = property.id
        AND property_view.viewed_at >= dates.view_date
        AND property_view.viewed_at < dates.view_date + INTERVAL '1 day'
       GROUP BY dates.view_date
       ORDER BY dates.view_date`,
      [ownerId],
    ),
    pool.query(
      `SELECT property.id, property.title, property.slug, property.property_status,
              property.city, property.state,
              COUNT(property_view.id)::int AS total_views,
              COUNT(property_view.id) FILTER (WHERE property_view.viewed_at >= NOW() - INTERVAL '30 days')::int AS views_last_30_days
       FROM properties property
       LEFT JOIN property_views property_view ON property_view.property_id = property.id
       WHERE property.owner_id = $1
       GROUP BY property.id
       ORDER BY total_views DESC, property.created_at DESC, property.id DESC
       LIMIT 10`,
      [ownerId],
    ),
  ]);
  const summary = summaryResult.rows[0];
  return {
    totalViews: summary.total_views,
    viewsLast30Days: summary.views_last_30_days,
    viewsByDay: trendResult.rows.map((row) => ({
      date: row.view_date,
      views: row.view_count,
    })),
    properties: topPropertiesResult.rows.map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      propertyStatus: row.property_status,
      city: row.city,
      state: row.state,
      totalViews: row.total_views,
      viewsLast30Days: row.views_last_30_days,
    })),
  };
}

async function findOwnerProfile(ownerId) {
  const { rows } = await pool.query(
    `SELECT id, full_name, email, phone, role, is_active, is_email_verified, created_at, updated_at
     FROM users
     WHERE id = $1 AND role = 'owner'`,
    [ownerId],
  );
  if (!rows[0]) throw new OwnerError(404, "OWNER_NOT_FOUND", "Owner profile is unavailable.");
  return rows[0];
}

export async function getOwnerProfile(ownerId) {
  return publicUser(await findOwnerProfile(ownerId));
}

export async function updateOwnerProfile(ownerId, fields) {
  const hasPhone = Object.hasOwn(fields, "phone");
  const phone = typeof fields.phone === "string" && fields.phone.trim() ? fields.phone.trim() : null;
  const { rows } = await pool.query(
    `UPDATE users
     SET full_name = $1,
         phone = CASE WHEN $2 THEN $3 ELSE phone END,
         updated_at = NOW()
     WHERE id = $4 AND role = 'owner'
     RETURNING id, full_name, email, phone, role, is_active, is_email_verified, created_at, updated_at`,
    [fields.fullName.trim(), hasPhone, phone, ownerId],
  );
  if (!rows[0]) throw new OwnerError(404, "OWNER_NOT_FOUND", "Owner profile is unavailable.");
  return publicUser(rows[0]);
}
