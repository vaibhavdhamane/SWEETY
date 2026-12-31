import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcrypt";
import validator from "validator";
import { db } from "../database/db.js";
import { session, protect, cookie } from "../middleware/auth.js";
const router = Router();
const limit = rateLimit({
  windowMs: 900000,
  limit: 20,
  message: { error: "Too many attempts. Try again later." },
});
const dummy = await bcrypt.hash("unused", 12);
function credentials(req) {
  const { email, password } = req.body || {};
  return {
    email: typeof email === "string" ? email.trim().toLowerCase() : "",
    password: typeof password === "string" ? password : "",
  };
}
router.post("/register", limit, async (req, res) => {
  const { email, password } = credentials(req);
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (
    !name ||
    name.length > 80 ||
    !validator.isEmail(email) ||
    password.length < 8 ||
    Buffer.byteLength(password) > 72
  )
    return res
      .status(400)
      .json({
        error:
          "Enter a name, valid email and password of at least 8 characters (72 bytes maximum).",
      });
  const { rows } = await db.query(
    "INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id,name,email",
    [name, email, await bcrypt.hash(password, 12)],
  );
  if (!rows.length)
    return res.status(409).json({ error: "This email is already registered." });
  session(res, rows[0], 201);
});
router.post("/login", limit, async (req, res) => {
  const { email, password } = credentials(req);
  const {
    rows: [user],
  } = await db.query("SELECT * FROM users WHERE email=$1", [email]);
  const valid = await bcrypt.compare(password, user?.password_hash || dummy);
  if (!valid || !user || Buffer.byteLength(password) > 72)
    return res.status(401).json({ error: "Invalid email or password." });
  session(res, { id: user.id, name: user.name, email });
});
router.get("/me", protect, (req, res) => res.json({ user: req.user }));
router.post("/logout", (req, res) =>
  res.clearCookie("session", cookie).json({ ok: true }),
);
export default router;
