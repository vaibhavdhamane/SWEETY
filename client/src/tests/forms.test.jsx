// @vitest-environment jsdom
import { it, expect, vi, afterEach, beforeEach } from "vitest";
import { screen, render, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import App from "../App.jsx";
import { api } from "../api.js";
import ReadingDialog from "../components/ReadingDialog.jsx";
vi.mock("../api.js", () => ({ api: vi.fn() }));
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const day = "2024-01-01";
function form() {
  const done = vi.fn();
  render(
    <ReadingDialog
      item={{ slot: "After lunch" }}
      day={day}
      rows={[]}
      done={done}
    />,
  );
  return {
    done,
    input: screen.getByLabelText(/Glucose/),
    save: screen.getByText("Save reading"),
    user: userEvent.setup(),
  };
}
it("validates input before posting and recovers from server error", async () => {
  const { user, input, save, done } = form();
  await user.click(save);
  screen.getByText("Please enter a glucose value.");
  await user.type(input, "40.5");
  await user.click(save);
  screen.getByText(/whole number/);
  expect(api).not.toHaveBeenCalled();
  await user.clear(input);
  await user.type(input, "600");
  api.mockRejectedValueOnce(Error("Connection lost"));
  await user.click(save);
  screen.getByText("Connection lost");
  await user.click(save);
  expect(api).toHaveBeenCalledWith("readings", "POST", {
    date: day,
    slot: "After lunch",
    value: 600,
  });
  expect(done).toHaveBeenCalledWith(day, "Reading added.");
});
it("protects dashboard, signs in and switches reports", async () => {
  const user = userEvent.setup();
  api
    .mockRejectedValueOnce({ status: 401 })
    .mockResolvedValueOnce({ user: { name: "Mira" } })
    .mockResolvedValueOnce({ readings: [] })
    .mockResolvedValueOnce({
      reports: {
        daily: { start: day, end: day, count: 0 },
        previous: {
          start: "2023-12-01",
          end: "2023-12-31",
          count: 4,
          min: 60,
          max: 100,
          average: 80,
        },
      },
    });
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  await user.type(
    await screen.findByLabelText("Email address"),
    "m@example.org",
  );
  await user.type(
    screen.getByPlaceholderText("Enter your password"),
    "password",
  );
  await user.click(screen.getByText("Sign in"));
  await screen.findByText("No readings for this period.");
  await user.click(screen.getByText("Previous month"));
  screen.getByText("1 Dec 2023 – 31 Dec 2023");
  screen.getByText("80.0");
});

it("blocks a conflicting edit and allows retaining the same slot", async () => {
  const user = userEvent.setup();
  const item = { id: 1, date: day, slot: "After lunch", value: 99 };
  const done = vi.fn();
  render(
    <ReadingDialog
      item={item}
      day={day}
      rows={[item, { id: 2, slot: "After dinner" }]}
      done={done}
    />,
  );
  const select = screen.getByLabelText("Time slot");
  await user.selectOptions(select, "After dinner");
  await user.click(screen.getByText("Save reading"));
  screen.getByText("You already have an After dinner reading for this date.");
  expect(api).not.toHaveBeenCalled();
  await user.selectOptions(select, item.slot);
  await user.click(screen.getByText("Save reading"));
  expect(api).toHaveBeenCalledWith("readings/1", "PATCH", {
    date: day,
    slot: item.slot,
    value: 99,
  });
});

it("only deletes on explicit confirmation", async () => {
  const user = userEvent.setup();
  const close = vi.fn();
  const item = { id: 1, slot: "After lunch", value: 99, remove: true };
  render(<ReadingDialog item={item} day={day} close={close} done={vi.fn()} />);
  await user.click(screen.getByText("Cancel"));
  expect(close).toHaveBeenCalled();
  expect(api).not.toHaveBeenCalled();
  await user.click(screen.getByText("Delete"));
  expect(api).toHaveBeenCalledWith("readings/1", "DELETE", undefined);
});
