import "../config/env.js";
import { pool } from "../config/db.js";

const amenities = [
  ["Parking", "parking", "access"],
  ["Lift", "lift", "building"],
  ["Swimming Pool", "swimming-pool", "recreation"],
  ["Gym", "gym", "recreation"],
  ["Security", "security", "safety"],
  ["Garden", "garden", "outdoors"],
  ["Power Backup", "power-backup", "utilities"],
  ["Clubhouse", "clubhouse", "recreation"],
  ["Water Supply", "water-supply", "utilities"],
];

const client = await pool.connect();
let transactionStarted = false;

try {
  await client.query("BEGIN");
  transactionStarted = true;
  let inserted = 0;

  for (const amenity of amenities) {
    const { rowCount } = await client.query(
      `INSERT INTO amenities (name, slug, category)
       VALUES ($1, $2, $3)
       ON CONFLICT (slug) DO NOTHING`,
      amenity,
    );
    inserted += rowCount;
  }

  await client.query("COMMIT");
  transactionStarted = false;
  console.log(`Amenity seed complete. Added ${inserted} new records; existing records were preserved.`);
} catch (error) {
  if (transactionStarted) await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
