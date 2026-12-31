import { db } from "../database/db.js";
import {
  dateError,
  readingError,
  duplicate,
  slots,
} from "../../shared/rules.js";
const fields =
  "id,to_char(reading_date,'YYYY-MM-DD') AS date,time_slot AS slot,glucose_value AS value";
export async function list(req, res) {
  const { date, page = "1", limit = "20" } = req.query;
  const error = date === undefined ? null : dateError(date);
  if (error) return res.status(400).json({ error });
  if (!validId(page) || !validId(limit) || Number(limit) > 100)
    return res.status(400).json({ error: "Invalid page or limit." });
  const { rows } = await db.query(
    `SELECT ${fields} FROM readings WHERE user_id=$1 AND ($2::date IS NULL OR reading_date=$2)
 ORDER BY reading_date DESC,array_position($3::text[],time_slot) LIMIT $4 OFFSET $5`,
    [req.user.id, date, slots, Number(limit) + 1, (page - 1) * limit],
  );
  res.json({
    readings: rows.slice(0, Number(limit)),
    hasMore: rows.length > Number(limit),
  });
}
function missing(res) {
  return res.status(404).json({ error: "Reading not found." });
}
function validId(id) {
  return /^[1-9]\d{0,9}$/.test(id) && Number(id) <= 2147483647;
}
export async function save(req, res) {
  const { id } = req.params;
  const user = req.user.id;
  let original = {};
  if (id) {
    if (!validId(id)) return missing(res);
    const result = await db.query(
      `SELECT ${fields} FROM readings WHERE user_id=$1 AND id=$2`,
      [user, id],
    );
    if (!result.rowCount) return missing(res);
    original = result.rows[0];
  }
  const reading = { ...original, ...req.body };
  const error = readingError(reading);
  if (error) return res.status(400).json({ error });
  const { date, slot, value } = reading;
  const args = [user, date, slot, value];
  try {
    const result = id
      ? await db.query(
          `UPDATE readings SET reading_date=$2,time_slot=$3,glucose_value=$4,updated_at=now() WHERE user_id=$1 AND id=$5 RETURNING ${fields}`,
          [...args, id],
        )
      : await db.query(
          `INSERT INTO readings(user_id,reading_date,time_slot,glucose_value) VALUES($1,$2,$3,$4) RETURNING ${fields}`,
          args,
        );
    if (!result.rowCount) return missing(res);
    res.status(id ? 200 : 201).json({ reading: result.rows[0] });
  } catch (err) {
    if (err.code === "23505")
      return res.status(409).json({ error: duplicate(slot) });
    throw err;
  }
}
export async function remove(req, res) {
  if (!validId(req.params.id)) return missing(res);
  const result = await db.query(
    "DELETE FROM readings WHERE user_id=$1 AND id=$2",
    [req.user.id, req.params.id],
  );
  if (!result.rowCount) return missing(res);
  res.json({ ok: true });
}
