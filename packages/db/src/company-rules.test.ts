// packages/db/src/company-rules.test.ts
/** Tests for company rules, payday and the location check (company-rules.ts). Run with:  npm test -w @workforce/db */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { checkLocation, clampRule, distanceM, nextPayday, paydayIn, rulesOf, supervisorLinkLive } from "./company-rules.ts";

describe("company rules", () => {
  it("uses the defaults when nothing is set", () => {
    assert.deepEqual(rulesOf({}), { lateAfterMinutes: 15, overtimeAfterHours: 40, overtimeRate: 1.5, payday: 28, kioskPhoto: false, photoDays: 30 });
    assert.equal(rulesOf({ rules: { overtimeAfterHours: 45, photoDays: null } }).overtimeAfterHours, 45);
  });
  it("keeps saved values inside the allowed range", () => {
    assert.equal(clampRule("photoDays", 365), 90);
    assert.equal(clampRule("photoDays", 1), 7);
    assert.equal(clampRule("overtimeRate", Number.NaN), 1.5);
  });
});

describe("payday", () => {
  it("a fixed day of the month", () => assert.equal(paydayIn(2026, 11, 25).toISOString().slice(0, 10), "2026-12-25"));
  it("the last working day skips the weekend", () => {
    assert.equal(paydayIn(2027, 0, 0).toISOString().slice(0, 10), "2027-01-29"); // 31 Jan 2027 is a Sunday
    assert.equal(paydayIn(2026, 11, 0).toISOString().slice(0, 10), "2026-12-31"); // Thursday
  });
  it("moves to next month once this month's has passed", () => {
    assert.equal(nextPayday(25, new Date("2026-12-28T10:00:00Z")).toISOString().slice(0, 10), "2027-01-25");
    assert.equal(nextPayday(28, new Date("2026-12-18T10:00:00Z")).toISOString().slice(0, 10), "2026-12-28");
  });
});

describe("location check for phone clock-in", () => {
  const hq = { name: "Lagos HQ", lat: 6.4281, lng: 3.4219, radius: 200 };
  const at = (dLatM: number, accuracy = 20) => ({ lat: hq.lat + dLatM / 111_320, lng: hq.lng, accuracy });
  it("measures distance", () => assert.ok(Math.abs(distanceM(hq, at(1000)) - 1000) < 5));
  it("no branch locations set: no check", () => assert.deepEqual(checkLocation([{ name: "HQ" }], { pos: null }), { ok: true, checked: false }));
  it("people allowed to clock in anywhere: no check", () => assert.equal(checkLocation([hq], { anywhere: true, pos: null }).ok, true));
  it("inside the allowed distance: clocked in", () => {
    const r = checkLocation([hq], { pos: at(150) });
    assert.equal(r.ok, true);
    assert.equal(r.ok && r.checked && r.branch, "Lagos HQ");
  });
  it("too far: refused with the distance", () => {
    const r = checkLocation([hq], { pos: at(1400) });
    assert.equal(r.ok, false);
    assert.match(!r.ok ? r.message : "", /1\.4 km from Lagos HQ/);
  });
  it("location off or too inaccurate: refused", () => {
    assert.equal(!checkLocation([hq], { pos: null }).ok && "no_location", "no_location");
    const r = checkLocation([hq], { pos: at(10, 450) });
    assert.equal(!r.ok && r.reason, "inaccurate");
  });
  it("any branch counts", () => {
    const abuja = { name: "Abuja", lat: 9.0579, lng: 7.4951, radius: 300 };
    const r = checkLocation([hq, abuja], { pos: { lat: abuja.lat, lng: abuja.lng + 0.001, accuracy: 30 } });
    assert.equal(r.ok && r.checked && r.branch, "Abuja");
  });
});

describe("school supervisor links", () => {
  const now = new Date("2026-12-18T10:00:00Z");
  it("work until 30 days after the programme ends", () => {
    assert.equal(supervisorLinkLive({ endDate: new Date("2026-11-30") }, now), true);
    assert.equal(supervisorLinkLive({ endDate: new Date("2026-11-01") }, now), false);
  });
  it("work while the end date isn't set", () => assert.equal(supervisorLinkLive({}, now), true));
  it("a fresh link from HR works until its own date", () => {
    assert.equal(supervisorLinkLive({ endDate: new Date("2026-01-01"), validUntil: new Date("2027-01-10") }, now), true);
    assert.equal(supervisorLinkLive({ validUntil: new Date("2026-12-01") }, now), false);
  });
});
