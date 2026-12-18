// packages/db/src/timesheets.test.ts
/**
 * Tests for building timesheets from clock-ins (timesheets.ts). Run with:  npm test -w @workforce/db
 * Lagos is UTC+1, so 08:00 in Lagos is 07:00Z.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { addDays, buildWeek, dayHours, overtime, weekStartOf } from "./timesheets.ts";

const at = (day: string, time: string) => new Date(`${day}T${time}:00+01:00`);
const WEEK = "2026-12-14"; // a Monday

describe("week dates", () => {
  it("finds the Monday of any day in the week", () => {
    assert.equal(weekStartOf("2026-12-14"), WEEK);
    assert.equal(weekStartOf("2026-12-18"), WEEK);
    assert.equal(weekStartOf("2026-12-20"), WEEK); // Sunday
    assert.equal(weekStartOf("2026-12-21"), "2026-12-21");
  });
  it("adds days across a month and a year", () => {
    assert.equal(addDays("2026-12-28", 7), "2027-01-04");
    assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  });
});

describe("hours in a day", () => {
  it("is clock-out minus clock-in", () => assert.equal(dayHours(at(WEEK, "08:00"), at(WEEK, "17:00")), 9));
  it("rounds to the nearest 15 minutes", () => {
    assert.equal(dayHours(at(WEEK, "08:05"), at(WEEK, "17:00")), 9); // 8 h 55 min
    assert.equal(dayHours(at(WEEK, "08:00"), at(WEEK, "16:20")), 8.25); // 8 h 20 min
    assert.equal(dayHours(at(WEEK, "08:00"), at(WEEK, "16:40")), 8.75); // 8 h 40 min
  });
  it("is never negative", () => assert.equal(dayHours(at(WEEK, "17:00"), at(WEEK, "08:00")), 0));
});

describe("building a week", () => {
  const full = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"].map((d) => ({ date: d, clockIn: at(d, "08:00"), clockOut: at(d, "17:00") }));

  it("adds up a normal finished week and waits for approval", () => {
    const w = buildWeek(full, WEEK, "2026-12-21");
    assert.deepEqual(w.entries.map((e) => [e.day, e.hours]), [["Mon", 9], ["Tue", 9], ["Wed", 9], ["Thu", 9], ["Fri", 9]]);
    assert.equal(w.totalHours, 45);
    assert.equal(w.status, "submitted");
    assert.equal(overtime(w.totalHours), 5);
  });

  it("stays in progress while the week is still running", () => {
    assert.equal(buildWeek(full, WEEK, "2026-12-20").status, "draft");
  });

  it("flags a past day with no clock-out and counts it as 0 hours", () => {
    const rows = [...full.slice(0, 4), { date: "2026-12-18", clockIn: at("2026-12-18", "08:00"), clockOut: null }];
    const w = buildWeek(rows, WEEK, "2026-12-21");
    const fri = w.entries.find((e) => e.day === "Fri")!;
    assert.equal(fri.noClockOut, true);
    assert.equal(fri.note, "No clock-out");
    assert.equal(fri.hours, 0);
    assert.equal(w.totalHours, 36);
  });

  it("shows today as clocked in, not missing", () => {
    const w = buildWeek([{ date: "2026-12-18", clockIn: at("2026-12-18", "08:00"), clockOut: null }], WEEK, "2026-12-18");
    assert.deepEqual(w.entries, [{ day: "Fri", hours: 0, note: "Clocked in", noClockOut: false }]);
  });

  it("ignores days without a clock-in and days outside the week", () => {
    const rows = [{ date: "2026-12-15", clockIn: null, clockOut: null }, { date: "2026-12-21", clockIn: at("2026-12-21", "08:00"), clockOut: at("2026-12-21", "12:00") }];
    assert.deepEqual(buildWeek(rows, WEEK, "2026-12-22").entries, []);
  });

  it("has no overtime at 40 hours or less", () => {
    assert.equal(overtime(40), 0);
    assert.equal(overtime(38.5), 0);
    assert.equal(overtime(42.25), 2.25);
  });
});
