import express from "express";

const app = express();
app.use(express.json());
app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use(express.static("client/dist"));

export default app;
