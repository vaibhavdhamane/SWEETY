import express from "express";
import cookieParser from "cookie-parser";
import { db } from "./database/db.js";
import auth from "./routes/auth.js";
import { protect } from "./middleware/auth.js";
import { list, save, remove } from "./controllers/readings.js";
import { reports } from "./services/reports.js";
import { dateError } from "../shared/rules.js";
const app = express();
app.disable("x-powered-by");
app.use(
  "/api",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      !["GET", "HEAD"].includes(req.method) &&
      (!req.get("origin") || req.get("origin") !== process.env.APP_ORIGIN)
    )
      return res.status(403).json({ error: "Invalid request origin." });
    next();
  },
  express.json({ limit: "16kb" }),
  cookieParser(),
);
app.get("/api/health", async (req, res) => {
  await db.query("SELECT 1");
  res.json({ ok: true });
});
app.use("/api/auth", auth);
app.route("/api/readings").all(protect).get(list).post(save);
app.route("/api/readings/:id").all(protect).patch(save).delete(remove);
app.get("/api/reports", protect, async (req, res) => {
  const error = dateError(req.query.date);
  if (error) return res.status(400).json({ error });
  res.json({ reports: await reports(req.user.id, req.query.date) });
});
app.use("/api", (req, res) => res.status(404).json({ error: "Not found." }));
app.use(express.static("client/dist"));
app.get("/{*path}", (req, res) =>
  res.sendFile("client/dist/index.html", { root: process.cwd() }),
);
app.use((err, req, res, next) => {
  if (err.status === 400 || err.status === 413)
    return res.status(400).json({ error: "Invalid request body." });
  res.status(500).json({ error: "Something went wrong. Please try again." });
});
export default app;
