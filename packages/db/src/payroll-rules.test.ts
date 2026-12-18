// packages/db/src/payroll-rules.test.ts
/** Tests for who may do each payroll step (payroll-rules.ts). Run with:  npm test -w @workforce/db */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canSendBackPayroll, payrollStatusesFor, payrollStepRule, type PayrollActor } from "./payroll-rules.ts";

const who = (role: string, extra: Partial<PayrollActor> = {}): PayrollActor => ({ role, userId: `u-${role}`, deputies: [], preparedById: "u-hr", hasFinanceOfficer: true, ...extra });

describe("payroll steps", () => {
  it("HR Officer checks a prepared run; Staff Members and Finance can't", () => {
    assert.equal(payrollStepRule("draft", who("hr")).can, true);
    assert.equal(payrollStepRule("draft", who("employee")).can, false);
    assert.equal(payrollStepRule("draft", who("finance")).can, false);
  });
  it("only the Finance Officer does the Finance check when there is one", () => {
    assert.equal(payrollStepRule("hr_checked", who("finance")).can, true);
    assert.equal(payrollStepRule("hr_checked", who("hr")).can, false);
    assert.equal(payrollStepRule("hr_checked", who("owner")).can, false);
  });
  it("the HR Officer does the Finance check when there's no Finance Officer, and it is marked", () => {
    const r = payrollStepRule("hr_checked", who("hr", { hasFinanceOfficer: false }));
    assert.equal(r.can, true);
    assert.equal(r.forFinance, true);
  });
  it("only the Company Owner or a deputy gives the final approval", () => {
    assert.equal(payrollStepRule("finance_checked", who("owner")).can, true);
    assert.equal(payrollStepRule("finance_checked", who("hr")).can, false);
    assert.equal(payrollStepRule("finance_checked", who("manager", { userId: "u-dir", deputies: ["u-dir"] })).can, true);
    assert.equal(payrollStepRule("finance_checked", who("finance")).can, false);
  });
  it("whoever prepared the run can never give its final approval", () => {
    const owner = who("owner", { userId: "u-own", preparedById: "u-own" });
    const r = payrollStepRule("finance_checked", owner);
    assert.equal(r.can, false);
    assert.match(r.reason ?? "", /prepared this payroll/);
    assert.equal(payrollStepRule("finance_checked", who("hr", { userId: "u-hr", deputies: ["u-hr"] })).can, false);
  });
  it("the HR Officer marks an approved run as paid", () => {
    assert.equal(payrollStepRule("owner_approved", who("hr")).can, true);
    assert.equal(payrollStepRule("owner_approved", who("finance")).can, false);
    assert.equal(payrollStepRule("paid", who("hr")).can, false);
  });
  it("sending back and the inbox follow the same rules", () => {
    assert.equal(canSendBackPayroll("hr_checked", who("finance")), true);
    assert.equal(canSendBackPayroll("finance_checked", who("finance")), false);
    assert.equal(canSendBackPayroll("draft", who("hr")), false);
    assert.deepEqual(payrollStatusesFor(who("finance")), ["hr_checked"]);
    assert.deepEqual(payrollStatusesFor(who("owner")), ["draft", "finance_checked", "owner_approved"]);
    assert.deepEqual(payrollStatusesFor(who("hr", { hasFinanceOfficer: false })), ["draft", "hr_checked", "owner_approved"]);
  });
});
