// packages/email/src/email.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_KINDS, renderEmail } from "./templates.ts";
import { describeSchedule, nextReportRun } from "./schedule.ts";
import { calendarInvite } from "./ics.ts";
import { fromAddress, senderFor, smtpConfig } from "./config.ts";
import { buildMessage } from "./queue.ts";

const brand = { name: "Adewale Foods", initials: "AF", email: "hr@adewale.ng", colors: { primary: "#14213D" } };

test("every kind renders a subject, HTML and text", () => {
  for (const k of ALL_KINDS) {
    const m = renderEmail(k, brand, { first: "Tunde", link: "https://hr.example.com/x", code: "123456", number: "INV-2026-0001" });
    assert.ok(m.subject.length > 3, k);
    assert.match(m.html, /^<!doctype html>/, k);
    assert.ok(!m.html.includes("undefined"), `${k} shows "undefined"`);
    assert.ok(m.text.includes("Sent by Workforce Suite"), k);
  }
});

test("values are escaped and unsafe links are blocked", () => {
  const m = renderEmail("invite", { name: "<b>Bad</b>" }, { first: "<script>x</script>", by: "A", role: "HR", expires: "soon", link: "javascript:alert(1)" });
  assert.ok(!m.html.includes("<script>"));
  assert.ok(m.html.includes("&lt;script&gt;"));
  assert.ok(!m.html.includes("javascript:"));
});

test("sign-in code email shows the code", () => {
  const m = renderEmail("code", brand, { first: "Ada", code: "482913" });
  assert.match(m.subject, /482913/);
  assert.match(m.text, /Code: 482913/);
});

test("weekly and monthly report dates (6 am Lagos = 05:00 UTC)", () => {
  // Saturday 12 Dec 2026, 20:00 UTC → next Monday is 14 Dec
  const after = new Date("2026-12-12T20:00:00Z");
  assert.equal(nextReportRun("weekly", 1, after)?.toISOString(), "2026-12-14T05:00:00.000Z");
  assert.equal(nextReportRun("monthly", 1, after)?.toISOString(), "2027-01-01T05:00:00.000Z");
  assert.equal(nextReportRun("monthly", 13, after)?.toISOString(), "2026-12-13T05:00:00.000Z");
  // Exactly at a run time: the next one, not the same one
  assert.equal(nextReportRun("weekly", 1, new Date("2026-12-14T05:00:00Z"))?.toISOString(), "2026-12-21T05:00:00.000Z");
  assert.equal(nextReportRun("monthly", 28, new Date("2027-02-28T05:00:00Z"))?.toISOString(), "2027-03-28T05:00:00.000Z");
  assert.equal(nextReportRun("none", 1, after), undefined);
  assert.equal(describeSchedule("monthly", 1), "Emailed monthly on the 1st");
  assert.equal(describeSchedule("weekly", 1), "Emailed every Monday");
});

test("calendar invite is valid iCalendar", () => {
  const ics = calendarInvite({ uid: "demo-1@workforcesuite", start: new Date("2026-12-15T09:00:00Z"), minutes: 30, title: "Demo, with Glomac; today", organizer: { name: "Glomac", email: "sales@glomac.ng" }, attendee: { email: "ada@x.ng" } });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /METHOD:REQUEST/);
  assert.match(ics, /DTSTART:20261215T090000Z/);
  assert.match(ics, /DTEND:20261215T093000Z/);
  assert.match(ics, /SUMMARY:Demo\\, with Glomac\\; today/);
  for (const line of ics.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75, line);
});

test("SMTP settings come from the environment", () => {
  assert.equal(smtpConfig({}), null);
  const g = smtpConfig({ SMTP_HOST: "smtp.gmail.com", SMTP_PORT: "465", SMTP_USER: "a@gmail.com", SMTP_PASS: "abcd efgh ijkl mnop" });
  assert.deepEqual(g, { host: "smtp.gmail.com", port: 465, secure: true, user: "a@gmail.com", pass: "abcdefghijklmnop" });
  assert.equal(smtpConfig({ SMTP_HOST: "smtp.office365.com" })?.secure, false);
  assert.deepEqual(fromAddress({ EMAIL_FROM: "Workforce Suite <notifications@theglomacgroup.com>" }), { name: "Workforce Suite", address: "notifications@theglomacgroup.com" });
});

test("company emails use our address but the company's name and reply-to", () => {
  const env = { EMAIL_FROM: "Workforce Suite <notifications@theglomacgroup.com>", EMAIL_REPLY_TO: "support@theglomacgroup.com" };
  const c = senderFor(brand, false, env);
  assert.deepEqual(c.from, { name: "Adewale Foods via Workforce Suite", address: "notifications@theglomacgroup.com" });
  assert.equal(c.replyTo, "hr@adewale.ng");
  const p = senderFor(brand, true, env);
  assert.equal(p.from.name, "Workforce Suite");
  assert.equal(p.replyTo, "support@theglomacgroup.com");
});

test("a queued job becomes a Nodemailer message", () => {
  const b = buildMessage({ to: "ada@x.ng", kind: "demo", brand, data: { first: "Ada", when: "Tuesday" }, platform: true, ics: "BEGIN:VCALENDAR" });
  assert.equal(b.message.to, "ada@x.ng");
  assert.equal(b.message.icalEvent?.method, "REQUEST");
  assert.throws(() => buildMessage({ to: "a@b.ng", kind: "nope" }));
});
