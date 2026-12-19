// packages/email/src/index.ts
export * from "./config.ts";
export * from "./templates.ts";
export { calendarInvite, type Invite } from "./ics.ts";
export { describeSchedule, nextReportRun, WEEKDAYS, type Frequency } from "./schedule.ts";
export { emailReceipt, invoiceTotal, ownerOf, PAY_METHOD_LABEL, recordInvoicePayment, recordPaymentProblem } from "./billing.ts";
export { buildMessage, MAX_ATTEMPTS, processQueue, queueEmail, retryEmail, RETRY_MINUTES, type EmailInput, type QueueResult } from "./queue.ts";
