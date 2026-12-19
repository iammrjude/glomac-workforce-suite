// packages/db/src/models.ts
import mongoose, { Schema, type InferSchemaType, type Model, type Types } from "mongoose";

const { ObjectId } = Schema.Types;
const opts = { timestamps: true } as const;

function mk<S extends Schema>(name: string, schema: S) {
  type T = InferSchemaType<S>;
  return (mongoose.models[name] as Model<T> | undefined) ?? mongoose.model<T>(name, schema);
}

export type WithId<T> = T & { _id: Types.ObjectId };

/* ───────────── Constants ───────────── */

export const STAFF_TYPES = ["full_time", "contract", "part_time", "casual", "intern", "nysc", "apprentice", "consultant"] as const;
export type StaffType = (typeof STAFF_TYPES)[number];
export const STAFF_TYPE_LABEL: Record<StaffType, string> = {
  full_time: "Full-time", contract: "Contract", part_time: "Part-time", casual: "Casual",
  intern: "Intern", nysc: "NYSC", apprentice: "Apprentice", consultant: "Consultant",
};
/** HR workspace titles: owner = Company Owner, hr = HR Officer, manager = Line Manager, employee = Staff Member, finance = Finance Officer. */
export const ROLES = ["owner", "hr", "manager", "employee", "intern", "auditor", "finance", "glomac_admin"] as const;
export type Role = (typeof ROLES)[number];
export const MODULES = ["people", "hiring", "interns", "leave", "attendance", "payroll", "performance", "training", "projects", "messages", "meetings", "reports", "coop"] as const;
export const PAYROLL_STEPS = ["draft", "hr_checked", "finance_checked", "owner_approved", "paid"] as const;
export const JOB_STAGES = ["applied", "screening", "interview", "offer", "hired", "rejected"] as const;
export const INTERN_STAGES = ["applied", "screening", "chat", "shortlisted", "accepted", "confirmed", "rejected"] as const;

/* ───────────── Glomac-level ───────────── */

const planSchema = new Schema({
  key: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  minPeople: { type: Number, default: 0 },
  maxPeople: { type: Number, default: 0 },
  priceMonthly: { type: Number, default: 0 },
  priceYearly: { type: Number, default: 0 },
  features: { type: [String], default: [] },
  // Storage included with the plan, in GB
  storageGB: { type: Number, default: 10 },
  active: { type: Boolean, default: true },
}, opts);
export const Plan = mk("Plan", planSchema);

const companySchema = new Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  initials: { type: String, default: "CO" },
  colors: {
    primary: { type: String, default: "#14213D" },
    accent: { type: String, default: "#1F7A70" },
    highlight: { type: String, default: "#E9B949" },
  },
  industry: { type: String, default: "" },
  size: { type: String, default: "" },
  address: { type: String, default: "" },
  state: { type: String, default: "Lagos" },
  rcNumber: { type: String, default: "" },
  // Shown on the company's public careers page
  careersHeadline: { type: String, default: "" },
  careersIntro: { type: String, default: "" },
  about: { type: String, default: "" },
  tin: { type: String, default: "" },
  email: { type: String, default: "" },
  phone: { type: String, default: "" },
  planKey: { type: String, default: "free" },
  billing: { type: String, enum: ["monthly", "yearly"], default: "monthly" },
  status: { type: String, enum: ["trial", "active", "read_only", "suspended"], default: "trial" },
  trialEndsAt: { type: Date },
  setupStep: { type: Number, default: 0 },
  setupDone: { type: Boolean, default: false },
  modules: { type: [String], default: [...MODULES].filter((m) => m !== "coop") },
  isGlomac: { type: Boolean, default: false },
  departments: { type: [String], default: [] },
  locations: { type: [String], default: [] },
  leaveTypes: {
    type: [{ key: String, name: String, days: Number, paid: Boolean }],
    default: [
      { key: "annual", name: "Annual leave", days: 20, paid: true },
      { key: "sick", name: "Sick leave", days: 10, paid: true },
      { key: "casual", name: "Casual leave", days: 5, paid: true },
      { key: "maternity", name: "Maternity leave", days: 84, paid: true },
      { key: "unpaid", name: "Unpaid leave", days: 30, paid: false },
    ],
  },
  reviewCriteria: {
    type: [String],
    default: ["Quality of work", "Punctuality and attendance", "Learning and initiative", "Teamwork", "Communication", "Professional conduct"],
  },
  approvalChains: {
    type: [{ kind: String, steps: [String] }],
    default: [
      { kind: "leave", steps: ["Line manager", "HR"] },
      { kind: "payroll", steps: ["HR", "Finance", "Owner"] },
      { kind: "hiring", steps: ["Hiring manager", "HR", "Owner"] },
    ],
  },
  security: {
    twoFactor: { type: Boolean, default: false },
    sessionHours: { type: Number, default: 12 },
    allowGlomacSupport: { type: Boolean, default: false },
  },
  integrations: { type: [String], default: [] },
  // Annual leave days per staff type (overrides the annual leave type's default)
  leaveByType: { type: Map, of: Number, default: {} },
  legalName: { type: String, default: "" },
  website: { type: String, default: "" },
  workStarts: { type: String, default: "08:00" },
  /* Company rules the Company Owner or HR Officer can change in Settings → Company. */
  rules: {
    // Late when clocking in more than this many minutes after the work start time
    lateAfterMinutes: { type: Number, default: 15 },
    // Overtime starts after this many hours in a week, and is paid at this rate
    overtimeAfterHours: { type: Number, default: 40 },
    overtimeRate: { type: Number, default: 1.5 },
    // Payday: day of the month (1–28), or 0 for the last working day
    payday: { type: Number, default: 28 },
    // Kiosk photo check: off by default; photos are deleted after this many days (7–90)
    kioskPhoto: { type: Boolean, default: false },
    photoDays: { type: Number, default: 30 },
  },
  /* Up to two people the Company Owner allows to give the final payroll approval in their place (user ids). */
  payrollDeputies: { type: [ObjectId], default: [] },
  /* Where each branch is, for the location check on phone clock-in. Branches without a location have no check. */
  branchGeo: { type: [{ name: String, lat: Number, lng: Number, radius: { type: Number, default: 200 } }], default: [] },
  certPrefix: { type: String, default: "" },
  // Kinds of worker this company has (chosen during setup)
  staffTypes: { type: [String], default: [...STAFF_TYPES] },
  // Report builder presets: a name and the query string that rebuilds the report
  savedReports: {
    type: [{
      name: String, query: String, by: String, at: Date,
      // Optional schedule: email a "report ready" link to chosen HR/owner users
      schedule: {
        frequency: { type: String, enum: ["none", "weekly", "monthly"], default: "none" },
        day: { type: Number, default: 1 }, // weekly: 0 Sunday … 6 Saturday; monthly: 1–28
        recipients: { type: [ObjectId], default: [] }, // User ids in this company
        nextRunAt: Date,
        lastRunAt: Date,
      },
    }],
    default: [],
  },
  // Shared clock-in tablets: a hash of each device's secret and where it is
  kiosks: { type: [{ tokenHash: String, location: String, by: String, at: Date }], default: [] },
  /* Owner console */
  // Paid extras switched on for this company (keys from PlatformSettings.addOns)
  addOns: { type: [String], default: [] },
  // Notes the Glomac team keeps about this client
  consoleNotes: { type: [{ text: String, team: String, by: String, at: Date }], default: [] },
  // Files stored for this workspace, in MB
  storageMB: { type: Number, default: 0 },
  // Support can pause the automatic read-only lock while a payment problem is sorted out
  lockPausedUntil: { type: Date },
  // Why the workspace is read-only or suspended: "billing" (unpaid, reopens when paid) or "console" (the Console Owner suspended it; only they reopen it)
  lockReason: { type: String, enum: ["", "billing", "console"], default: "" },
  // When they became a client (sign-up date), and an agreed monthly price for Enterprise contracts
  customerSince: { type: Date },
  customPrice: { type: Number, default: 0 },
  // The date the next subscription invoice is due to be created (set when a paid plan starts)
  nextInvoiceAt: { type: Date },
}, opts);
export const Company = mk("Company", companySchema);
export type CompanyDoc = WithId<InferSchemaType<typeof companySchema>>;

const userSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true },
  passwordHash: { type: String, default: "" },
  role: { type: String, enum: ROLES, required: true },
  companyId: { type: ObjectId, ref: "Company", index: true },
  employeeId: { type: ObjectId, ref: "Employee" },
  status: { type: String, enum: ["active", "invited", "disabled"], default: "active" },
  inviteToken: { type: String, index: true },
  inviteExpires: { type: Date },
  invitedBy: { type: String, default: "" },
  resetToken: { type: String, index: true },
  resetExpires: { type: Date },
  // One-time sign-in code (phone or email), stored hashed
  otpHash: { type: String, default: "" },
  otpExpires: { type: Date },
  otpTries: { type: Number, default: 0 },
  lastLoginAt: { type: Date },
  // Glomac staff (role glomac_admin): what they can do in the owner console
  consoleRole: { type: String, enum: ["owner", "sales", "support"], default: "owner" },
  // Wrong passwords in a row, and when the account may try again (owner console)
  failedLogins: { type: Number, default: 0 },
  // Raised when the password changes, which signs this person out on every other device
  sessionVersion: { type: Number, default: 0 },
  lockedUntil: { type: Date },
}, opts);
export const User = mk("User", userSchema);
export type UserDoc = WithId<InferSchemaType<typeof userSchema>>;

/* ───────────── People ───────────── */

const employeeSchema = new Schema({
  companyId: { type: ObjectId, ref: "Company", required: true, index: true },
  staffNo: { type: String, required: true },
  name: { type: String, required: true },
  email: { type: String, default: "" },
  phone: { type: String, default: "" },
  staffType: { type: String, enum: STAFF_TYPES, default: "full_time" },
  jobTitle: { type: String, default: "" },
  department: { type: String, default: "" },
  location: { type: String, default: "Lagos HQ" },
  managerId: { type: ObjectId, ref: "Employee" },
  mentorId: { type: ObjectId, ref: "Employee" },
  startDate: { type: Date },
  endDate: { type: Date },
  status: { type: String, enum: ["active", "on_leave", "probation", "exited"], default: "active" },
  monthlyGross: { type: Number, default: 0 },
  bankName: { type: String, default: "" },
  accountLast4: { type: String, default: "" },
  pfa: { type: String, default: "" },
  dateOfBirth: { type: Date },
  address: { type: String, default: "" },
  emergencyContact: { type: String, default: "" },
  kioskPin: { type: String, default: "" },
  // Field staff, drivers or remote workers: phone clock-in works anywhere, without the location check
  clockAnywhere: { type: Boolean, default: false },
  kioskTries: { type: Number, default: 0 },
  leaveTaken: { type: Map, of: Number, default: {} },
  documents: { type: [{ name: String, kind: String, size: String, uploadedAt: Date }], default: [] },
  // Interns, NYSC, trainees
  cohortId: { type: ObjectId, ref: "Cohort" },
  school: { type: String, default: "" },
  course: { type: String, default: "" },
  stipend: { type: Number, default: 0 },
  /* School or NYSC supervisor's secure link. It works until 30 days after the programme ends (or validUntil, after HR sends a fresh link). */
  supervisor: { name: String, email: String, token: String, validUntil: Date },
  rotations: { type: [{ department: String, mentorId: { type: ObjectId, ref: "Employee" }, startWeek: Number, endWeek: Number }], default: [] },
  evaluation: {
    ratings: { type: Map, of: Number },
    overall: Number, strengths: String, improve: String, recommendation: String, by: String, at: Date,
  },
  selfAssessment: { workedOn: String, skills: String, improve: String, ratings: { type: Map, of: Number }, at: Date },
  forms: { type: [{ name: String, detail: String, companySignedAt: Date, companySignedBy: String, schoolSignedAt: Date, uploaded: Boolean }], default: [] },
  exitChecklist: { type: [{ label: String, detail: String, done: Boolean }], default: [] },
  completedAt: { type: Date },
  certificateId: { type: ObjectId, ref: "Certificate" },
}, opts);
employeeSchema.index({ companyId: 1, staffNo: 1 }, { unique: true });
export const Employee = mk("Employee", employeeSchema);
export type EmployeeDoc = WithId<InferSchemaType<typeof employeeSchema>>;

const cohortSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  name: { type: String, required: true },
  kind: { type: String, enum: ["siwes", "nysc", "graduate", "apprentice"], default: "siwes" },
  start: Date, end: Date,
  weeks: { type: Number, default: 24 },
  status: { type: String, enum: ["planned", "active", "finishing", "done"], default: "active" },
}, opts);
export const Cohort = mk("Cohort", cohortSchema);

const logbookSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  employeeId: { type: ObjectId, ref: "Employee", required: true, index: true },
  week: { type: Number, required: true },
  weekStart: Date,
  days: { type: [{ date: Date, text: String, hours: Number }], default: [] },
  submittedAt: Date,
  mentorSignedAt: Date, mentorName: String, mentorComment: String,
  schoolSignedAt: Date, schoolComment: String,
}, opts);
export const Logbook = mk("Logbook", logbookSchema);

/* ───────────── Time and leave ───────────── */

const leaveSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  employeeId: { type: ObjectId, ref: "Employee", required: true, index: true },
  type: { type: String, required: true },
  start: { type: Date, required: true },
  end: { type: Date, required: true },
  days: { type: Number, required: true },
  reason: { type: String, default: "" },
  status: { type: String, enum: ["pending", "approved", "rejected", "cancelled"], default: "pending" },
  decidedBy: String, decidedAt: Date, comment: String,
}, opts);
export const LeaveRequest = mk("LeaveRequest", leaveSchema);

const attendanceSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  employeeId: { type: ObjectId, ref: "Employee", required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  clockIn: Date, clockOut: Date,
  method: { type: String, enum: ["kiosk", "app", "location", "manual"], default: "kiosk" },
  late: { type: Boolean, default: false },
  /* Set when a manager fixes a missing or wrong clock-out. */
  editedBy: String, editedAt: Date,
  /* Phone clock-in: where the phone was, and how far from the branch (metres). */
  geoIn: { lat: Number, lng: Number, accuracy: Number, distance: Number, branch: String },
  geoOut: { lat: Number, lng: Number, accuracy: Number, distance: Number, branch: String },
  /* Kiosk photo check: whether a photo was taken (the photo itself is in AttendancePhoto). */
  photoIn: { type: String, enum: ["", "taken", "missing"], default: "" },
  photoOut: { type: String, enum: ["", "taken", "missing"], default: "" },
}, opts);
attendanceSchema.index({ companyId: 1, employeeId: 1, date: 1 }, { unique: true });
export const Attendance = mk("Attendance", attendanceSchema);

/** Kiosk photo check: a small photo at clock-in or clock-out. Deleted automatically at expiresAt (the company's set number of days). */
const attendancePhotoSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  employeeId: { type: ObjectId, ref: "Employee", required: true },
  date: { type: String, required: true },
  kind: { type: String, enum: ["in", "out"], required: true },
  at: { type: Date, required: true },
  jpeg: { type: Buffer, required: true },
  expiresAt: { type: Date, required: true },
}, opts);
attendancePhotoSchema.index({ companyId: 1, employeeId: 1, date: 1, kind: 1 }, { unique: true });
attendancePhotoSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AttendancePhoto = mk("AttendancePhoto", attendancePhotoSchema);

const timesheetSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  employeeId: { type: ObjectId, ref: "Employee", required: true },
  weekStart: { type: String, required: true },
  entries: { type: [{ day: String, hours: Number, projectId: { type: ObjectId, ref: "Project" }, note: String, noClockOut: { type: Boolean, default: false } }], default: [] },
  totalHours: { type: Number, default: 0 },
  status: { type: String, enum: ["draft", "submitted", "approved", "rejected"], default: "draft" },
  decidedBy: String,
}, opts);
export const Timesheet = mk("Timesheet", timesheetSchema);

/* ───────────── Payroll ───────────── */

const salaryStructureSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  name: { type: String, required: true },
  staffTypes: { type: [String], default: [] },
  basicPct: { type: Number, default: 50 },
  housingPct: { type: Number, default: 25 },
  transportPct: { type: Number, default: 15 },
  otherPct: { type: Number, default: 10 },
  pension: { type: Boolean, default: true },
  nhf: { type: Boolean, default: true },
  wht: { type: Boolean, default: false },
}, opts);
export const SalaryStructure = mk("SalaryStructure", salaryStructureSchema);

const payrollRunSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  period: { type: String, required: true }, // YYYY-MM
  status: { type: String, enum: PAYROLL_STEPS, default: "draft" },
  headcount: { type: Number, default: 0 },
  gross: { type: Number, default: 0 },
  deductions: { type: Number, default: 0 },
  net: { type: Number, default: 0 },
  paye: { type: Number, default: 0 },
  pension: { type: Number, default: 0 },
  payDate: Date,
  history: { type: [{ step: String, by: String, at: Date }], default: [] },
  // Who prepared it: they can never give its final approval
  preparedById: { type: ObjectId },
  bankRef: { type: String, default: "" },
  paidAt: Date,
  // Statutory remittances for this run: paye, pension, nhf, nsitf
  remittances: { type: [{ key: String, filedAt: Date, by: String, ref: String }], default: [] },
}, opts);
payrollRunSchema.index({ companyId: 1, period: 1 }, { unique: true });
export const PayrollRun = mk("PayrollRun", payrollRunSchema);

const payslipSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  runId: { type: ObjectId, ref: "PayrollRun", required: true, index: true },
  employeeId: { type: ObjectId, ref: "Employee", required: true, index: true },
  period: { type: String, required: true },
  gross: Number, basic: Number, housing: Number, transport: Number, other: Number,
  paye: Number, pension: Number, nhf: Number, wht: Number, coop: { type: Number, default: 0 },
  net: Number,
  paidAt: Date,
}, opts);
export const Payslip = mk("Payslip", payslipSchema);

/* ───────────── Hiring ───────────── */

const jobSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  title: { type: String, required: true },
  department: { type: String, default: "" },
  location: { type: String, default: "" },
  staffType: { type: String, enum: STAFF_TYPES, default: "full_time" },
  isInternship: { type: Boolean, default: false },
  description: { type: String, default: "" },
  requirements: { type: [String], default: [] },
  salaryRange: { type: String, default: "" },
  places: { type: Number, default: 1 },
  status: { type: String, enum: ["draft", "open", "closed"], default: "draft" },
  closesAt: Date,
  startDate: Date,
  durationMonths: Number,
  // Set in the HR app's job editor
  questions: { type: [{ text: String, kind: { type: String, default: "text" } }], default: [] },
  hiringManagerId: { type: ObjectId, ref: "Employee" },
  internalFirst: { type: Boolean, default: false },
}, opts);
export const Job = mk("Job", jobSchema);

const applicationSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  jobId: { type: ObjectId, ref: "Job", index: true },
  isInternship: { type: Boolean, default: false },
  name: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, default: "" },
  location: { type: String, default: "" },
  stage: { type: String, default: "applied" },
  source: { type: String, default: "Careers page" },
  cvName: { type: String, default: "" },
  coverNote: { type: String, default: "" },
  experience: { type: String, default: "" },
  reference: { type: String },
  notes: { type: [{ by: String, text: String, rating: Number, at: Date }], default: [] },
  // Internship fields
  school: String, course: String, level: String, matricNo: String,
  internshipType: String, durationMonths: Number, startDate: Date, endDate: Date,
  departmentWanted: String,
  letterUploaded: { type: Boolean, default: false },
  supervisor: { name: String, email: String, phone: String },
  acceptance: {
    department: String, mentorId: { type: ObjectId, ref: "Employee" }, start: Date, end: Date, stipend: Number,
    letterRef: String, sentAt: Date, acceptedAt: Date, declinedAt: Date, token: String,
    cohortId: { type: ObjectId, ref: "Cohort" }, employeeId: { type: ObjectId, ref: "Employee" },
  },
  schoolNote: String,
  schoolConfirmedAt: Date,
  supervisorToken: String,
}, opts);
export const Application = mk("Application", applicationSchema);
export type ApplicationDoc = WithId<InferSchemaType<typeof applicationSchema>>;

const interviewSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  applicationId: { type: ObjectId, ref: "Application", required: true },
  at: { type: Date, required: true },
  kind: { type: String, default: "Panel interview" },
  place: { type: String, default: "Google Meet" },
  panel: { type: [{ type: ObjectId, ref: "Employee" }], default: [] },
  scorecards: {
    type: [{ by: String, byId: { type: ObjectId, ref: "Employee" }, ratings: { type: Map, of: Number }, average: Number, recommendation: String, notes: String, at: Date }],
    default: [],
  },
}, opts);
export const Interview = mk("Interview", interviewSchema);

const offerSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  applicationId: { type: ObjectId, ref: "Application", required: true },
  salary: Number,
  startDate: Date,
  status: { type: String, enum: ["draft", "sent", "accepted", "declined"], default: "draft" },
  sentAt: Date,
  probationMonths: { type: Number, default: 3 },
  respondBy: Date,
  preparedBy: String,
  employeeId: { type: ObjectId, ref: "Employee" },
}, opts);
export const Offer = mk("Offer", offerSchema);

/* ───────────── Performance, training, projects ───────────── */

const reviewCycleSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  name: String, start: Date, end: Date,
  status: { type: String, enum: ["planned", "open", "closed"], default: "open" },
}, opts);
export const ReviewCycle = mk("ReviewCycle", reviewCycleSchema);

const reviewSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  cycleId: { type: ObjectId, ref: "ReviewCycle" },
  employeeId: { type: ObjectId, ref: "Employee", required: true },
  reviewer: String,
  kind: { type: String, enum: ["self", "manager"], default: "manager" },
  ratings: { type: Map, of: Number, default: {} },
  overall: Number,
  strengths: String, improve: String,
  status: { type: String, enum: ["not_started", "draft", "submitted"], default: "not_started" },
  submittedAt: Date,
}, opts);
export const Review = mk("Review", reviewSchema);

const goalSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  employeeId: { type: ObjectId, ref: "Employee", required: true },
  title: { type: String, required: true },
  due: Date,
  progress: { type: Number, default: 0 },
  status: { type: String, enum: ["on_track", "at_risk", "done"], default: "on_track" },
}, opts);
export const Goal = mk("Goal", goalSchema);

const courseSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  title: { type: String, required: true },
  category: String,
  hours: Number,
  mandatory: { type: Boolean, default: false },
  date: Date,
  trainer: String,
  enrolled: { type: [{ employeeId: { type: ObjectId, ref: "Employee" }, status: String, completedAt: Date }], default: [] },
}, opts);
export const Course = mk("Course", courseSchema);

const certTemplateSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  name: String,
  heading: { type: String, default: "Certificate of completion" },
  body: String,
  signatory: String,
}, opts);
export const CertTemplate = mk("CertTemplate", certTemplateSchema);

const certificateSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  number: { type: String, required: true, unique: true },
  employeeId: { type: ObjectId, ref: "Employee" },
  recipientName: { type: String, required: true },
  title: { type: String, required: true },
  detail: String,
  kind: { type: String, enum: ["training", "internship"], default: "training" },
  issuedAt: { type: Date, default: () => new Date() },
  revoked: { type: Boolean, default: false },
}, opts);
export const Certificate = mk("Certificate", certificateSchema);

const projectSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  name: { type: String, required: true },
  client: String,
  status: { type: String, enum: ["planning", "active", "on_hold", "done"], default: "active" },
  start: Date, end: Date,
  progress: { type: Number, default: 0 },
  budgetHours: Number,
  departments: { type: [String], default: [] },
  ownerId: { type: ObjectId, ref: "Employee" },
  description: { type: String, default: "" },
  budget: { type: Number, default: 0 },
  spent: { type: Number, default: 0 },
  milestones: { type: [{ title: String, due: Date, done: { type: Boolean, default: false } }], default: [] },
  members: { type: [{ employeeId: { type: ObjectId, ref: "Employee" }, role: String, percent: Number, start: Date, end: Date }], default: [] },
}, opts);
export const Project = mk("Project", projectSchema);

/* ───────────── Communication ───────────── */

const announcementSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  title: { type: String, required: true },
  body: String,
  audience: { type: String, default: "Everyone" },
  author: String,
  pinned: { type: Boolean, default: false },
}, opts);
export const Announcement = mk("Announcement", announcementSchema);

const conversationSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  participants: { type: [{ type: ObjectId, ref: "Employee" }], index: true },
  // Set for group chats
  name: { type: String, default: "" },
  lastMessageAt: Date,
}, opts);
export const Conversation = mk("Conversation", conversationSchema);

const messageSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  conversationId: { type: ObjectId, ref: "Conversation", required: true, index: true },
  senderId: { type: ObjectId, ref: "Employee", required: true },
  body: { type: String, required: true },
  readBy: { type: [{ type: ObjectId }], default: [] },
  reported: { type: Boolean, default: false },
}, opts);
export const Message = mk("Message", messageSchema);

const roomSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  name: String, department: String,
  tool: { type: String, enum: ["meet", "zoom", "teams"], default: "meet" },
  link: String,
  nextMeeting: Date,
  nextTitle: String,
}, opts);
export const MeetingRoom = mk("MeetingRoom", roomSchema);

const notificationSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  employeeId: { type: ObjectId, ref: "Employee", index: true },
  text: String, link: String,
  read: { type: Boolean, default: false },
}, opts);
export const Notification = mk("Notification", notificationSchema);

const taskSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  employeeId: { type: ObjectId, ref: "Employee", index: true },
  title: String, due: Date, source: String,
  done: { type: Boolean, default: false },
}, opts);
export const Task = mk("Task", taskSchema);

const checklistTemplateSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  name: String, kind: { type: String, default: "onboarding" },
  items: { type: [{ label: String, owner: String }], default: [] },
}, opts);
export const ChecklistTemplate = mk("ChecklistTemplate", checklistTemplateSchema);

const checklistSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  employeeId: { type: ObjectId, ref: "Employee" },
  name: String,
  items: { type: [{ label: String, owner: String, done: Boolean }], default: [] },
}, opts);
export const Checklist = mk("Checklist", checklistSchema);

/* ───────────── Cooperative (Glomac only) ───────────── */

const coopSchema = new Schema({
  companyId: { type: ObjectId, required: true, index: true },
  employeeId: { type: ObjectId, ref: "Employee", required: true, unique: true },
  percent: { type: Number, required: true },
  joinedAt: { type: Date, default: () => new Date() },
  status: { type: String, enum: ["active", "paused", "left"], default: "active" },
  contributions: { type: [{ period: String, amount: Number }], default: [] },
}, opts);
export const CoopMember = mk("CoopMember", coopSchema);

/* ───────────── Glomac business (console) ───────────── */

const invoiceSchema = new Schema({
  companyId: { type: ObjectId, ref: "Company", required: true, index: true },
  number: { type: String, required: true, unique: true },
  period: String,
  planKey: String,
  amount: Number,
  vat: Number,
  status: { type: String, enum: ["paid", "due", "overdue"], default: "due" },
  issuedAt: Date, dueAt: Date, paidAt: Date,
  method: String,
  /* Owner console */
  lines: { type: [{ description: String, detail: String, qty: Number, price: Number }], default: [] },
  periodStart: Date, periodEnd: Date,
  // Paystack's fee on the payment, in naira
  fee: { type: Number, default: 0 },
  reference: { type: String, default: "" },
  failedAt: Date,
  failReason: { type: String, default: "" },
  remindersSent: { type: [Date], default: [] },
  void: { type: Boolean, default: false },
  // What created it: the monthly/yearly run, a plan change, or Glomac by hand
  kind: { type: String, enum: ["subscription", "plan_change", "manual"], default: "manual" },
  // For subscription and plan-change invoices: whether this pays for a month or a year
  cycle: { type: String, enum: ["monthly", "yearly"] },
  // One subscription invoice per company per period, e.g. "sub:<companyId>:2027-01"; stops duplicates
  cycleKey: { type: String, unique: true, sparse: true },
}, opts);
export const Invoice = mk("Invoice", invoiceSchema);

/* ───────────── Email queue ───────────── */

// pending: waiting · sending: being sent now · sent · failed: gave up after 5 tries · logged: no SMTP set up, written to the log
export const EMAIL_STATUS = ["pending", "sending", "sent", "failed", "logged"] as const;
/** One email waiting to be sent (or already sent). Sent by the email worker; see packages/email. */
const emailJobSchema = new Schema({
  to: { type: String, required: true },
  kind: { type: String, required: true },
  // Company the email is about (for the console's email log), if any
  companyId: { type: ObjectId, ref: "Company", index: true },
  // true: sent as Workforce Suite; false: sent in the company's name ("Adewale Foods via Workforce Suite")
  platform: { type: Boolean, default: false },
  // Sender branding and the template's values, kept so the email can be rendered when it is sent
  brand: { type: Schema.Types.Mixed, default: {} },
  data: { type: Schema.Types.Mixed, default: {} },
  // Optional calendar invite (.ics text)
  ics: { type: String },
  status: { type: String, enum: EMAIL_STATUS, default: "pending", index: true },
  sendAfter: { type: Date, default: () => new Date(), index: true },
  attempts: { type: Number, default: 0 },
  lastError: { type: String, default: "" },
  sentAt: Date,
  subject: { type: String, default: "" },
  // Unique key so the same email is never queued twice (e.g. "reminder:INV-2026-0318:day7")
  dedupeKey: { type: String, unique: true, sparse: true },
}, opts);
emailJobSchema.index({ status: 1, sendAfter: 1 });
export const EmailJob = mk("EmailJob", emailJobSchema);

const licenceSchema = new Schema({
  companyId: { type: ObjectId, ref: "Company", required: true, index: true },
  key: { type: String, required: true, unique: true },
  planKey: String, seats: Number,
  expiresAt: Date,
  status: { type: String, enum: ["active", "trial", "expired", "revoked"], default: "active" },
  hosting: { type: String, enum: ["cloud", "self"], default: "cloud" },
  servers: { type: Number, default: 0 },
  issuedBy: { type: String, default: "" },
}, opts);
export const Licence = mk("Licence", licenceSchema);

/** A self-hosted server reporting in with its licence key (every 24 hours). */
const checkinSchema = new Schema({
  licenceId: { type: ObjectId, ref: "Licence", index: true },
  companyId: { type: ObjectId, ref: "Company", index: true },
  server: { type: String, required: true },
  version: { type: String, default: "" },
  seatsUsed: { type: Number, default: 0 },
  standby: { type: Boolean, default: false },
  at: { type: Date, default: () => new Date() },
}, opts);
checkinSchema.index({ licenceId: 1, server: 1 }, { unique: true });
export const LicenceCheckin = mk("LicenceCheckin", checkinSchema);

const ticketSchema = new Schema({
  companyId: { type: ObjectId, ref: "Company", index: true },
  subject: String,
  from: String,
  status: { type: String, enum: ["open", "waiting", "closed"], default: "open" },
  priority: { type: String, enum: ["low", "normal", "high"], default: "normal" },
  messages: { type: [{ from: String, body: String, at: Date, role: String, glomac: Boolean, internal: Boolean }], default: [] },
  category: { type: String, enum: ["billing", "feature", "payroll", "howto", "other"], default: "other" },
  // Who opened it, and their role at the client (e.g. "Owner")
  fromRole: { type: String, default: "" },
  fromEmail: { type: String, default: "" },
  draft: { type: String, default: "" },
  firstReplyAt: Date,
  closedAt: Date,
}, opts);
export const SupportTicket = mk("SupportTicket", ticketSchema);

/** Things that happened across the platform, for the console's activity feed. */
const eventSchema = new Schema({
  companyId: { type: ObjectId, ref: "Company", index: true },
  kind: { type: String, enum: ["trial", "payment", "payment_failed", "plan", "people", "company", "invoice", "licence", "support", "settings"], default: "company" },
  text: { type: String, required: true },
  by: { type: String, default: "" },
}, opts);
export const PlatformEvent = mk("PlatformEvent", eventSchema);

/** Each sign-in to the HR app, so the console can show real usage. */
const signInSchema = new Schema({
  companyId: { type: ObjectId, ref: "Company", index: true },
  userId: { type: ObjectId, ref: "User" },
  employeeId: { type: ObjectId, ref: "Employee" },
  device: { type: String, enum: ["phone", "tablet", "desktop"], default: "desktop" },
  at: { type: Date, default: () => new Date(), index: true },
});
export const SignInEvent = mk("SignInEvent", signInSchema);

/** Glomac's own business details and platform rules. There is one of these. */
const settingsSchema = new Schema({
  key: { type: String, default: "platform", unique: true },
  business: {
    company: { type: String, default: "Glomac" },
    product: { type: String, default: "Workforce Suite" },
    salesEmail: { type: String, default: "sales@glomac.example" },
    phone: { type: String, default: "+234 800 000 0000" },
    rcNumber: { type: String, default: "" },
    tin: { type: String, default: "" },
    bankAccount: { type: String, default: "" },
    address: { type: String, default: "Lagos" },
  },
  billing: {
    vatPercent: { type: Number, default: 7.5 },
    terms: { type: String, default: "Due on issue" },
    readOnlyAfterDays: { type: Number, default: 30 },
    suspendAfterDays: { type: Number, default: 60 },
    reminderDays: { type: [Number], default: [3, 7, 14] },
    autoReminders: { type: Boolean, default: true },
    gateway: { type: String, default: "Paystack · not connected" },
    cardFee: { type: String, default: "1.5% + ₦100, max ₦2,000" },
  },
  pricing: {
    halfSeatTypes: { type: [String], default: ["intern", "nysc", "apprentice", "casual"] },
    trialDays: { type: Number, default: 14 },
    trialPlan: { type: String, default: "medium" },
    yearlyMonths: { type: Number, default: 10 },
    warnAtPercent: { type: Number, default: 90 },
    graceDays: { type: Number, default: 15 },
    nonProfitDiscount: { type: Number, default: 20 },
  },
  addOns: {
    type: [{ key: String, name: String, price: Number, unit: String }],
    default: [
      { key: "learning", name: "Learning library", price: 15000, unit: "month" },
      { key: "alerts", name: "WhatsApp and SMS alerts", price: 8000, unit: "month" },
      { key: "storage", name: "Extra storage, per 50 GB", price: 5000, unit: "month" },
      { key: "checks", name: "Background checks", price: 3500, unit: "each" },
    ],
  },
  legal: {
    type: [{ key: String, name: String, version: String, url: String }],
    default: [
      { key: "terms", name: "Terms of service", version: "2026-11", url: "/terms" },
      { key: "privacy", name: "Privacy notice", version: "2026-11", url: "/privacy" },
      { key: "dpa", name: "Data processing agreement", version: "2026-11", url: "/dpa" },
    ],
  },
  statusPage: { type: String, default: "https://status.workforcesuite.app" },
}, opts);
export const PlatformSettings = mk("PlatformSettings", settingsSchema);
export type PlatformSettingsDoc = WithId<InferSchemaType<typeof settingsSchema>>;

const leadSchema = new Schema({
  name: String, email: String, phone: String, company: String, size: String, message: String,
  kind: { type: String, default: "demo" },
  preferredDate: String,
}, opts);
export const Lead = mk("Lead", leadSchema);

const auditSchema = new Schema({
  companyId: { type: ObjectId, index: true },
  actor: String,
  action: String,
  target: String,
}, opts);
export const AuditLog = mk("AuditLog", auditSchema);
