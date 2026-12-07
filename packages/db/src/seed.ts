/**
 * Sample data for development: fictional client "Acme Nigeria Ltd", Glomac's own workspace and
 * a few other client companies for the owner console.
 *
 * Run from the repo root:  npm run seed
 * WARNING: this deletes all existing data in the database named in MONGODB_URI.
 */
import mongoose, { Types } from "mongoose";
import { hashPassword, randomToken } from "./auth.ts";
import { connect, disconnect } from "./connect.ts";
import * as M from "./models.ts";
import { advancePayrollRun, preparePayrollRun } from "./services.ts";

const D = (s: string) => new Date(s + "T09:00:00Z");
const PASSWORD = "Password123!";

async function main() {
  const uri = process.env.MONGODB_URI ?? "";
  if (/prod/i.test(uri) && process.env.SEED_FORCE !== "1") {
    throw new Error("Refusing to seed a database whose name contains 'prod'. Set SEED_FORCE=1 if you are sure.");
  }
  await connect();
  console.log("Connected. Clearing old data…");
  // Empty each collection rather than deleting the whole database: a normal Atlas
  // "read and write" database user is allowed to do this, but not to drop a database.
  const db = mongoose.connection.db!;
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
    if (!name.startsWith("system.")) await db.dropCollection(name);
  }
  // Recreate the indexes (unique emails, certificate numbers, …) on the empty collections.
  for (const m of Object.values(M)) {
    if (typeof m === "function" && "syncIndexes" in m) {
      await (m as unknown as mongoose.Model<unknown>).syncIndexes();
    }
  }
  const pw = await hashPassword(PASSWORD);
  const pin = await hashPassword("1234");

  /* ── Plans ── */
  await M.Plan.insertMany([
    { key: "free", name: "Free", minPeople: 1, maxPeople: 10, priceMonthly: 0, priceYearly: 0, features: ["People records", "Leave", "Announcements"] },
    { key: "small", name: "Small", minPeople: 11, maxPeople: 50, priceMonthly: 50000, priceYearly: 500000, features: ["Everything in Free", "Payroll", "Hiring", "Attendance"] },
    { key: "medium", name: "Medium", minPeople: 51, maxPeople: 150, priceMonthly: 120000, priceYearly: 1200000, features: ["Everything in Small", "Interns and trainees", "Performance", "Training"] },
    { key: "large", name: "Large", minPeople: 151, maxPeople: 500, priceMonthly: 280000, priceYearly: 2800000, features: ["Everything in Medium", "Analytics", "Priority support"] },
    { key: "enterprise", name: "Enterprise", minPeople: 501, maxPeople: 100000, priceMonthly: 0, priceYearly: 0, features: ["Custom price", "Dedicated support", "Custom integrations"] },
  ]);

  /* ── Glomac console admin ── */
  await M.User.create({ email: "admin@theglomacgroup.com", name: "Glomac Platform Team", role: "glomac_admin", passwordHash: pw });

  /* ── Acme Nigeria Ltd ── */
  const acme = await M.Company.create({
    name: "Acme Nigeria Ltd", slug: "acme", initials: "AN", industry: "FMCG distribution", size: "51–150",
    address: "14 Adeola Odeku Street, Victoria Island, Lagos", state: "Lagos", rcNumber: "RC 1234567", tin: "12345678-0001",
    email: "hr@acme.ng", phone: "+234 800 000 1111", planKey: "medium",
    careersHeadline: "Join a team that keeps Lagos stocked.", careersIntro: "Explore open roles, internships and our graduate programme.",
    about: "Acme Nigeria Ltd distributes food and beverages to more than 2,000 retailers across Lagos and Ogun State from our Ikeja warehouse. We are a team of about 70 people, and we train SIWES students and NYSC members every year.", status: "active", setupStep: 6, setupDone: true,
    departments: ["Management", "Technology", "Finance", "Operations", "Sales", "Marketing", "Human Resources", "Legal", "Customer service"],
    locations: ["Lagos HQ", "Ikeja warehouse", "Abuja office"], integrations: ["google", "zoom", "teams", "paystack"],
  });
  const cid = acme._id;

  type P = [string, string, string, string, M.StaffType, string, string, number, ("on_leave" | "probation")?];
  const people: P[] = [
    ["Adaeze Nwosu", "ACM-0001", "Chief Executive Officer", "Management", "full_time", "", "2019-01-07", 2400000],
    ["Funmilayo Bello", "ACM-0003", "HR Administrator", "Human Resources", "full_time", "Adaeze Nwosu", "2020-03-02", 850000],
    ["Chinedu Okafor", "ACM-0004", "Head of Operations", "Operations", "full_time", "Adaeze Nwosu", "2020-06-15", 1500000],
    ["Halima Yusuf", "ACM-0005", "Finance Lead", "Finance", "full_time", "Adaeze Nwosu", "2020-09-01", 1400000],
    ["Femi Oladipo", "ACM-0006", "Marketing Lead", "Marketing", "full_time", "Adaeze Nwosu", "2021-01-11", 1100000],
    ["Ngozi Eze", "ACM-0008", "Senior Accountant", "Finance", "full_time", "Halima Yusuf", "2021-02-02", 720000],
    ["Tunde Adeyemi", "ACM-0012", "Software Engineer", "Technology", "full_time", "Chinedu Okafor", "2022-03-14", 650000],
    ["Ibrahim Musa", "ACM-0019", "Logistics Officer", "Operations", "full_time", "Chinedu Okafor", "2023-09-05", 410000, "on_leave"],
    ["Yetunde Lawal", "ACM-0022", "Payroll Officer", "Human Resources", "part_time", "Funmilayo Bello", "2024-10-11", 300000, "probation"],
    ["Zainab Abubakar", "ACM-0031", "Sales Executive", "Sales", "contract", "Femi Oladipo", "2026-04-01", 380000],
    ["Halima Bako", "ACM-0034", "Customer Service Lead", "Customer service", "full_time", "Chinedu Okafor", "2023-05-02", 520000],
    ["Emeka Obi", "ACM-N-003", "IT Support (NYSC)", "Technology", "nysc", "Chinedu Okafor", "2026-06-10", 75000],
    ["Musa Danjuma", "ACM-A-002", "Maintenance Apprentice", "Operations", "apprentice", "Ibrahim Musa", "2026-01-20", 90000],
    ["Segun Ogunleye", "ACM-C-014", "Warehouse Assistant", "Operations", "casual", "Ibrahim Musa", "2026-11-03", 120000],
    ["Bisi Adebayo", "ACM-X-001", "Legal Adviser", "Legal", "consultant", "Adaeze Nwosu", "2025-07-01", 600000],
  ];
  const E = new Map<string, Types.ObjectId>();
  const id = (n: string): Types.ObjectId => { const v = E.get(n); if (!v) throw new Error(`Unknown person ${n}`); return v; };
  for (const [name, no, title, dept, type, , start, gross, status] of people) {
    const first = name.split(" ")[0]!.toLowerCase();
    const e = await M.Employee.create({
      companyId: cid, staffNo: no, name, email: `${first}@acme.ng`, phone: `+234 80${Math.floor(10000000 + Math.random() * 89999999)}`,
      staffType: type, jobTitle: title, department: dept, startDate: D(start), status: status ?? "active", monthlyGross: gross,
      bankName: ["GTBank", "Access Bank", "Zenith Bank", "First Bank", "UBA"][no.length % 5], accountLast4: String(1000 + Math.floor(Math.random() * 8999)),
      pfa: type === "full_time" ? "ARM Pension" : "", kioskPin: pin, location: dept === "Operations" ? "Ikeja warehouse" : "Lagos HQ",
      leaveTaken: { annual: Math.floor(Math.random() * 8), sick: Math.floor(Math.random() * 3) },
      documents: [{ name: "Employment contract.pdf", kind: "Contract", size: "212 KB", uploadedAt: D(start) }, { name: "ID card.jpg", kind: "ID", size: "410 KB", uploadedAt: D(start) }],
    });
    E.set(name, e._id);
  }
  for (const [name, , , , , manager] of people) if (manager) await M.Employee.updateOne({ _id: id(name) }, { managerId: id(manager) });

  /* Intern cohorts */
  const summer = await M.Cohort.create({ companyId: cid, name: "Summer SIWES 2026", kind: "siwes", start: D("2026-06-01"), end: D("2026-11-27"), weeks: 24, status: "finishing" });
  const cohortB = await M.Cohort.create({ companyId: cid, name: "Industrial training (SIWES) — Cohort B", kind: "siwes", start: D("2026-09-07"), end: D("2027-02-19"), weeks: 24, status: "active" });
  const nysc = await M.Cohort.create({ companyId: cid, name: "NYSC Batch B 2026", kind: "nysc", start: D("2026-06-10"), end: D("2027-05-31"), weeks: 52, status: "active" });
  const cohortC = await M.Cohort.create({ companyId: cid, name: "SIWES Cohort C", kind: "siwes", start: D("2027-03-01"), end: D("2027-08-31"), weeks: 26, status: "planned" });
  await M.Employee.updateOne({ _id: id("Emeka Obi") }, { cohortId: nysc._id });

  const internsB: Array<[string, string, string, string, string, Array<[string, string, number, number]>]> = [
    ["Kemi Afolabi", "ACM-I-007", "Marketing", "University of Lagos", "Femi Oladipo", [["Marketing", "Femi Oladipo", 1, 12], ["Sales", "Chinedu Okafor", 13, 20], ["Customer service", "Halima Bako", 21, 24]]],
    ["Chidi Nwankwo", "ACM-I-008", "Finance", "Covenant University", "Ngozi Eze", [["Finance", "Ngozi Eze", 1, 12], ["Operations", "Chinedu Okafor", 13, 24]]],
    ["Aisha Mohammed", "ACM-I-009", "Operations", "Ahmadu Bello University", "Ibrahim Musa", [["Operations", "Ibrahim Musa", 1, 24]]],
    ["Tobi Martins", "ACM-I-010", "Technology", "Yaba College of Technology", "Tunde Adeyemi", [["Technology", "Tunde Adeyemi", 1, 16], ["Operations", "Chinedu Okafor", 17, 24]]],
    ["Precious Udoh", "ACM-I-011", "Human Resources", "University of Benin", "Funmilayo Bello", [["Human Resources", "Funmilayo Bello", 1, 12], ["Finance", "Ngozi Eze", 13, 24]]],
  ];
  for (const [name, no, dept, school, mentor, rot] of internsB) {
    const first = name.split(" ")[0]!.toLowerCase();
    const e = await M.Employee.create({
      companyId: cid, staffNo: no, name, email: `${first}@acme.ng`, staffType: "intern", jobTitle: `${dept} Intern`, department: dept,
      startDate: D("2026-09-07"), endDate: D("2027-02-19"), monthlyGross: 80000, stipend: 80000, cohortId: cohortB._id, school, course: "",
      managerId: id(mentor), mentorId: id(mentor), kioskPin: pin,
      supervisor: { name: name === "Kemi Afolabi" ? "Dr. O. Adewale" : "School supervisor", email: `supervisor@${school.split(" ").pop()!.toLowerCase()}.edu.ng`, token: randomToken() },
      rotations: rot.map(([department, m, startWeek, endWeek]) => ({ department, mentorId: id(m), startWeek, endWeek })),
    });
    E.set(name, e._id);
    for (let w = 1; w <= 10; w++) {
      const ws = new Date(D("2026-09-07").getTime() + (w - 1) * 7 * 864e5);
      const signedMentor = w <= 9 && !(name === "Aisha Mohammed" && w >= 8) && !(name === "Chidi Nwankwo" && w === 9);
      await M.Logbook.create({
        companyId: cid, employeeId: e._id, week: w, weekStart: ws,
        days: [0, 1, 2, 3, 4].map((i) => ({ date: new Date(ws.getTime() + i * 864e5), text: ["Team stand-up and weekly plan.", "Worked on assigned tasks with my mentor.", "Field visit and notes.", "Prepared a short report.", "Presented the week's work."][i], hours: 8 })),
        submittedAt: w <= 9 ? new Date(ws.getTime() + 5 * 864e5) : undefined,
        mentorSignedAt: signedMentor ? new Date(ws.getTime() + 7 * 864e5) : undefined, mentorName: signedMentor ? mentor : undefined,
        mentorComment: signedMentor ? "Good week." : undefined,
        schoolSignedAt: w <= 8 ? new Date(ws.getTime() + 9 * 864e5) : undefined,
      });
    }
  }

  const finishers: Array<[string, string, string, string, string, string]> = [
    ["Ifeoma Nwachukwu", "ACM-I-001", "Finance", "University of Nigeria, Nsukka", "Accounting", "Ngozi Eze"],
    ["Obinna Eze", "ACM-I-002", "Technology", "University of Nigeria, Nsukka", "Computer Science", "Tunde Adeyemi"],
    ["Grace Adebayo", "ACM-I-003", "Marketing", "Obafemi Awolowo University", "Marketing", "Femi Oladipo"],
    ["Musa Ibrahim", "ACM-I-004", "Operations", "Ahmadu Bello University", "Business Admin", "Ibrahim Musa"],
  ];
  const FORMS = [
    { name: "Employer’s final assessment (ITF Form 8)", detail: "Filled from the mentor’s final evaluation" },
    { name: "Student logbook, 24 weeks", detail: "Exported from the app" },
    { name: "Student commencement attendance form (SCAF)", detail: "Uploaded at the start" },
    { name: "Placement acceptance letter", detail: "Sent at the start" },
  ];
  const EXIT = ["Final evaluation by mentor", "Self-assessment", "School and ITF forms", "Return ID card and access tag", "Return laptop", "Final stipend paid", "Exit survey", "Close app and email access"];
  for (const [name, no, dept, school, course, mentor] of finishers) {
    const first = name.split(" ")[0]!.toLowerCase();
    const done = name === "Grace Adebayo";
    const ife = name === "Ifeoma Nwachukwu";
    const e = await M.Employee.create({
      companyId: cid, staffNo: no, name, email: `${first}@acme.ng`, staffType: "intern", jobTitle: `${dept} Intern`, department: dept,
      startDate: D("2026-06-01"), endDate: D("2026-11-27"), monthlyGross: 80000, stipend: 80000, cohortId: summer._id, school, course,
      managerId: id(mentor), mentorId: id(mentor),
      supervisor: { name: school.includes("Nsukka") ? "Dr. C. Eze" : "School supervisor", email: "siwes@school.edu.ng", token: randomToken() },
      evaluation: name === "Musa Ibrahim" ? undefined : {
        ratings: { "Quality of work": 5, "Punctuality and attendance": 5, "Learning and initiative": 4, Teamwork: 4, Communication: 5, "Professional conduct": 5 },
        overall: 4.7, strengths: "Very accurate and reliable.", improve: "Speak up more in team meetings.", recommendation: "Hire after graduation", by: mentor, at: D("2026-11-24"),
      },
      selfAssessment: { workedOn: "Month-end reconciliation and the vendor payment tracker.", skills: "Excel, reconciliation, presenting.", improve: "A short induction on our accounting software in week 1.", ratings: { Mentor: 5, Learning: 5, Treatment: 4, Recommend: 5 }, at: D("2026-11-25") },
      forms: FORMS.map((f, i) => ({ ...f, companySignedAt: D("2026-11-26"), companySignedBy: "Funmilayo Bello", schoolSignedAt: done || i > 0 ? D("2026-11-27") : undefined })),
      exitChecklist: EXIT.map((label, i) => ({ label, detail: "", done: done || (ife ? [0, 1, 3, 5, 6].includes(i) : i < 2) })),
      completedAt: done ? D("2026-11-27") : undefined,
    });
    E.set(name, e._id);
    if (done) {
      const cert = await M.Certificate.create({ companyId: cid, number: "AN-CRT-2026-0591", employeeId: e._id, recipientName: name, title: "Students Industrial Work Experience Scheme (SIWES)", detail: `${dept}, 1 June – 27 November 2026`, kind: "internship", issuedAt: D("2026-11-27") });
      await M.Employee.updateOne({ _id: e._id }, { certificateId: cert._id });
    }
  }

  /* Users (logins). Password for all: Password123! */
  const logins: Array<[string, M.Role]> = [
    ["Adaeze Nwosu", "owner"], ["Funmilayo Bello", "hr"], ["Femi Oladipo", "manager"], ["Chinedu Okafor", "manager"], ["Halima Yusuf", "manager"],
    ["Ngozi Eze", "manager"], ["Tunde Adeyemi", "employee"], ["Zainab Abubakar", "employee"], ["Kemi Afolabi", "intern"], ["Ifeoma Nwachukwu", "intern"],
  ];
  for (const [name, role] of logins) {
    const emp = await M.Employee.findById(id(name)).lean();
    await M.User.create({ email: emp!.email, name, role, companyId: cid, employeeId: id(name), passwordHash: pw });
  }
  await M.User.create({ email: "auditor@acme.ng", name: "KPMG Audit Team", role: "auditor", companyId: cid, passwordHash: pw });

  /* Leave */
  await M.LeaveRequest.insertMany([
    { companyId: cid, employeeId: id("Tunde Adeyemi"), type: "annual", start: D("2026-12-21"), end: D("2026-12-31"), days: 7, reason: "Christmas with family in Enugu", status: "pending" },
    { companyId: cid, employeeId: id("Ngozi Eze"), type: "sick", start: D("2026-12-08"), end: D("2026-12-09"), days: 2, reason: "Doctor’s appointment", status: "pending" },
    { companyId: cid, employeeId: id("Zainab Abubakar"), type: "casual", start: D("2026-12-11"), end: D("2026-12-11"), days: 1, reason: "Wedding", status: "pending" },
    { companyId: cid, employeeId: id("Ibrahim Musa"), type: "annual", start: D("2026-11-30"), end: D("2026-12-11"), days: 10, reason: "Annual leave", status: "approved", decidedBy: "Chinedu Okafor", decidedAt: D("2026-11-20") },
    { companyId: cid, employeeId: id("Kemi Afolabi"), type: "casual", start: D("2026-11-13"), end: D("2026-11-13"), days: 1, reason: "School exam", status: "approved", decidedBy: "Femi Oladipo", decidedAt: D("2026-11-10") },
    { companyId: cid, employeeId: id("Halima Bako"), type: "annual", start: D("2026-12-14"), end: D("2026-12-18"), days: 5, reason: "Rest", status: "approved", decidedBy: "Chinedu Okafor", decidedAt: D("2026-11-28") },
  ]);

  /* Attendance: last 10 working days, plus today */
  const allStaff = await M.Employee.find({ companyId: cid, status: { $ne: "exited" }, endDate: { $not: { $lt: new Date() } } }).lean();
  const today = new Date();
  for (let back = 0; back < 14; back++) {
    const d = new Date(today.getTime() - back * 864e5);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    const date = d.toISOString().slice(0, 10);
    for (const s of allStaff) {
      if (s.status === "on_leave" || Math.random() < 0.06) continue;
      const late = Math.random() < 0.12;
      const inAt = new Date(`${date}T0${late ? 8 : 7}:${String(10 + Math.floor(Math.random() * 45)).padStart(2, "0")}:00Z`);
      await M.Attendance.create({ companyId: cid, employeeId: s._id, date, clockIn: inAt, clockOut: back === 0 ? undefined : new Date(inAt.getTime() + 9 * 36e5), method: s.staffType === "casual" ? "kiosk" : (["kiosk", "app", "location"] as const)[Math.floor(Math.random() * 3)], late });
    }
  }

  /* Timesheets */
  const projectNames = [["Lekki distribution hub", "Acme Logistics", "active", 64], ["Website relaunch", "Internal", "active", 38], ["Sales CRM roll-out", "Internal", "planning", 12], ["Year-end stock count", "Internal", "active", 80]] as const;
  const projects: Types.ObjectId[] = [];
  for (const [name, client, status, progress] of projectNames) {
    const p = await M.Project.create({
      companyId: cid, name, client, status, progress, start: D("2026-09-01"), end: D("2027-03-31"), budgetHours: 1200,
      members: [
        { employeeId: id("Chinedu Okafor"), role: "Project lead", percent: 40 },
        { employeeId: id("Tunde Adeyemi"), role: "Developer", percent: name === "Website relaunch" ? 80 : 20 },
        { employeeId: id("Bisi Adebayo"), role: "Legal adviser", percent: 10 },
        { employeeId: id("Tobi Martins"), role: "Intern", percent: 50 },
      ],
    });
    projects.push(p._id);
  }
  for (const n of ["Tunde Adeyemi", "Bisi Adebayo", "Zainab Abubakar", "Segun Ogunleye"]) {
    await M.Timesheet.create({
      companyId: cid, employeeId: id(n), weekStart: "2026-11-30",
      entries: ["Mon", "Tue", "Wed", "Thu", "Fri"].map((day) => ({ day, hours: 8, projectId: projects[1], note: "" })), totalHours: 40,
      status: n === "Segun Ogunleye" ? "approved" : "submitted",
    });
  }

  /* Salary structures */
  await M.SalaryStructure.insertMany([
    { companyId: cid, name: "Standard staff", staffTypes: ["full_time", "contract", "part_time"] },
    { companyId: cid, name: "Interns, NYSC and apprentices", staffTypes: ["intern", "nysc", "apprentice"], pension: false, nhf: false },
    { companyId: cid, name: "Casual workers", staffTypes: ["casual"], pension: false, nhf: false },
    { companyId: cid, name: "Consultants (5% WHT)", staffTypes: ["consultant"], pension: false, nhf: false, wht: true },
  ]);

  /* Payroll: Sep, Oct paid; Nov paid; Dec in HR check */
  for (const period of ["2026-09", "2026-10", "2026-11"]) {
    const run = await preparePayrollRun(cid, period, "Funmilayo Bello");
    for (const who of ["Funmilayo Bello", "Halima Yusuf", "Adaeze Nwosu", "Funmilayo Bello"]) await advancePayrollRun(cid, String(run._id), who);
  }
  const dec = await preparePayrollRun(cid, "2026-12", "Funmilayo Bello");
  await advancePayrollRun(cid, String(dec._id), "Funmilayo Bello");

  /* Hiring */
  const jobs = await M.Job.insertMany([
    { companyId: cid, title: "Sales Executive — Lagos", department: "Sales", location: "Victoria Island, Lagos", staffType: "full_time", status: "open", places: 2, salaryRange: "₦350,000 – ₦450,000 a month", closesAt: D("2026-12-20"), description: "Grow sales with distributors and retailers across Lagos.", requirements: ["3+ years in FMCG sales", "Own a smartphone", "Based in Lagos"] },
    { companyId: cid, title: "Warehouse Supervisor", department: "Operations", location: "Ikeja warehouse", staffType: "full_time", status: "open", places: 1, salaryRange: "₦300,000 – ₦380,000 a month", closesAt: D("2026-12-15"), description: "Run day-to-day warehouse work and keep stock accurate.", requirements: ["Warehouse experience", "Team leadership"] },
    { companyId: cid, title: "Accounts Officer", department: "Finance", location: "Victoria Island, Lagos", staffType: "contract", status: "open", places: 1, salaryRange: "₦280,000 a month", closesAt: D("2027-01-10"), description: "Handle payables, receivables and reconciliations.", requirements: ["ICAN or ACCA student", "Excel"] },
    { companyId: cid, title: "Graduate Trainee 2027", department: "Management", location: "Lagos", staffType: "full_time", status: "open", places: 4, salaryRange: "₦200,000 a month", closesAt: D("2027-01-31"), description: "A 12-month rotation programme for recent graduates.", requirements: ["Second class upper", "Graduated 2025 or 2026", "NYSC completed"] },
    { companyId: cid, title: "SIWES Cohort C — 6 months", department: "Marketing, Finance, Technology, Operations, HR", location: "Victoria Island, Lagos", staffType: "intern", isInternship: true, status: "open", places: 6, salaryRange: "₦80,000 a month stipend", closesAt: D("2027-01-15"), startDate: D("2027-03-01"), durationMonths: 6, description: "Six months of real work in one of our teams, with a mentor, a weekly logbook your school can sign online, and a certificate at the end.", requirements: ["Current student on SIWES", "School placement letter (IT letter)"] },
    { companyId: cid, title: "NYSC Batch A 2027", department: "All departments", location: "Lagos", staffType: "nysc", isInternship: true, status: "open", places: 4, salaryRange: "₦75,000 a month allowance", closesAt: D("2027-01-31"), durationMonths: 12, description: "Serve your NYSC year with us.", requirements: ["NYSC posting letter"] },
  ]);
  const [salesJob, , , , siwesJob] = jobs;
  const cands: Array<[string, string, string]> = [
    ["Tolu Akande", "interview", "5 years in FMCG sales · Yaba"], ["Chiamaka Obi", "applied", "3 years at Nestlé"], ["Sani Bello", "screening", "Retail sales, Kano"],
    ["Ruth Adekunle", "offer", "Top seller at Guinness"], ["Kunle Ojo", "applied", "Fresh graduate"], ["Blessing Eze", "rejected", "Not enough experience"], ["Peter Udo", "hired", "Joins 5 Jan"],
  ];
  for (const [name, stage, exp] of cands) {
    const a = await M.Application.create({ companyId: cid, jobId: salesJob!._id, name, email: `${name.split(" ")[0]!.toLowerCase()}@example.com`, phone: "+234 803 000 0000", stage, experience: exp, cvName: "CV.pdf", location: "Lagos", notes: stage === "interview" ? [{ by: "Femi Oladipo", text: "Strong on distributor relationships.", rating: 4, at: D("2026-11-20") }] : [] });
    if (stage === "interview") {
      await M.Interview.create({ companyId: cid, applicationId: a._id, at: D("2026-12-10"), kind: "Panel interview", place: "Google Meet", panel: [id("Femi Oladipo"), id("Chinedu Okafor"), id("Funmilayo Bello")], scorecards: [{ by: "Chinedu Okafor", byId: id("Chinedu Okafor"), ratings: { "Sales track record": 5, "Product knowledge": 4, Communication: 4, "Culture fit": 4 }, average: 4.3, recommendation: "Hire", notes: "Good fit.", at: D("2026-11-26") }] });
    }
    if (stage === "offer") await M.Offer.create({ companyId: cid, applicationId: a._id, salary: 420000, startDate: D("2027-01-05"), status: "sent", sentAt: D("2026-11-28") });
  }
  const interns: Array<[string, string, string, string, string, boolean, string, string]> = [
    ["Zainab Lawal", "University of Ilorin", "Mass Communication", "300 level", "21/66MC045", true, "shortlisted", "Marketing"],
    ["Emeka Nnadi", "University of Nigeria, Nsukka", "Accounting", "400 level", "2021/245117", true, "applied", "Finance"],
    ["Halimat Ogunleye", "Lagos State University", "Computer Science", "300 level", "210591034", false, "applied", "Technology"],
    ["David Okon", "Yaba College of Technology", "Office Technology", "ND2", "F/ND/22/3410021", true, "chat", "Human Resources"],
    ["Fatima Abdullahi", "Bayero University Kano", "Business Admin", "400 level", "SMS/21/BUS/00412", true, "accepted", "Operations"],
    ["Samuel Ade", "Covenant University", "Economics", "400 level", "21CJ028811", true, "screening", "Finance"],
    ["Ruth Bassey", "University of Calabar", "Marketing", "300 level", "21/120145012", true, "rejected", "Marketing"],
  ];
  for (const [name, school, course, level, matric, letter, stage, dept] of interns) {
    await M.Application.create({
      companyId: cid, jobId: siwesJob!._id, isInternship: true, name, email: `${name.split(" ")[0]!.toLowerCase()}@student.example`, phone: "+234 812 000 3390",
      stage, school, course, level, matricNo: matric, internshipType: "SIWES", durationMonths: 6, startDate: D("2027-03-01"), endDate: D("2027-08-31"),
      departmentWanted: dept, letterUploaded: letter, cvName: "CV.pdf", location: "Lagos",
      coverNote: name === "Zainab Lawal" ? "I run my department’s Instagram page and grew it to 4,000 followers." : "",
      supervisor: { name: name === "Zainab Lawal" ? "Dr. M. Abdulkadir" : "SIWES coordinator", email: "siwes@school.edu.ng", phone: "+234 803 000 4411" },
      acceptance: stage === "accepted" ? { department: dept, mentorId: id("Chinedu Okafor"), start: D("2027-03-01"), end: D("2027-08-31"), stipend: 80000, letterRef: "AN-SIW-2027-013", sentAt: D("2026-11-25"), acceptedAt: D("2026-11-27"), token: randomToken() } : undefined,
      supervisorToken: randomToken(),
      notes: name === "Zainab Lawal" ? [{ by: "Femi Oladipo", text: "Great portfolio.", rating: 4.5, at: D("2026-11-22") }, { by: "Funmilayo Bello", text: "Letter checked with the school.", rating: 4, at: D("2026-11-23") }] : [],
    });
  }
  void cohortC;

  /* Performance */
  const cycle = await M.ReviewCycle.create({ companyId: cid, name: "H2 2026 review", start: D("2026-11-15"), end: D("2026-12-20"), status: "open" });
  await M.ReviewCycle.create({ companyId: cid, name: "H1 2026 review", start: D("2026-05-15"), end: D("2026-06-20"), status: "closed" });
  for (const n of ["Tunde Adeyemi", "Ngozi Eze", "Zainab Abubakar", "Ibrahim Musa", "Halima Bako"]) {
    const sub = n === "Ngozi Eze";
    await M.Review.create({ companyId: cid, cycleId: cycle._id, employeeId: id(n), reviewer: n, kind: "self", status: n === "Ibrahim Musa" ? "not_started" : "submitted", submittedAt: D("2026-11-28"), ratings: { "Quality of work": 4, Teamwork: 4, Communication: 4 }, overall: 4 });
    await M.Review.create({ companyId: cid, cycleId: cycle._id, employeeId: id(n), reviewer: "Manager", kind: "manager", status: sub ? "submitted" : "not_started", ratings: sub ? { "Quality of work": 5, Teamwork: 4, Communication: 4 } : {}, overall: sub ? 4.3 : undefined });
  }
  await M.Goal.insertMany([
    { companyId: cid, employeeId: id("Tunde Adeyemi"), title: "Launch the new ordering portal", due: D("2026-12-31"), progress: 70, status: "on_track" },
    { companyId: cid, employeeId: id("Tunde Adeyemi"), title: "Cut page load time by half", due: D("2027-01-31"), progress: 35, status: "at_risk" },
    { companyId: cid, employeeId: id("Zainab Abubakar"), title: "Sign 12 new distributors", due: D("2026-12-31"), progress: 75, status: "on_track" },
    { companyId: cid, employeeId: id("Ngozi Eze"), title: "Close books by day 5 each month", due: D("2026-12-31"), progress: 100, status: "done" },
  ]);

  /* Training */
  const course = await M.Course.create({ companyId: cid, title: "Fire safety and evacuation", category: "Health and safety", hours: 3, mandatory: true, date: D("2026-10-14"), trainer: "Lagos State Fire Service", enrolled: [...E.entries()].slice(0, 12).map(([, id], i) => ({ employeeId: id, status: i < 9 ? "completed" : "enrolled", completedAt: i < 9 ? D("2026-10-14") : undefined })) });
  await M.Course.insertMany([
    { companyId: cid, title: "Customer service excellence", category: "Skills", hours: 6, date: D("2026-12-12"), trainer: "Halima Bako", enrolled: [{ employeeId: id("Zainab Abubakar"), status: "enrolled" }, { employeeId: id("Kemi Afolabi"), status: "enrolled" }] },
    { companyId: cid, title: "Data protection (NDPA) basics", category: "Compliance", hours: 2, mandatory: true, date: D("2027-01-15"), trainer: "Bisi Adebayo", enrolled: [] },
    { companyId: cid, title: "Excel for finance", category: "Skills", hours: 8, date: D("2026-11-05"), trainer: "Ngozi Eze", enrolled: [{ employeeId: id("Chidi Nwankwo"), status: "completed", completedAt: D("2026-11-05") }] },
  ]);
  await M.CertTemplate.insertMany([
    { companyId: cid, name: "Training completion", heading: "Certificate of completion", body: "has completed the course {course}.", signatory: "Funmilayo Bello, HR Administrator" },
    { companyId: cid, name: "Internship completion (SIWES)", heading: "Certificate of completion", body: "has completed the Students Industrial Work Experience Scheme (SIWES).", signatory: "Adaeze Nwosu, CEO" },
  ]);
  for (const [i, n] of ["Kemi Afolabi", "Tunde Adeyemi", "Ngozi Eze"].entries()) {
    await M.Certificate.create({ companyId: cid, number: `AN-CRT-2026-${String(580 + i).padStart(4, "0")}`, employeeId: id(n), recipientName: n, title: course.title, detail: "3 hours · 14 October 2026", kind: "training", issuedAt: D("2026-10-14") });
  }

  /* Communication */
  await M.Announcement.insertMany([
    { companyId: cid, title: "End-of-year party: Friday 18 December", body: "Join us at the Lagos HQ rooftop from 4 pm. Families welcome.", author: "Funmilayo Bello", pinned: true },
    { companyId: cid, title: "December payroll will be paid on 21 December", body: "Salaries come early this month because of the holidays.", author: "Halima Yusuf", audience: "Everyone" },
    { companyId: cid, title: "New leave policy from January", body: "Annual leave rises to 20 days for all full-time staff.", author: "Funmilayo Bello", audience: "Full-time staff" },
  ]);
  await M.MeetingRoom.insertMany([
    { companyId: cid, name: "All-hands", department: "Everyone", tool: "meet", link: "https://meet.google.com/abc-defg-hij", nextMeeting: D("2026-12-07"), nextTitle: "Monday all-hands" },
    { companyId: cid, name: "Marketing room", department: "Marketing", tool: "zoom", link: "https://zoom.us/j/1234567890", nextMeeting: D("2026-12-08"), nextTitle: "Campaign review" },
    { companyId: cid, name: "Finance room", department: "Finance", tool: "teams", link: "https://teams.microsoft.com/l/meetup-join/acme-finance", nextMeeting: D("2026-12-09"), nextTitle: "Month-end close" },
    { companyId: cid, name: "Operations room", department: "Operations", tool: "meet", link: "https://meet.google.com/ops-room-acm", nextMeeting: D("2026-12-08"), nextTitle: "Warehouse stand-up" },
    { companyId: cid, name: "Technology room", department: "Technology", tool: "zoom", link: "https://zoom.us/j/9876543210" },
    { companyId: cid, name: "Interns and mentors", department: "Interns", tool: "meet", link: "https://meet.google.com/int-erns-acm", nextMeeting: D("2026-12-11"), nextTitle: "Friday intern check-in" },
  ]);
  const convo = await M.Conversation.create({ companyId: cid, participants: [id("Funmilayo Bello"), id("Tunde Adeyemi")], lastMessageAt: D("2026-12-04") });
  await M.Message.insertMany([
    { companyId: cid, conversationId: convo._id, senderId: id("Tunde Adeyemi"), body: "Hi Funmi, I’ve sent my leave request for Christmas.", createdAt: D("2026-12-04") },
    { companyId: cid, conversationId: convo._id, senderId: id("Funmilayo Bello"), body: "Thanks Tunde, Chinedu will approve it this week.", createdAt: D("2026-12-04") },
  ]);
  const convo2 = await M.Conversation.create({ companyId: cid, participants: [id("Funmilayo Bello"), id("Kemi Afolabi")], lastMessageAt: D("2026-12-03") });
  await M.Message.create({ companyId: cid, conversationId: convo2._id, senderId: id("Kemi Afolabi"), body: "Good morning ma, my school supervisor asked about the logbook link.", createdAt: D("2026-12-03") });

  /* Onboarding */
  await M.ChecklistTemplate.insertMany([
    { companyId: cid, name: "New full-time staff", items: [{ label: "Sign contract", owner: "HR" }, { label: "Set up laptop and email", owner: "IT" }, { label: "Bank and pension details", owner: "Employee" }, { label: "Meet your manager", owner: "Manager" }, { label: "Fire safety training", owner: "HR" }] },
    { companyId: cid, name: "New intern (SIWES)", items: [{ label: "Placement letter received", owner: "HR" }, { label: "ID card and access tag", owner: "HR" }, { label: "Meet your mentor", owner: "Mentor" }, { label: "First logbook entry", owner: "Intern" }] },
  ]);
  await M.Checklist.create({ companyId: cid, employeeId: id("Segun Ogunleye"), name: "New casual worker", items: [{ label: "Sign contract", owner: "HR", done: true }, { label: "Kiosk PIN set", owner: "HR", done: true }, { label: "Safety briefing", owner: "Operations", done: false }] });
  await M.Checklist.create({ companyId: cid, employeeId: id("Zainab Abubakar"), name: "New full-time staff", items: [{ label: "Sign contract", owner: "HR", done: true }, { label: "Set up laptop and email", owner: "IT", done: true }, { label: "Bank and pension details", owner: "Employee", done: false }, { label: "Meet your manager", owner: "Manager", done: true }, { label: "Fire safety training", owner: "HR", done: false }] });
  for (const n of ["Tunde Adeyemi", "Kemi Afolabi", "Ifeoma Nwachukwu", "Funmilayo Bello", "Adaeze Nwosu"]) {
    await M.Task.insertMany([
      { companyId: cid, employeeId: id(n), title: "Complete your H2 self-review", due: D("2026-12-12"), source: "Performance" },
      { companyId: cid, employeeId: id(n), title: "Finish NDPA basics training", due: D("2027-01-15"), source: "Training" },
    ]);
    await M.Notification.insertMany([
      { companyId: cid, employeeId: id(n), text: "Your November payslip is ready.", link: "/me/payslips" },
      { companyId: cid, employeeId: id(n), text: "End-of-year party: Friday 18 December.", link: "/announcements" },
    ]);
  }
  await M.AuditLog.insertMany([
    { companyId: cid, actor: "Funmilayo Bello", action: "Signed in", target: "" },
    { companyId: cid, actor: "Halima Yusuf", action: "Approved payroll (finance)", target: "2026-11" },
  ]);

  /* ── Glomac's own workspace (cooperative switched on) ── */
  const glomac = await M.Company.create({
    name: "The Glomac Group", slug: "glomac", initials: "GL", industry: "Technology", size: "11–50", isGlomac: true, planKey: "medium", status: "active",
    setupDone: true, setupStep: 6, colors: { primary: "#0F3B33", accent: "#1F7A70", highlight: "#F2C14E" }, email: "hr@theglomacgroup.com",
    modules: [...M.MODULES], departments: ["Management", "Technology", "Operations"], locations: ["Lagos"],
  });
  const gStaff: Array<[string, string, string, number, number]> = [["Jude Okeke", "GL-0001", "Managing Director", 1800000, 10], ["Amaka Obi", "GL-0002", "HR Manager", 700000, 8], ["Yusuf Bala", "GL-0003", "Developer", 600000, 0]];
  for (const [name, no, title, gross, pct] of gStaff) {
    const e = await M.Employee.create({ companyId: glomac._id, staffNo: no, name, email: `${name.split(" ")[0]!.toLowerCase()}@theglomacgroup.com`, jobTitle: title, department: "Management", monthlyGross: gross, startDate: D("2024-01-08") });
    if (pct) await M.CoopMember.create({ companyId: glomac._id, employeeId: e._id, percent: pct, joinedAt: D("2026-06-01"), contributions: ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"].map((period) => ({ period, amount: gross * pct / 100 })) });
    if (no === "GL-0002") await M.User.create({ email: "amaka@theglomacgroup.com", name, role: "hr", companyId: glomac._id, employeeId: e._id, passwordHash: pw });
  }

  /* ── Other client companies (for the console) ── */
  const others: Array<[string, string, string, "active" | "trial" | "read_only", number]> = [
    ["Kano Agro Mills", "kano-agro", "large", "active", 310], ["Lekki Dental Clinic", "lekki-dental", "small", "trial", 18],
    ["Ibadan Logistics", "ibadan-logistics", "small", "read_only", 42], ["Port Harcourt Engineering", "ph-engineering", "medium", "active", 96], ["Abuja Schools Trust", "abuja-schools", "small", "active", 35],
  ];
  const companies = [{ c: acme, people: 128 }];
  for (const [name, slug, planKey, status, people] of others) {
    const c = await M.Company.create({ name, slug, initials: name.split(" ").map((w) => w[0]).join("").slice(0, 2), planKey, status, setupDone: true, email: `hr@${slug}.ng`, trialEndsAt: status === "trial" ? new Date(Date.now() + 5 * 864e5) : undefined });
    companies.push({ c, people });
    await M.Employee.create({ companyId: c._id, staffNo: "HR-0001", name: "HR Admin", email: `hr@${slug}.ng`, jobTitle: "HR", monthlyGross: 500000 });
  }
  companies.push({ c: glomac, people: 3 });
  const prices: Record<string, number> = { free: 0, small: 45000, medium: 120000, large: 300000 };
  let inv = 1;
  for (const { c } of companies) {
    for (const period of ["2026-09", "2026-10", "2026-11", "2026-12"]) {
      const amount = prices[c.planKey ?? "free"] ?? 0;
      if (!amount) continue;
      const overdue = c.status === "read_only" && period >= "2026-11";
      await M.Invoice.create({
        companyId: c._id, number: `GLM-INV-${String(inv++).padStart(5, "0")}`, period, planKey: c.planKey, amount, vat: amount * 0.075,
        status: period === "2026-12" ? "due" : overdue ? "overdue" : "paid", issuedAt: D(`${period}-01`), dueAt: D(`${period}-14`), paidAt: period === "2026-12" || overdue ? undefined : D(`${period}-05`), method: "Paystack",
      });
    }
    await M.Licence.create({ companyId: c._id, key: `WFS-${randomToken(6).toUpperCase()}-${randomToken(6).toUpperCase()}`, planKey: c.planKey, seats: { free: 10, small: 50, medium: 150, large: 500 }[c.planKey ?? "free"] ?? 10, expiresAt: D("2027-11-30"), status: c.status === "suspended" ? "revoked" : "active" });
  }
  await M.SupportTicket.insertMany([
    { companyId: acme._id, subject: "How do I add a new leave type?", from: "Funmilayo Bello", status: "open", priority: "normal", messages: [{ from: "Funmilayo Bello", body: "We want a study leave type for staff writing ICAN exams.", at: D("2026-12-03") }] },
    { companyId: companies[3]!.c._id, subject: "Account is read-only", from: "HR Admin", status: "open", priority: "high", messages: [{ from: "HR Admin", body: "We paid by bank transfer yesterday but the account is still read-only.", at: D("2026-12-04") }] },
    { companyId: companies[2]!.c._id, subject: "Importing staff from Excel", from: "HR Admin", status: "waiting", priority: "low", messages: [{ from: "HR Admin", body: "Which columns do you need?", at: D("2026-12-01") }, { from: "Glomac Support", body: "Please download the template from the Import page.", at: D("2026-12-01") }] },
  ]);
  await M.Lead.create({ name: "Chioma Nwosu", email: "chioma@example.com", company: "Enugu Foods", size: "51–150", message: "We’d like a demo for 80 staff.", kind: "demo" });

  console.log("\nDone. Sample logins (password for all: Password123!)");
  console.table([
    { app: "HR app", email: "funmilayo@acme.ng", role: "HR administrator" },
    { app: "HR app", email: "adaeze@acme.ng", role: "Business owner" },
    { app: "HR app", email: "femi@acme.ng", role: "Manager" },
    { app: "HR app", email: "tunde@acme.ng", role: "Staff" },
    { app: "HR app", email: "kemi@acme.ng", role: "Intern" },
    { app: "HR app", email: "auditor@acme.ng", role: "Auditor (read-only)" },
    { app: "HR app", email: "amaka@theglomacgroup.com", role: "Glomac HR (cooperative on)" },
    { app: "Console", email: "admin@theglomacgroup.com", role: "Glomac platform team" },
  ]);
  console.log("Kiosk PIN for every Acme staff member: 1234");
  await disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await disconnect().catch(() => {});
  process.exit(1);
});
