import { db } from "./db.js";
import bcrypt from "bcrypt";
import { today, slots } from "../../shared/rules.js";
if (process.env.NODE_ENV === "production" || process.env.DATABASE_URL)
  throw Error("Local demo only");
try {
  const {
    rows: [user],
  } = await db.query(
    `INSERT INTO users(name,email,password_hash) VALUES('Mira Rao','vaibhav@example.text',$1)
ON CONFLICT(email) DO UPDATE SET email=excluded.email RETURNING id`,
    [await bcrypt.hash("vaibhav-demo-574", 12)],
  );
  await db.query(
    `INSERT INTO readings(user_id,reading_date,time_slot,glucose_value)
SELECT $1,$2::date-n,slot,85+(n*13+i*11)%52
FROM generate_series(0, $2::date - (date_trunc('month',$2::date)-interval '1 month')::date) n
CROSS JOIN unnest($3::text[]) WITH ORDINALITY AS s(slot,i)
WHERE n>0 OR i<4
ON CONFLICT DO NOTHING`,
    [user.id, today(), slots],
  );
} finally {
  await db.end();
}
