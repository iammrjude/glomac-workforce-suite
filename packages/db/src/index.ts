// packages/db/src/index.ts
export { connect, disconnect } from "./connect.ts";
export * from "./models.ts";
export { calculatePay, payeAnnual, PAYE_BANDS, type PayBreakdown } from "./payroll.ts";
export * from "./services.ts";
export * from "./timesheets.ts";
export * from "./plans.ts";
export * from "./rate-limit.ts";
export * from "./payroll-rules.ts";
export * from "./company-rules.ts";

/** Turn Mongoose documents (ObjectIds, Dates, Maps) into plain JSON for Client Components. */
export function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
