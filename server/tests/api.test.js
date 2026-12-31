import { it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import app from "../app.js";
import { db, migrate } from "../database/db.js";
const a = request.agent(app),
  b = request.agent(app);
const origin = process.env.APP_ORIGIN;
const account = {
  name: "Test",
  email: "Test@example.org",
  password: "test-only-42",
};
beforeAll(async () => {
  if (db.options.database !== "sweety_test") throw Error("Wrong database");
  await migrate();
  await db.query("TRUNCATE users CASCADE");
  await a
    .post("/api/auth/register")
    .set("Origin", origin)
    .send(account)
    .expect(201);
  await b
    .post("/api/auth/register")
    .set("Origin", origin)
    .send({ ...account, email: "b@example.org" })
    .expect(201);
}, 20000);
afterAll(() => db.end());
it("hashes passwords, normalizes email and blocks duplicate registration", async () => {
  const {
    rows: [user],
  } = await db.query("SELECT * FROM users WHERE email='test@example.org'");
  expect(await bcrypt.compare(account.password, user.password_hash)).toBe(true);
  await a
    .post("/api/auth/register")
    .set("Origin", origin)
    .send({ ...account, email: " test@example.org " })
    .expect(409);
});
it("requires a session and trusted origin, supports logout and login", async () => {
  const agent = request.agent(app);
  await agent.get("/api/auth/me").expect(401);
  await agent.post("/api/auth/login").send(account).expect(403);
  await agent
    .post("/api/auth/login")
    .set("Origin", origin)
    .send({ ...account, password: "wrong" })
    .expect(401);
  const result = await agent
    .post("/api/auth/login")
    .set("Origin", origin)
    .send(account)
    .expect(200);
  expect(result.headers["set-cookie"][0]).toContain("HttpOnly");
  await agent.get("/api/auth/me").expect(200);
  await agent.post("/api/auth/logout").set("Origin", origin).expect(200);
  await agent.get("/api/auth/me").expect(401);
});
