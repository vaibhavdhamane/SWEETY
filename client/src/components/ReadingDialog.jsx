import { useRef, useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  slots,
  today,
  duplicate,
  readingError,
} from "../../../shared/rules.js";
import { api } from "../api.js";
export default function ReadingDialog({ item, day, rows, close, done }) {
  const dialog = useRef();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const deleting = item.remove;
  const title = deleting
    ? "Delete reading"
    : item.id
      ? "Edit reading"
      : "Add reading";
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (!deleting) {
      if (data.value !== "")
        data.value = /^\d+$/.test(data.value) ? Number(data.value) : NaN;
      const invalid = readingError(data);
      if (invalid) return setError(invalid);
    }
    setBusy(true);
    setError("");
    try {
      if (!deleting) {
        const existing =
          data.date === day
            ? rows
            : (await api("readings?date=" + data.date)).readings;
        if (existing.some((r) => r.slot === data.slot && r.id !== item.id))
          return setError(duplicate(data.slot));
      }
      await api(
        "readings" + (item.id ? "/" + item.id : ""),
        deleting ? "DELETE" : item.id ? "PATCH" : "POST",
        deleting ? undefined : data,
      );
      done(
        data.date || day,
        deleting
          ? "Reading deleted."
          : item.id
            ? "Reading updated."
            : "Reading added.",
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      aria-labelledby="title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form noValidate onSubmit={submit}>
        <div className="flex">
          <h2 id="title">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            disabled={busy}
            onClick={close}
          >
            <X />
          </button>
        </div>
        {deleting ? (
          <p>
            Delete {item.slot} · {item.value} mg/dL on {day}? This cannot be
            undone.
          </p>
        ) : (
          <>
            <label>
              Date
              <input type="date" name="date" max={today()} defaultValue={day} />
            </label>
            <label>
              Time slot
              <select name="slot" defaultValue={item.slot}>
                {slots.map((slot) => (
                  <option key={slot}>{slot}</option>
                ))}
              </select>
            </label>
            <label>
              Glucose (mg/dL)
              <input
                inputMode="numeric"
                name="value"
                defaultValue={item.value}
                placeholder="40–600"
              />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button disabled={busy} className={deleting ? "danger" : "primary"}>
            {busy ? "Saving…" : deleting ? "Delete" : "Save reading"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
