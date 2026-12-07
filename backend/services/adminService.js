import bcrypt from "bcrypt";
import { pool } from "../config/db.js";
import { hashPassword, publicUser } from "./authService.js";

export class AdminError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function insertAudit(client, adminId, actionType, targetType, targetId, metadata = {}) {
  await client.query(
    `INSERT INTO admin_audit_logs (admin_id, action_type, target_type, target_id, metadata)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [adminId, actionType, targetType, targetId, JSON.stringify(metadata)],
  );
}

export async function getAdminDashboard() {
  const [counts, recentUsers, recentProperties, latestInquiries, audit, distributions] = await Promise.all([
    pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM users) AS total_users,
        (SELECT COUNT(*)::int FROM users WHERE role = 'customer') AS total_customers,
        (SELECT COUNT(*)::int FROM users WHERE role = 'owner') AS total_owners,
        (SELECT COUNT(*)::int FROM users WHERE is_active) AS active_users,
        (SELECT COUNT(*)::int FROM users WHERE NOT is_active) AS inactive_users,
        (SELECT COUNT(*)::int FROM properties) AS total_properties,
        (SELECT COUNT(*)::int FROM properties WHERE property_status = 'pending') AS pending_properties,
        (SELECT COUNT(*)::int FROM properties WHERE property_status IN ('approved', 'active')) AS approved_properties,
        (SELECT COUNT(*)::int FROM properties WHERE property_status = 'rejected') AS rejected_properties,
        (SELECT COUNT(*)::int FROM properties WHERE property_status = 'sold') AS sold_properties,
        (SELECT COUNT(*)::int FROM properties WHERE property_status = 'rented') AS rented_properties,
        (SELECT COUNT(*)::int FROM property_inquiries) AS total_inquiries,
        (SELECT COUNT(*)::int FROM property_inquiries WHERE inquiry_status = 'new') AS new_inquiries,
        (SELECT COUNT(*)::int FROM property_views) AS total_views
    `),
    pool.query(`
      SELECT id, full_name, email, role, is_active, created_at
      FROM users
      ORDER BY created_at DESC, id DESC LIMIT 5
    `),
    pool.query(`
      SELECT p.id, p.title, p.slug, p.property_status, p.created_at,
             u.full_name AS owner_name
      FROM properties p JOIN users u ON u.id = p.owner_id
      ORDER BY p.created_at DESC, p.id DESC LIMIT 5
    `),
    pool.query(`
      SELECT i.id, i.customer_name, i.inquiry_status, i.created_at,
             p.title AS property_title
      FROM property_inquiries i JOIN properties p ON p.id = i.property_id
      ORDER BY i.created_at DESC, i.id DESC LIMIT 5
    `),
    pool.query(`
      SELECT a.id, a.action_type, a.target_type, a.target_id, a.metadata, a.created_at,
             u.full_name AS admin_name
      FROM admin_audit_logs a JOIN users u ON u.id = a.admin_id
      ORDER BY a.created_at DESC, a.id DESC LIMIT 8
    `).catch(() => ({ rows: [] })),
    pool.query(`
      SELECT property_status, COUNT(*)::int AS count
      FROM properties GROUP BY property_status
      UNION ALL
      SELECT 'customer' AS property_status, COUNT(*)::int FROM users WHERE role = 'customer'
    `),
  ]);

  const countsRow = counts.rows[0];
  const roleResult = await pool.query(`
    SELECT role, COUNT(*)::int AS count FROM users GROUP BY role
  `);
  return {
    statistics: {
      totalUsers: countsRow.total_users,
      totalCustomers: countsRow.total_customers,
      totalOwners: countsRow.total_owners,
      activeUsers: countsRow.active_users,
      inactiveUsers: countsRow.inactive_users,
      totalProperties: countsRow.total_properties,
      pendingProperties: countsRow.pending_properties,
      approvedProperties: countsRow.approved_properties,
      rejectedProperties: countsRow.rejected_properties,
      soldProperties: countsRow.sold_properties,
      rentedProperties: countsRow.rented_properties,
      totalInquiries: countsRow.total_inquiries,
      newInquiries: countsRow.new_inquiries,
      totalViews: countsRow.total_views,
    },
    recentUsers: recentUsers.rows.map((r) => ({ id: r.id, fullName: r.full_name, email: r.email, role: r.role, isActive: r.is_active, createdAt: r.created_at })),
    recentProperties: recentProperties.rows.map((r) => ({ id: r.id, title: r.title, slug: r.slug, propertyStatus: r.property_status, ownerName: r.owner_name, createdAt: r.created_at })),
    latestInquiries: latestInquiries.rows.map((r) => ({ id: r.id, customerName: r.customer_name, status: r.inquiry_status, propertyTitle: r.property_title, createdAt: r.created_at })),
    recentActivities: audit.rows.map((r) => ({ id: r.id, actionType: r.action_type, targetType: r.target_type, targetId: r.target_id, metadata: r.metadata, adminName: r.admin_name, createdAt: r.created_at })),
    propertyStatusDistribution: distributions.rows.filter((r) => ["pending", "approved", "active", "inactive", "rejected", "sold", "rented"].includes(r.property_status)).map((r) => ({ status: r.property_status, count: r.count })),
    userRoleDistribution: roleResult.rows.map((r) => ({ role: r.role, count: r.count })),
  };
}

export async function listAdminUsers(filters) {
  const values = [];
  const clauses = ["role IN ('customer', 'owner')"];
  if (filters.q) {
    values.push(`%${filters.q}%`);
    clauses.push(`(full_name ILIKE $${values.length} OR email ILIKE $${values.length} OR COALESCE(phone, '') ILIKE $${values.length})`);
  }
  if (filters.role) {
    values.push(filters.role);
    clauses.push(`role = $${values.length}`);
  }
  if (filters.status) {
    values.push(filters.status === "active");
    clauses.push(`is_active = $${values.length}`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM users ${where}`, values);
  values.push(filters.limit, (filters.page - 1) * filters.limit);
  const order = filters.sort === "oldest" ? "created_at ASC" : "created_at DESC";
  const { rows } = await pool.query(`
    SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_active, u.is_email_verified, u.created_at, u.updated_at,
           (SELECT COUNT(*)::int FROM properties p WHERE p.owner_id = u.id) AS property_count,
           (SELECT COUNT(*)::int FROM favorites f WHERE f.user_id = u.id) AS favorite_count,
           (SELECT COUNT(*)::int FROM customer_recently_viewed r WHERE r.customer_id = u.id) AS recent_view_count
    FROM users u ${where}
    ORDER BY u.${order}, u.id DESC
    LIMIT $${values.length - 1} OFFSET $${values.length}
  `, values);
  const total = count.rows[0].total;
  return {
    users: rows.map((r) => ({ id: r.id, fullName: r.full_name, email: r.email, phone: r.phone, role: r.role, isActive: r.is_active, isEmailVerified: r.is_email_verified, createdAt: r.created_at, updatedAt: r.updated_at, propertyCount: r.property_count, favoriteCount: r.favorite_count, recentViewCount: r.recent_view_count })),
    pagination: { page: filters.page, limit: filters.limit, total, totalPages: Math.ceil(total / filters.limit), hasNextPage: filters.page * filters.limit < total, hasPreviousPage: filters.page > 1 },
  };
}

export async function getAdminUser(userId) {
  const { rows } = await pool.query(`
    SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_active, u.is_email_verified, u.created_at, u.updated_at,
      (SELECT COUNT(*)::int FROM properties p WHERE p.owner_id = u.id) AS property_count,
      (SELECT COUNT(*)::int FROM favorites f WHERE f.user_id = u.id) AS favorite_count,
      (SELECT COUNT(*)::int FROM customer_recently_viewed r WHERE r.customer_id = u.id) AS recent_view_count,
      (SELECT COUNT(*)::int FROM property_inquiries i WHERE i.customer_id = u.id) AS inquiry_count
    FROM users u WHERE u.id = $1 AND u.role IN ('customer', 'owner')
  `, [userId]);
  if (!rows[0]) throw new AdminError(404, "USER_NOT_FOUND", "User was not found.");
  const r = rows[0];
  return { id: r.id, fullName: r.full_name, email: r.email, phone: r.phone, role: r.role, isActive: r.is_active, isEmailVerified: r.is_email_verified, createdAt: r.created_at, updatedAt: r.updated_at, propertyCount: r.property_count, favoriteCount: r.favorite_count, recentViewCount: r.recent_view_count, inquiryCount: r.inquiry_count };
}

export async function setAdminUserStatus(adminId, targetId, isActive) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (targetId === adminId) throw new AdminError(403, "SELF_STATUS_CHANGE", "Administrators cannot change their own account status.");
    const { rows } = await client.query(
      `SELECT id, role, is_active FROM users WHERE id = $1 AND role IN ('customer', 'owner') FOR UPDATE`,
      [targetId],
    );
    if (!rows[0]) throw new AdminError(404, "USER_NOT_FOUND", "User was not found.");
    const { rows: updated } = await client.query(
      `UPDATE users SET is_active = $1, updated_at = NOW() WHERE id = $2
       RETURNING id, full_name, email, phone, role, is_active, is_email_verified, created_at, updated_at`,
      [isActive, targetId],
    );
    await insertAudit(client, adminId, isActive ? "user.activate" : "user.deactivate", "user", targetId, { role: rows[0].role });
    await client.query("COMMIT");
    return publicUser(updated[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function listAdminProperties(filters) {
  const values = [];
  const clauses = [];
  if (filters.q) {
    values.push(`%${filters.q}%`);
    clauses.push(`(p.title ILIKE $${values.length} OR p.city ILIKE $${values.length} OR u.full_name ILIKE $${values.length})`);
  }
  if (filters.status) { values.push(filters.status); clauses.push(`p.property_status = $${values.length}`); }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM properties p JOIN users u ON u.id = p.owner_id ${where}`, values);
  values.push(filters.limit, (filters.page - 1) * filters.limit);
  const { rows } = await pool.query(`
    SELECT p.id, p.title, p.slug, p.property_status, p.rejection_reason, p.property_purpose, p.property_type,
           p.price, p.currency, p.city, p.state, p.created_at, p.updated_at,
           u.id AS owner_id, u.full_name AS owner_name, u.email AS owner_email
    FROM properties p JOIN users u ON u.id = p.owner_id
    ${where}
    ORDER BY p.created_at DESC, p.id DESC
    LIMIT $${values.length - 1} OFFSET $${values.length}
  `, values);
  const total = count.rows[0].total;
  return { properties: rows, pagination: { page: filters.page, limit: filters.limit, total, totalPages: Math.ceil(total / filters.limit), hasNextPage: filters.page * filters.limit < total, hasPreviousPage: filters.page > 1 } };
}

export async function listAdminInquiries(filters) {
  const values = [];
  const clauses = [];
  if (filters.q) {
    values.push(`%${filters.q}%`);
    clauses.push(`(p.title ILIKE $${values.length} OR i.customer_name ILIKE $${values.length} OR i.customer_email ILIKE $${values.length} OR u.full_name ILIKE $${values.length})`);
  }
  if (filters.status) { values.push(filters.status); clauses.push(`i.inquiry_status = $${values.length}`); }
  if (filters.from) { values.push(filters.from); clauses.push(`i.created_at >= $${values.length}::timestamptz`); }
  if (filters.to) { values.push(filters.to); clauses.push(`i.created_at < ($${values.length}::timestamptz + INTERVAL '1 day')`); }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM property_inquiries i JOIN properties p ON p.id=i.property_id JOIN users u ON u.id=p.owner_id ${where}`, values);
  values.push(filters.limit, (filters.page - 1) * filters.limit);
  const { rows } = await pool.query(`
    SELECT i.id, i.property_id, i.customer_name, i.customer_email, i.customer_phone, i.message,
           i.inquiry_status, i.created_at, i.updated_at,
           p.title AS property_title, p.slug AS property_slug,
           u.id AS owner_id, u.full_name AS owner_name, u.email AS owner_email
    FROM property_inquiries i
    JOIN properties p ON p.id=i.property_id
    JOIN users u ON u.id=p.owner_id
    ${where}
    ORDER BY i.created_at DESC, i.id DESC
    LIMIT $${values.length - 1} OFFSET $${values.length}
  `, values);
  const total = count.rows[0].total;
  return { inquiries: rows.map((r) => ({ id:r.id, propertyId:r.property_id, propertyTitle:r.property_title, propertySlug:r.property_slug, customerName:r.customer_name, customerEmail:r.customer_email, customerPhone:r.customer_phone, message:r.message, status:r.inquiry_status, owner:{id:r.owner_id,fullName:r.owner_name,email:r.owner_email}, createdAt:r.created_at, updatedAt:r.updated_at })), pagination:{page:filters.page,limit:filters.limit,total,totalPages:Math.ceil(total/filters.limit),hasNextPage:filters.page*filters.limit<total,hasPreviousPage:filters.page>1} };
}

export async function getAdminInquiries(inquiryId) {
  const { rows } = await pool.query(`
    SELECT i.*, p.title AS property_title, p.slug AS property_slug, p.property_status,
           u.id AS owner_id, u.full_name AS owner_name, u.email AS owner_email
    FROM property_inquiries i
    JOIN properties p ON p.id=i.property_id
    JOIN users u ON u.id=p.owner_id
    WHERE i.id=$1
  `, [inquiryId]);
  if (!rows[0]) throw new AdminError(404, "INQUIRY_NOT_FOUND", "Inquiry was not found.");
  const r=rows[0];
  return {id:r.id,propertyId:r.property_id,propertyTitle:r.property_title,propertySlug:r.property_slug,propertyStatus:r.property_status,customerName:r.customer_name,customerEmail:r.customer_email,customerPhone:r.customer_phone,message:r.message,status:r.inquiry_status,owner:{id:r.owner_id,fullName:r.owner_name,email:r.owner_email},createdAt:r.created_at,updatedAt:r.updated_at};
}

export async function getAdminAnalytics(filters = {}) {
  const days = Math.min(Math.max(Number(filters.days) || 30, 7), 365);
  const [registrations, listings, inquiries, views, topViewed, topOwners] = await Promise.all([
    pool.query(`WITH dates AS (SELECT generate_series(CURRENT_DATE-$1::int+1,CURRENT_DATE,'1 day')::date d) SELECT to_char(d,'YYYY-MM-DD') date, COUNT(u.id)::int count FROM dates LEFT JOIN users u ON u.created_at>=d AND u.created_at<d+1 GROUP BY d ORDER BY d`, [days - 1]),
    pool.query(`WITH dates AS (SELECT generate_series(CURRENT_DATE-$1::int+1,CURRENT_DATE,'1 day')::date d) SELECT to_char(d,'YYYY-MM-DD') date, COUNT(p.id)::int count FROM dates LEFT JOIN properties p ON p.created_at>=d AND p.created_at<d+1 GROUP BY d ORDER BY d`, [days - 1]),
    pool.query(`WITH dates AS (SELECT generate_series(CURRENT_DATE-$1::int+1,CURRENT_DATE,'1 day')::date d) SELECT to_char(d,'YYYY-MM-DD') date, COUNT(i.id)::int count FROM dates LEFT JOIN property_inquiries i ON i.created_at>=d AND i.created_at<d+1 GROUP BY d ORDER BY d`, [days - 1]),
    pool.query(`WITH dates AS (SELECT generate_series(CURRENT_DATE-$1::int+1,CURRENT_DATE,'1 day')::date d) SELECT to_char(d,'YYYY-MM-DD') date, COUNT(v.id)::int count FROM dates LEFT JOIN property_views v ON v.viewed_at>=d AND v.viewed_at<d+1 GROUP BY d ORDER BY d`, [days - 1]),
    pool.query(`SELECT p.id,p.title,p.slug,COUNT(v.id)::int total_views FROM properties p LEFT JOIN property_views v ON v.property_id=p.id GROUP BY p.id ORDER BY total_views DESC,p.created_at DESC LIMIT 10`),
    pool.query(`SELECT u.id,u.full_name,COUNT(p.id)::int listing_count FROM users u JOIN properties p ON p.owner_id=u.id WHERE u.role='owner' GROUP BY u.id ORDER BY listing_count DESC,u.full_name LIMIT 10`),
  ]);
  return { historyDays:days, trackingNotice:"Property view history begins with Phase 8 tracking; no historical view records are backfilled.", registrationTrends:registrations.rows.map(r=>({date:r.date,count:r.count})), listingTrends:listings.rows.map(r=>({date:r.date,count:r.count})), inquiryTrends:inquiries.rows.map(r=>({date:r.date,count:r.count})), viewTrends:views.rows.map(r=>({date:r.date,count:r.count})), topViewedProperties:topViewed.rows.map(r=>({id:r.id,title:r.title,slug:r.slug,totalViews:r.total_views})), activeOwners:topOwners.rows.map(r=>({id:r.id,fullName:r.full_name,listingCount:r.listing_count})) };
}

export async function listAdminAuditLogs(filters) {
  const values=[];
  const clauses=[];
  if(filters.action){values.push(filters.action);clauses.push(`a.action_type=$${values.length}`);}
  if(filters.from){values.push(filters.from);clauses.push(`a.created_at>=($${values.length}::timestamptz)`);}
  if(filters.to){values.push(filters.to);clauses.push(`a.created_at<($${values.length}::timestamptz+INTERVAL '1 day')`);}
  const where=clauses.length?`WHERE ${clauses.join(" AND ")}`:"";
  const count=await pool.query(`SELECT COUNT(*)::int total FROM admin_audit_logs a ${where}`,values);
  values.push(filters.limit,(filters.page-1)*filters.limit);
  const {rows}=await pool.query(`SELECT a.*,u.full_name admin_name,u.email admin_email FROM admin_audit_logs a JOIN users u ON u.id=a.admin_id ${where} ORDER BY a.created_at DESC,a.id DESC LIMIT $${values.length-1} OFFSET $${values.length}`,values);
  const total=count.rows[0].total;
  return {logs:rows.map(r=>({id:r.id,actionType:r.action_type,targetType:r.target_type,targetId:r.target_id,metadata:r.metadata,admin:{id:r.admin_id,fullName:r.admin_name,email:r.admin_email},createdAt:r.created_at})),pagination:{page:filters.page,limit:filters.limit,total,totalPages:Math.ceil(total/filters.limit),hasNextPage:filters.page*filters.limit<total,hasPreviousPage:filters.page>1}};
}

export async function getAdminProfile(adminId) {
  const {rows}=await pool.query(`SELECT id,full_name,email,phone,role,is_active,is_email_verified,created_at,updated_at FROM users WHERE id=$1 AND role='admin'`,[adminId]);
  if(!rows[0]) throw new AdminError(404,"ADMIN_NOT_FOUND","Admin profile was not found.");
  return publicUser(rows[0]);
}

export async function updateAdminProfile(adminId, fields) {
  const {rows}=await pool.query(`UPDATE users SET full_name=COALESCE($1,full_name),phone=CASE WHEN $2 THEN $3 ELSE phone END,updated_at=NOW() WHERE id=$4 AND role='admin' RETURNING id,full_name,email,phone,role,is_active,is_email_verified,created_at,updated_at`,[fields.fullName?.trim()||null,Object.hasOwn(fields,"phone"),typeof fields.phone==="string"&&fields.phone.trim()?fields.phone.trim():null,adminId]);
  if(!rows[0]) throw new AdminError(404,"ADMIN_NOT_FOUND","Admin profile was not found.");
  return publicUser(rows[0]);
}

export async function changeAdminPassword(adminId, currentPassword, newPassword) {
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    const {rows}=await client.query(`SELECT password_hash FROM users WHERE id=$1 AND role='admin' FOR UPDATE`,[adminId]);
    if(!rows[0]) throw new AdminError(404,"ADMIN_NOT_FOUND","Admin profile was not found.");
    if(!await bcrypt.compare(currentPassword,rows[0].password_hash)) throw new AdminError(400,"INVALID_PASSWORD","The current password is incorrect.");
    const passwordHash=await hashPassword(newPassword);
    await client.query(`UPDATE users SET password_hash=$1,updated_at=NOW() WHERE id=$2`,[passwordHash,adminId]);
    await insertAudit(client,adminId,"admin.password.change","admin",adminId,{});
    await client.query("COMMIT");
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
}
