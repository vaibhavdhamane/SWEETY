import "dotenv/config";
import pg from "pg";
import { readFile } from "node:fs/promises";
const config = {
  host: "127.0.0.1",
  port: Number(process.env.PGPORT || 5432),
  user: "sweety",
  password: process.env.POSTGRES_PASSWORD,
};
const testing = process.env.NODE_ENV === "test";
export const db = new pg.Pool({
  ...config,
  database: testing ? "sweety_test" : "sweety",
});
export async function migrate() {
  const admin = new pg.Client({ ...config, database: "postgres" });
  await admin.connect();
  try {
    for (const name of ["sweety", "sweety_test"]) {
      const result = await admin.query(
        "SELECT 1 FROM pg_database WHERE datname=$1",
        [name],
      );
      if (!result.rowCount) await admin.query("CREATE DATABASE " + name);
    }
  } finally {
    await admin.end();
  }
  await db.query(await readFile(new URL("./001.sql", import.meta.url), "utf8"));
}
