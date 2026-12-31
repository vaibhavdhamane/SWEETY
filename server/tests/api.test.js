import { it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import app from "../app.js";
import { db, migrate } from "../database/db.js";
import { slots } from "../../shared/rules.js";
const a = request.agent(app),
  b = request.agent(app);
const origin = process.env.APP_ORIGIN;
const account = {
  name: "Test",
  email: "Test@example.org",
  password: "test-only-42",
};
const date = "2024-01-15";
const body = { date, slot: slots[0], value: 40 };
const post = (agent, data) =>
  agent.post("/api/readings").set("Origin", origin).send(data);
const report = async (day) =>
  (await a.get("/api/reports?date=" + day).expect(200)).body.reports;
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
  await agent.get("/api/readings?date=" + date).expect(401);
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
it("rejects invalid inputs", async () => {
  for (const change of [
    { value: undefined },
    { value: 39 },
    { value: 601 },
    { value: 40.2 },
    { value: "50" },
    { date: "2023-02-29" },
    { date: "9999-01-01" },
    { slot: "snack" },
  ])
    await post(a, { ...body, ...change }).expect(400);
});
it("isolates ownership and permits both bounds, updates and deletion", async () => {
  const {
    body: { reading },
  } = await post(a, { ...body, user_id: 999 }).expect(201);
  const url = "/api/readings/" + reading.id;
  expect((await b.get("/api/readings?date=" + date)).body.readings).toEqual([]);
  await b.patch(url).set("Origin", origin).send({ value: 70 }).expect(404);
  await b.delete(url).set("Origin", origin).expect(404);
  expect(
    (await a.patch(url).set("Origin", origin).send({ value: 600 }).expect(200))
      .body.reading.value,
  ).toBe(600);
  await a.delete(url).set("Origin", origin).expect(200);
  await a.delete(url).set("Origin", origin).expect(404);
});
it("resolves concurrent creates and blocks conflicting edits", async () => {
  const data = { ...body, date: "2020-01-01" };
  expect(
    (await Promise.all([post(a, data), post(a, data)]))
      .map((r) => r.status)
      .sort(),
  ).toEqual([201, 409]);
  const result = await post(a, { ...data, slot: slots[2] }).expect(201);
  await a
    .patch("/api/readings/" + result.body.reading.id)
    .set("Origin", origin)
    .send({ slot: slots[0] })
    .expect(409);
});
it("aggregates inclusive ranges across January and excludes other users", async () => {
  await post(b, body).expect(201);
  for (const [day, value, slot] of [
    ["2023-12-01", 75],
    ["2023-12-31", 85],
    ["2024-01-01", 90],
    [date, 100],
    [date, 111, slots[1]],
    ["2024-01-16", 500],
  ])
    await post(a, { date: day, value, slot: slot || slots[0] }).expect(201);
  const r = await report(date);
  expect(r.daily).toMatchObject({
    min: 100,
    max: 111,
    count: 2,
    average: 105.5,
  });
  expect(r.mtd).toMatchObject({ min: 90, max: 111, count: 3, average: 100.3 });
  expect(r.previous).toMatchObject({
    start: "2023-12-01",
    end: "2023-12-31",
    average: 80,
    count: 2,
  });
  expect(r.mtd.trend).toEqual([
    { date: "2024-01-01", average: 90 },
    { date, average: 105.5 },
  ]);
  const page = await a.get("/api/readings?page=2&limit=1").expect(200);
  expect(page.body.readings[0]).toMatchObject({ date, value: 100 });
  expect(page.body.hasMore).toBe(true);
  await a.get("/api/readings?limit=101").expect(400);
});
it("handles leap month end and empty reports", async () => {
  const r = await report("2024-03-31");
  expect(r.previous.end).toBe("2024-02-29");
  for (const row of Object.values(r))
    expect(row).toMatchObject({
      count: 0,
      min: null,
      max: null,
      average: null,
    });
});

it("requires authentication and a valid date for reports", async () => {
  await request(app)
    .get("/api/reports?date=" + date)
    .expect(401);
  await a.get("/api/reports").expect(400);
  await a.get("/api/reports?date=2024-02-30").expect(400);
});

it("enforces one reading per slot while allowing all four slots", async () => {
  const selected = "2024-05-01";
  for (const slot of slots) {
    await post(a, { date: selected, slot, value: 110 }).expect(201);
  }
  const { body: result } = await a
    .get("/api/readings?date=" + selected)
    .expect(200);
  expect(result.readings.map((reading) => reading.slot)).toEqual(slots);
  const conflict = await post(a, {
    date: selected,
    slot: "After lunch",
    value: 115,
  }).expect(409);
  expect(conflict.body.error).toBe(
    "You already have an After lunch reading for this date.",
  );
});
