import { migrate, db } from "./db.js";
try {
  await migrate();
} finally {
  await db.end();
}
