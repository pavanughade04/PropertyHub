import { createHmac } from "node:crypto";
import { pool } from "../config/db.js";

export class PropertyViewError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function recordPublicPropertyView({ propertyId, sessionId, session, authUser }) {
  if (!sessionId) {
    throw new Error("The request session is unavailable for property view tracking.");
  }

  const viewerHash = createHmac("sha256", process.env.SESSION_SECRET)
    .update(sessionId)
    .digest("hex");
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;
    const { rows } = await client.query(
      `SELECT owner_id
       FROM properties
       WHERE id = $1 AND property_status IN ('approved', 'active')
       FOR KEY SHARE`,
      [propertyId],
    );
    if (!rows[0]) {
      throw new PropertyViewError(404, "PROPERTY_NOT_FOUND", "Property was not found.");
    }
    if (authUser?.role === "owner" && authUser.id === rows[0].owner_id) {
      await client.query("COMMIT");
      transactionStarted = false;
      return { recorded: false, reason: "owner_view" };
    }

    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`${propertyId}:${viewerHash}`]);
    const { rowCount } = await client.query(
      `SELECT 1
       FROM property_views
       WHERE property_id = $1
         AND viewer_hash = $2
         AND viewed_at >= NOW() - INTERVAL '30 minutes'
       LIMIT 1`,
      [propertyId, viewerHash],
    );

    if (rowCount > 0) {
      await client.query("COMMIT");
      transactionStarted = false;
      return { recorded: false, reason: "deduplicated" };
    }

    await client.query(
      "INSERT INTO property_views (property_id, viewer_hash) VALUES ($1, $2)",
      [propertyId, viewerHash],
    );
    session.analyticsEnabled = true;
    await client.query("COMMIT");
    transactionStarted = false;
    return { recorded: true };
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
