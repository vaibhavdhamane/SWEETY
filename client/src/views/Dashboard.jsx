import { useEffect, useState } from "react";
import {
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Plus,
  LogOut,
  Pencil,
  Trash2,
} from "lucide-react";
import { today, slots, dateError } from "../../../shared/rules.js";
import { api } from "../api.js";
import { Brand, Note } from "../App.jsx";
import ReadingDialog from "../components/ReadingDialog.jsx";
const icons = [Sunrise, Sun, Sunset, Moon];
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
    api("readings?date=" + day)
      .then((result) => {
        if (active) setData(result);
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
            <section className="card panel history">
              <h2>Reading history</h2>
              {rows.length ? (
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Time slot</th>
                      <th>Glucose</th>
                      <th>Actions</th>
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
