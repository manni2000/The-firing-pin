import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCalendar } from "../src/services/calendar.js";
import { settingsSchema } from "../src/validation.js";
const settings = { horizon: 60, cutoffMinutes: 30, capacity: 12, blockedDates: [] as string[], closedWeekdays: [] as number[] };
const now = new Date("2026-11-03T00:00:00+05:30");
const calendar = (overrides: Partial<typeof settings> & { bookingEnabled?: boolean } = {}) => buildCalendar("2026-11", { ...settings, ...overrides }, [], [], 200, now);
test("master closure disables every day, including otherwise available future sessions", () => {
  assert.ok(calendar().some(day => day.available));
  assert.ok(calendar({ bookingEnabled: false }).every(day => !day.available));
});
test("selected open weekdays and blocked dates are respected in IST", () => {
  const result = calendar({ bookingEnabled: true, closedWeekdays: [0, 2, 3, 4, 5, 6], blockedDates: ["2026-11-16"] });
  assert.equal(result.find(day => day.date === "2026-11-09")?.available, true);
  assert.equal(result.find(day => day.date === "2026-11-10")?.available, false);
  assert.equal(result.find(day => day.date === "2026-11-16")?.available, false);
});
test("no selected open days closes the whole calendar", () => {
  assert.ok(calendar({ closedWeekdays: [0, 1, 2, 3, 4, 5, 6] }).every(day => !day.available));
});
test("older configuration keeps bookings open and reopening restores available dates", () => {
  assert.deepEqual(calendar(), calendar({ bookingEnabled: true }));
});
test("settings accept only boolean booking control and valid weekdays", () => {
  const input = { ...settings, openHour: 11, closeHour: 20, duration: 60, buffer: 0, holdMinutes: 10, taxRate: 0, serviceCharge: 0 };
  assert.equal(settingsSchema.safeParse({ ...input, bookingEnabled: false }).success, true);
  assert.equal(settingsSchema.safeParse({ ...input, bookingEnabled: "false" }).success, false);
  assert.equal(settingsSchema.safeParse({ ...input, closedWeekdays: [7] }).success, false);
});

test("booking closure persists through the settings update and reload", async () => {
  const { MongoMemoryServer } = await import("mongodb-memory-server");
  const { default: mongoose } = await import("mongoose");
  const { Settings } = await import("../src/models.js");
  const db = await MongoMemoryServer.create();
  try {
    await mongoose.connect(db.getUri());
    const original = await Settings.create({});
    for (const bookingEnabled of [false, true, false]) {
      const input = settingsSchema.parse({ ...original.toObject(), bookingEnabled });
      const saved = await Settings.findByIdAndUpdate(original._id, { $set: input }, { new: true, runValidators: true });
      assert.equal(saved?.get("bookingEnabled"), bookingEnabled);
      const reloaded = await Settings.findById(original._id).lean();
      assert.equal(reloaded?.bookingEnabled, bookingEnabled);
    }
  } finally {
    await mongoose.disconnect();
    await db.stop();
  }
});
