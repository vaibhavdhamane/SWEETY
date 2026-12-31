import { applySchema, db } from "./db.js";

try {
  if (!process.env.DATABASE_URL || process.env.NODE_ENV === "test") {
    throw new Error("Hosted migrations require DATABASE_URL outside test mode.");
  }
  await applySchema();
  console.log("Database schema applied.");
} finally {
  await db.end();
}
