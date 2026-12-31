import { db } from "../database/db.js";
export async function reports(user, date) {
  const { rows } = await db.query(
    `
 WITH bounds AS (
 SELECT $2::date AS day, date_trunc('month',$2::date)::date AS first
 ), periods AS (
 SELECT 'daily' AS period, day AS start_date,day AS end_date FROM bounds
 UNION ALL SELECT 'mtd',first,day FROM bounds
 UNION ALL SELECT 'previous',(first-interval '1 month')::date,first-1 FROM bounds
 )
 SELECT period,to_char(start_date,'YYYY-MM-DD') AS start,to_char(end_date,'YYYY-MM-DD') AS end,
 count(r.id)::int AS count,min(glucose_value) AS min,max(glucose_value) AS max,
 round(avg(glucose_value),1)::float AS average
 FROM periods LEFT JOIN readings r ON r.user_id=$1 AND reading_date BETWEEN start_date AND end_date
 GROUP BY period,start_date,end_date`,
    [user, date],
  );
  const result = Object.fromEntries(rows.map((row) => [row.period, row]));
  const trend = await db.query(
    `
 SELECT to_char(reading_date,'YYYY-MM-DD') AS date, round(avg(glucose_value),1)::float AS average
 FROM readings WHERE user_id=$1 AND reading_date BETWEEN $2 AND $3
 GROUP BY reading_date ORDER BY reading_date`,
    [user, result.previous.start, date],
  );
  for (const period of [result.previous, result.mtd]) {
    period.trend = trend.rows.filter(
      (point) => point.date >= period.start && point.date <= period.end,
    );
  }
  return result;
}
