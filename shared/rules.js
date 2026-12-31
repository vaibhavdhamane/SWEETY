export const slots = [
  "Morning (fasting)",
  "After breakfast",
  "After lunch",
  "After dinner",
];
export function today() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
}
export function dateError(date) {
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    date.startsWith("0000") ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    return "Please select a valid date.";
  if (date > today()) return "Date cannot be in the future.";
}
export function duplicate(slot) {
  return (
    "You already have " +
    (slot === slots[0] ? "a " : "an ") +
    slot +
    " reading for this date."
  );
}
export function readingError({ date, slot, value }) {
  const error = dateError(date);
  if (error) return error;
  if (!slots.includes(slot)) return "Please select a valid time slot.";
  if (value == null || value === "") return "Please enter a glucose value.";
  if (!Number.isInteger(value) || value < 40 || value > 600)
    return "Value must be a whole number between 40 and 600 mg/dL.";
}
