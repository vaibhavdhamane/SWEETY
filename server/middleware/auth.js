import jwt from "jsonwebtoken";
import { db } from "../database/db.js";
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32)
  throw Error("Set JWT_SECRET to at least 32 random characters");
export const cookie = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
export function session(res, user, status = 200) {
  const token = jwt.sign({ sub: String(user.id) }, secret, { expiresIn: "8h" });
  res
    .cookie("session", token, { ...cookie, maxAge: 28800000 })
    .status(status)
    .json({ user });
}
export async function protect(req, res, next) {
  let id;
  try {
    id = jwt.verify(req.cookies.session, secret, { algorithms: ["HS256"] }).sub;
  } catch {
    return res.status(401).json({ error: "Please sign in." });
  }
  const { rows } = await db.query(
    "SELECT id,name,email FROM users WHERE id=$1",
    [id],
  );
  if (!rows.length) return res.status(401).json({ error: "Please sign in." });
  req.user = rows[0];
  next();
}
