import { pool } from "../config/db.js";

export class InquiryError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function serializeInquiry(row) {
  return {
    id: row.id,
    propertyId: row.property_id,
    propertyTitle: row.property_title,
    propertySlug: row.property_slug,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    message: row.message,
    status: row.inquiry_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const inquirySelect = `
  SELECT inquiry.id, inquiry.property_id, property.title AS property_title,
         property.slug AS property_slug, inquiry.customer_name, inquiry.customer_email,
         inquiry.customer_phone, inquiry.message, inquiry.inquiry_status,
         inquiry.created_at, inquiry.updated_at
  FROM property_inquiries inquiry
  JOIN properties property ON property.id = inquiry.property_id
`;

export async function createPropertyInquiry(propertyId, { authUser, body }) {
  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;
    const { rows: properties } = await client.query(
      `SELECT owner_id
       FROM properties
       WHERE id = $1 AND property_status IN ('approved', 'active')
       FOR KEY SHARE`,
      [propertyId],
    );
    if (!properties[0]) {
      throw new InquiryError(404, "PROPERTY_NOT_FOUND", "Property was not found.");
    }
    if (authUser?.role === "owner" && authUser.id === properties[0].owner_id) {
      throw new InquiryError(403, "OWNER_SELF_INQUIRY", "Owners cannot submit inquiries for their own listings.");
    }

    const isCustomer = authUser?.role === "customer";
    const customerName = isCustomer ? authUser.full_name : body.name;
    const customerEmail = isCustomer ? authUser.email : body.email;
    const customerPhone = isCustomer ? authUser.phone : body.phone || null;
    const customerId = isCustomer ? authUser.id : null;
    const { rows } = await client.query(
      `INSERT INTO property_inquiries (
         property_id, customer_id, customer_name, customer_email, customer_phone, message
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, inquiry_status, created_at`,
      [propertyId, customerId, customerName, customerEmail, customerPhone, body.message],
    );
    await client.query("COMMIT");
    transactionStarted = false;
    return { id: rows[0].id, status: rows[0].inquiry_status, createdAt: rows[0].created_at };
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function listOwnerInquiries(ownerId, { page, limit, status }) {
  const values = [ownerId];
  let statusFilter = "";
  if (status) {
    values.push(status);
    statusFilter = `AND inquiry.inquiry_status = $${values.length}`;
  }
  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM property_inquiries inquiry
     JOIN properties property ON property.id = inquiry.property_id
     WHERE property.owner_id = $1 ${statusFilter}`,
    values,
  );
  const total = countResult.rows[0].total;
  values.push(limit, (page - 1) * limit);
  const { rows } = await pool.query(
    `${inquirySelect}
     WHERE property.owner_id = $1 ${statusFilter}
     ORDER BY inquiry.created_at DESC, inquiry.id DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values,
  );
  return {
    inquiries: rows.map(serializeInquiry),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
}

export async function getOwnerInquiry(ownerId, inquiryId) {
  const { rows } = await pool.query(
    `${inquirySelect}
     WHERE inquiry.id = $1 AND property.owner_id = $2`,
    [inquiryId, ownerId],
  );
  if (!rows[0]) throw new InquiryError(404, "INQUIRY_NOT_FOUND", "Inquiry was not found.");
  return serializeInquiry(rows[0]);
}

export async function updateOwnerInquiryStatus(ownerId, inquiryId, status) {
  const { rowCount } = await pool.query(
    `UPDATE property_inquiries inquiry
     SET inquiry_status = $1, updated_at = NOW()
     WHERE inquiry.id = $2
       AND EXISTS (
         SELECT 1
         FROM properties property
         WHERE property.id = inquiry.property_id AND property.owner_id = $3
       )`,
    [status, inquiryId, ownerId],
  );
  if (!rowCount) throw new InquiryError(404, "INQUIRY_NOT_FOUND", "Inquiry was not found.");
  return getOwnerInquiry(ownerId, inquiryId);
}
