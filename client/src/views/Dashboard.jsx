import { useEffect, useState, lazy, Suspense } from "react";
const Trend = lazy(() => import("../components/Trend.jsx"));
import {
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Plus,
  LogOut,
  Pencil,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  ChartNoAxesCombined,
  ListChecks,
} from "lucide-react";
import { today, slots, dateError } from "../../../shared/rules.js";
import { api } from "../api.js";
import { Brand, Note } from "../App.jsx";
import ReadingDialog from "../components/ReadingDialog.jsx";
const icons = [Sunrise, Sun, Sunset, Moon];
const periods = {
  daily: "Daily",
  mtd: "Month-to-date",
  previous: "Previous month",
};
const stats = [
  ["max", "Highest", ArrowUpRight],
  ["min", "Lowest", ArrowDownRight],
  ["average", "Average", ChartNoAxesCombined],
  ["count", "Readings", ListChecks],
];
function format(date) {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
export default function Dashboard({ user, logout }) {
  const [day, setDay] = useState(today);
  const [period, setPeriod] = useState("daily");
  const [data, setData] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [item, open] = useState(null);
  const [version, reload] = useState(0);
  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    const invalid = dateError(day);
    if (invalid) {
      setError(invalid);
      return;
    }
    Promise.all([api("readings?date=" + day), api("reports?date=" + day)])
      .then(([a, b]) => {
        if (active) setData({ ...a, ...b });
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [day, version]);
  function refresh(date, msg = "") {
    setDay(date);
    setMessage(msg);
    open(null);
    reload((n) => n + 1);
  }
  const rows = data?.readings || [];
  const empty = slots.find((slot) => !rows.some((row) => row.slot === slot));
  const report = data?.reports[period];
  async function signOut() {
    try {
      await api("auth/logout", "POST");
      logout();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <>
      <header>
        <div className="wrap flex">
          <Brand />
          <button onClick={signOut}>
            <LogOut />
            Sign out
          </button>
        </div>
      </header>
      <main className="wrap dashboard">
        <div className="flex intro">
          <div>
            <h1>Hello, {user.name.split(" ")[0]}</h1>
            <p>Here’s your glucose overview.</p>
          </div>
          <div className="controls">
            <input
              aria-label="Selected date"
              type="date"
              value={day}
              max={today()}
              onChange={(e) => refresh(e.target.value)}
            />
            <button
              className="primary"
              disabled={!data || !empty}
              onClick={() => open({ slot: empty })}
            >
              <Plus />
              Add reading
            </button>
          </div>
        </div>
        {message && (
          <p role="status" className="success">
            {message}
          </p>
        )}
        {error && (
          <div role="alert">
            {error} <button onClick={() => refresh(day)}>Retry</button>
          </div>
        )}
        {!data && !error && <p role="status">Loading readings…</p>}
        {data && (
          <>
            <div className="flex">
              <h2>Daily readings</h2>
              <small>{rows.length} of 4 logged</small>
            </div>
            <div className="grid">
              {slots.map((slot, i) => {
                const row = rows.find((r) => r.slot === slot),
                  Icon = icons[i];
                return (
                  <button
                    key={slot}
                    className={"slot card color" + i}
                    onClick={() => open(row || { slot })}
                  >
                    <span className="flex">
                      <span className="icon">
                        <Icon />
                      </span>
                      {row ? <Pencil size={16} /> : <Plus />}
                    </span>
                    {slot}
                    <span className="number">
                      {row ? (
                        <>
                          {row.value} <small>mg/dL</small>
                        </>
                      ) : (
                        <small>+ Add reading</small>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <section className="card panel">
              <div className="flex">
                <h2>Glucose report</h2>
                <div className="tabs">
                  {Object.entries(periods).map(([key, label]) => (
                    <button
                      key={key}
                      aria-pressed={key === period}
                      onClick={() => setPeriod(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <p>
                {format(report.start)}
                {report.start !== report.end ? " – " + format(report.end) : ""}
              </p>
              {report.count ? (
                <div className="grid stats">
                  {stats.map(([key, label, Icon]) => (
                    <div key={key}>
                      <span>
                        <Icon /> {label}
                      </span>
                      <div className="number">
                        {key === "average"
                          ? report[key].toFixed(1)
                          : report[key]}{" "}
                        {key !== "count" && <small>mg/dL</small>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <center>No readings for this period.</center>
              )}
              {report.trend?.length > 0 && (
                <Suspense fallback={<p>Loading chart…</p>}>
                  <Trend report={report} />
                </Suspense>
              )}
            </section>
            <section className="card panel history">
              <h2>Reading history</h2>
              {rows.length ? (
                <div
                  className="history-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label="Reading history table"
                >
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Time slot</th>
                        <th scope="col">Glucose</th>
                        <th scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id}>
                          <td>{format(day)}</td>
                          <td>{row.slot}</td>
                          <td>
                            <b>{row.value}</b> mg/dL
                          </td>
                          <td>
                            <button
                              aria-label={"Edit " + row.slot}
                              onClick={() => open(row)}
                            >
                              <Pencil />
                            </button>
                            <button
                              aria-label={"Delete " + row.slot}
                              onClick={() => open({ ...row, remove: true })}
                            >
                              <Trash2 />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <center>
                  No readings on {format(day)}. Select a slot to get started.
                </center>
              )}
            </section>
          </>
        )}
        {item && (
          <ReadingDialog
            item={item}
            day={day}
            rows={rows}
            close={() => open(null)}
            done={refresh}
          />
        )}
      </main>
      <Note />
    </>
  );
}
