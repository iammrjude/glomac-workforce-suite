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
    { key: "free", name: "Free", minPeople: 1, maxPeople: 10, priceMonthly: 0, priceYearly: 0, storageGB: 1, features: ["Core HR and leave", "Mobile app", "1 admin"] },
    { key: "small", name: "Small", minPeople: 11, maxPeople: 50, priceMonthly: 50000, priceYearly: 500000, storageGB: 10, features: ["Everything in Free", "Payroll and filings", "Recruitment", "5 admins"] },
    { key: "medium", name: "Medium", minPeople: 51, maxPeople: 150, priceMonthly: 120000, priceYearly: 1200000, storageGB: 25, features: ["Everything in Small", "Performance and training", "Interns and logbooks", "Kiosk clock-in"] },
    { key: "large", name: "Large", minPeople: 151, maxPeople: 500, priceMonthly: 280000, priceYearly: 2800000, storageGB: 100, features: ["Everything in Medium", "Custom approval chains", "API access", "Priority support"] },
    { key: "enterprise", name: "Enterprise", minPeople: 501, maxPeople: 100000, priceMonthly: 0, priceYearly: 0, storageGB: 500, features: ["Everything in Large", "Single sign-on", "Dedicated manager", "Custom contract"] },
  ]);

  /* ── Glomac console admin ── */
  await M.User.create({ email: "admin@theglomacgroup.com", name: "Glomac Platform Team", role: "glomac_admin", consoleRole: "owner", passwordHash: pw });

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
      { companyId: cid, employeeId: id(n), text: "Your November payslip is ready.", link: "/me/pay" },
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

  /* ── Client companies for the owner console (the design's sample clients) ── */
  const now = new Date();
  const ago = (days: number, h = 9) => { const d = new Date(now.getTime() - days * 864e5); d.setUTCHours(h - 1, 0, 0, 0); return d; };
  const ahead = (days: number) => new Date(now.getTime() + days * 864e5);
  const monthStart = (back: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1, 8));
  const FIRST = ["Chidi", "Ngozi", "Musa", "Aisha", "Emeka", "Funke", "Ibrahim", "Halima", "Tolu", "Kelechi", "Bisi", "Uche", "Zainab", "Segun", "Amina", "Obinna", "Yemi", "Fatima", "Ifeanyi", "Ruth", "Sani", "Joy", "Dayo", "Blessing", "Tunde", "Chioma", "Bala", "Esther", "Kunle", "Hauwa"];
  const LAST = ["Okafor", "Adebayo", "Bello", "Eze", "Okeke", "Ibrahim", "Adeyemi", "Nwosu", "Danjuma", "Ogunleye", "Umar", "Etim", "Afolabi", "Abubakar", "Nnamdi", "Oyelaran", "Ekpo", "Lawal", "Obi", "Garba"];
  type Client = { name: string; slug: string; plan: string; status: "trial" | "active"; people: number; half: number; owner: string; title: string; state: string; since: string; industry: string; storageMB: number; price?: number; email: string };
  const clients: Client[] = [
    { name: "Delta Energy Services", slug: "delta-energy", plan: "enterprise", status: "active", people: 640, half: 104, owner: "Olumide Ajayi", title: "Group HR Director", state: "Delta", since: "2025-03-01", industry: "Oil and gas", storageMB: 2450, price: 650000, email: "olumide.ajayi@deltaenergy.ng" },
    { name: "Kano Agro Processors", slug: "kano-agro", plan: "large", status: "active", people: 212, half: 46, owner: "Aminu Sule", title: "Managing Director", state: "Kano", since: "2025-06-01", industry: "Agriculture", storageMB: 1130, email: "aminu.sule@kanoagro.ng" },
    { name: "Port Harcourt Marine Services", slug: "phmarine", plan: "medium", status: "active", people: 120, half: 18, owner: "Ebiere Tamuno", title: "HR Manager", state: "Rivers", since: "2026-01-01", industry: "Marine services", storageMB: 610, email: "ebiere.tamuno@phmarine.ng" },
    { name: "Lagos Bright Schools", slug: "lagos-bright", plan: "medium", status: "active", people: 96, half: 24, owner: "Mrs. Bola Ade", title: "Proprietress", state: "Lagos", since: "2025-08-01", industry: "Education", storageMB: 920, email: "bola.ade@lagosbright.ng" },
    { name: "Enugu Logistics", slug: "enugu-logistics", plan: "medium", status: "active", people: 74, half: 16, owner: "Ikenna Eze", title: "Operations Director", state: "Enugu", since: "2026-04-01", industry: "Logistics", storageMB: 410, email: "ikenna.eze@enugulogistics.ng" },
    { name: "Ibadan Foods", slug: "ibadan-foods", plan: "small", status: "trial", people: 41, half: 8, owner: "Wale Adisa", title: "Managing Director", state: "Oyo", since: "", industry: "Food processing", storageMB: 120, email: "wale.adisa@ibadanfoods.ng" },
    { name: "Sunrise Clinics", slug: "sunrise-clinics", plan: "small", status: "active", people: 28, half: 4, owner: "Dr. Hassan Lawal", title: "Medical Director", state: "FCT", since: "2026-09-01", industry: "Healthcare", storageMB: 310, email: "hassan.lawal@sunriseclinics.ng" },
    { name: "Calabar Hotels", slug: "calabar-hotels", plan: "small", status: "active", people: 22, half: 4, owner: "Edidiong Bassey", title: "Owner", state: "Cross River", since: "2026-05-01", industry: "Hospitality", storageMB: 90, email: "edidiong@calabarhotels.ng" },
    { name: "Abuja Tech Hub", slug: "abuja-tech-hub", plan: "free", status: "active", people: 8, half: 0, owner: "Zara Musa", title: "Founder", state: "FCT", since: "2026-10-01", industry: "Technology", storageMB: 40, email: "zara@abujatechhub.ng" },
    { name: "Jos Crafts Co-op", slug: "jos-crafts", plan: "free", status: "active", people: 6, half: 2, owner: "Esther Dung", title: "Coordinator", state: "Plateau", since: "2026-07-01", industry: "Crafts", storageMB: 25, email: "esther@joscrafts.ng" },
  ];
  // Acme is the main HR demo company; in the console it is a Small client since February 2026.
  await M.Company.updateOne({ _id: acme._id }, { $set: { planKey: "small", status: "active", customerSince: D("2026-02-01"), storageMB: 2150, addOns: [] } });
  await M.Company.updateOne({ _id: glomac._id }, { $set: { customerSince: D("2024-01-08") } });
  const byName = new Map<string, Types.ObjectId>([[acme.name, acme._id]]);
  const ownerOf = new Map<string, string>([[acme.name, "Adaeze Nwosu"]]);
  const staffOf = new Map<string, Types.ObjectId[]>();
  staffOf.set(acme.name, (await M.Employee.find({ companyId: acme._id }).select("_id").lean()).map((e) => e._id));
  for (const c of clients) {
    const initials = c.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
    const co = await M.Company.create({
      name: c.name, slug: c.slug, initials, industry: c.industry, state: c.state, planKey: c.plan, status: c.status, setupDone: true, setupStep: 6,
      email: c.email, customerSince: c.since ? D(c.since) : ago(2, 7), trialEndsAt: c.status === "trial" ? ahead(5) : undefined, storageMB: c.storageMB, customPrice: c.price ?? 0,
      address: `${c.state === "FCT" ? "Abuja" : c.state}, Nigeria`, departments: ["Management", "Operations", "Finance", "Sales"], locations: [c.state === "FCT" ? "Abuja" : c.state],
      addOns: c.plan === "enterprise" ? ["learning", "alerts"] : [],
      security: { twoFactor: false, sessionHours: 12, allowGlomacSupport: c.slug === "phmarine" },
    });
    byName.set(c.name, co._id);
    ownerOf.set(c.name, c.owner);
    const prefix = initials;
    const ownerEmp = await M.Employee.create({ companyId: co._id, staffNo: `${prefix}-0001`, name: c.owner, email: c.email, jobTitle: c.title, department: "Management", monthlyGross: 900000, startDate: co.customerSince });
    await M.User.create({ email: c.email, name: c.owner, role: "owner", companyId: co._id, employeeId: ownerEmp._id, passwordHash: pw });
    const rest = Array.from({ length: c.people - 1 }, (_, i) => {
      const type = i < c.half ? (["intern", "nysc", "casual", "apprentice"] as const)[i % 4] : (i % 9 === 0 ? "contract" : "full_time");
      return {
        companyId: co._id, staffNo: `${prefix}-${String(i + 2).padStart(4, "0")}`, name: `${FIRST[(i * 7 + c.people) % FIRST.length]} ${LAST[(i * 3 + c.half) % LAST.length]}`,
        staffType: type, jobTitle: type === "full_time" ? "Officer" : type === "contract" ? "Contract officer" : type === "casual" ? "Casual worker" : "Trainee",
        department: ["Operations", "Finance", "Sales", "Operations"][i % 4], monthlyGross: type === "full_time" ? 250000 + (i % 7) * 40000 : 80000, startDate: co.customerSince,
      };
    });
    const ids: Types.ObjectId[] = [ownerEmp._id];
    for (let i = 0; i < rest.length; i += 500) ids.push(...(await M.Employee.insertMany(rest.slice(i, i + 500))).map((e) => e._id));
    staffOf.set(c.name, ids);
  }

  /* Invoices: monthly, VAT 7.5%, mostly paid. Two are overdue and one card payment failed. */
  const FEE = (amount: number, method: string) => (method === "transfer" ? 50 : method === "card" ? Math.min(2000, Math.round(amount * 0.015 + 100)) : 0);
  const priceOf: Record<string, number> = { small: 50000, medium: 120000, large: 280000 };
  let invNo = 140;
  const plans = new Map((await M.Plan.find().lean()).map((p) => [p.key, p]));
  const allClients = [...clients.map((c) => ({ name: c.name, plan: c.plan, status: c.status, since: c.since, price: c.price ?? 0 })), { name: acme.name, plan: "small", status: "active" as const, since: "2026-02-01", price: 0 }];
  const invoiceDocs: Array<Record<string, unknown>> = [];
  for (const c of allClients) {
    const base = c.price || priceOf[c.plan] || 0;
    if (!base || c.status === "trial") continue;
    const plan = plans.get(c.plan)!;
    const sinceMonths = Math.max(0, (now.getUTCFullYear() - Number(c.since.slice(0, 4))) * 12 + now.getUTCMonth() - (Number(c.since.slice(5, 7)) - 1));
    const held = c.name === "Port Harcourt Marine Services" || c.name === "Calabar Hotels";
    for (let back = Math.min(sinceMonths, 10); back >= (held ? 1 : 0); back--) {
      if (back === 0 && now.getUTCDate() < 2) continue;
      const issued = monthStart(back);
      const method = c.name === "Kano Agro Processors" || c.name === "Enugu Logistics" ? "transfer" : back % 4 === 2 ? "transfer" : "card";
      const vat = Math.round(base * 0.075);
      const overdueDays = c.name === "Port Harcourt Marine Services" && back === 1 ? 22 : c.name === "Calabar Hotels" && back === 1 ? 45 : 0;
      const issuedAt = overdueDays ? ago(overdueDays, 9) : issued;
      const paidAt = overdueDays ? undefined : new Date(Math.min(now.getTime() - 36e5, issued.getTime() + (c.name === "Lagos Bright Schools" && back === 1 ? 22 : back % 3) * 864e5));
      invoiceDocs.push({
        companyId: byName.get(c.name), number: "", period: `${issuedAt.getUTCFullYear()}-${String(issuedAt.getUTCMonth() + 1).padStart(2, "0")}`, planKey: c.plan, amount: base, vat,
        status: overdueDays ? "overdue" : "paid", issuedAt, dueAt: issuedAt, paidAt, method: overdueDays ? "" : method, fee: overdueDays ? 0 : FEE(base + vat, method),
        periodStart: issuedAt, periodEnd: new Date(issuedAt.getTime() + 29 * 864e5),
        lines: [{ description: `${plan.name} plan`, detail: `${plan.minPeople}–${plan.maxPeople > 9999 ? "+" : plan.maxPeople} people`, qty: 1, price: base }, ...(c.plan !== "free" ? [{ description: "Payroll and statutory filings", detail: "", qty: 1, price: 0 }] : [])],
        failedAt: c.name === "Calabar Hotels" && overdueDays ? ago(1, 14) : undefined, failReason: c.name === "Calabar Hotels" && overdueDays ? "Card declined by the bank" : "",
        remindersSent: overdueDays ? [ago(overdueDays - 3), ago(overdueDays - 7), ...(overdueDays > 14 ? [ago(overdueDays - 14)] : [])] : [],
      });
    }
    if (c.name === "Delta Energy Services") {
      const next = monthStart(-1);
      invoiceDocs.push({ companyId: byName.get(c.name), number: "", period: `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`, planKey: "enterprise", amount: base, vat: Math.round(base * 0.075), status: "due", issuedAt: next, dueAt: next, periodStart: next, periodEnd: new Date(next.getTime() + 29 * 864e5), lines: [{ description: "Enterprise plan", detail: "Agreed contract price", qty: 1, price: base }] });
    }
  }
  invoiceDocs.sort((a, b) => +(a.issuedAt as Date) - +(b.issuedAt as Date));
  for (const d of invoiceDocs) d.number = `INV-${(d.issuedAt as Date).getUTCFullYear()}-${String(++invNo).padStart(4, "0")}`;
  await M.Invoice.insertMany(invoiceDocs);
  await M.Company.updateOne({ _id: byName.get("Calabar Hotels") }, { $set: { lockPausedUntil: ahead(7) } });

  /* Licence keys and self-hosted check-ins */
  const lic: Array<{ name: string; key: string; plan: string; seats: number; hosting: "self" | "cloud"; servers: number; expires: Date; status: "active" | "trial" }> = [
    { name: "Delta Energy Services", key: "WS-ENT-7Q4K-DELTA", plan: "enterprise", seats: 650, hosting: "self", servers: 2, expires: new Date(Date.UTC(now.getUTCFullYear() + 1, 2, 31)), status: "active" },
    { name: "Kano Agro Processors", key: "WS-LRG-K9P2-KANO", plan: "large", seats: 250, hosting: "cloud", servers: 0, expires: new Date(Date.UTC(now.getUTCFullYear() + 1, 5, 30)), status: "active" },
    { name: "Port Harcourt Marine Services", key: "WS-MED-3H8T-PHMS", plan: "medium", seats: 150, hosting: "cloud", servers: 0, expires: ahead(22), status: "active" },
    { name: "Acme Nigeria Ltd", key: "WS-SML-A2C5-ACME", plan: "small", seats: 50, hosting: "cloud", servers: 0, expires: new Date(Date.UTC(now.getUTCFullYear() + 1, 1, 28)), status: "active" },
    { name: "Ibadan Foods", key: "WS-TRL-Z1B6-IBFD", plan: "medium", seats: 150, hosting: "cloud", servers: 0, expires: ahead(5), status: "trial" },
  ];
  for (const l of lic) {
    const doc = await M.Licence.create({ companyId: byName.get(l.name), key: l.key, planKey: l.plan, seats: l.seats, hosting: l.hosting, servers: l.servers, expiresAt: l.expires, status: l.status, issuedBy: "Glomac Platform Team" });
    if (l.hosting === "self") {
      const six = new Date(now); six.setUTCHours(5, 0, 0, 0);
      await M.LicenceCheckin.insertMany([
        { licenceId: doc._id, companyId: doc.companyId, server: "delta-hr-01", version: "2.4.1", seatsUsed: 588, standby: false, at: six },
        { licenceId: doc._id, companyId: doc.companyId, server: "delta-hr-02", version: "2.4.1", seatsUsed: 0, standby: true, at: six },
      ]);
    }
  }

  /* Support inbox */
  const ticket = (name: string, subject: string, category: string, minutesAgo: number, from: string, fromRole: string, body: string, extra: Record<string, unknown> = {}) => ({
    companyId: byName.get(name), subject, category, from, fromRole, fromEmail: "", status: "open", priority: category === "billing" && minutesAgo < 60 ? "high" : "normal",
    messages: [{ from, role: fromRole, body, at: new Date(now.getTime() - minutesAgo * 6e4), glomac: false }], createdAt: new Date(now.getTime() - minutesAgo * 6e4), ...extra,
  });
  await M.SupportTicket.insertMany([
    ticket("Calabar Hotels", "Card payment keeps failing", "billing", 20, "Edidiong Bassey", "Owner", "Hello, our card keeps getting declined when we try to pay the overdue invoice. We don’t want the system to lock. Please help.", {
      draft: "Hi Edidiong, thanks for flagging this. Paystack shows the bank declined the charge. You can pay by transfer to our account, or by USSD — I’ve sent both options to your email. I’ve also paused the read-only lock for 7 days.",
    }),
    ticket("Port Harcourt Marine Services", "Can we pay the overdue invoice in two parts?", "billing", 120, "Ebiere Tamuno", "HR Manager", "We had a slow month. Can we pay half now and half at the end of the month?"),
    ticket("Lagos Bright Schools", "Add term-time contracts for teachers", "feature", 300, "Mrs. Bola Ade", "Proprietress", "Our teachers are paid during term only. Could you add a term-time contract type?"),
    ticket("Enugu Logistics", "PAYE looks wrong for one driver", "payroll", 26 * 60, "Ikenna Eze", "Operations Director", "One driver’s PAYE went up this month though his pay didn’t change. Can you check?"),
    ticket("Sunrise Clinics", "How do we add a second branch?", "howto", 2 * 24 * 60, "Dr. Hassan Lawal", "Medical Director", "We are opening a clinic in Gwarinpa. How do we add it as a location?"),
    { ...ticket("Acme Nigeria Ltd", "How do I add a new leave type?", "howto", 6 * 24 * 60, "Funmilayo Bello", "HR", "We want a study leave type for staff writing ICAN exams."), status: "closed", closedAt: ago(5), firstReplyAt: new Date(now.getTime() - (6 * 24 * 60 - 100) * 6e4),
      messages: [{ from: "Funmilayo Bello", role: "HR", body: "We want a study leave type for staff writing ICAN exams.", at: ago(6), glomac: false }, { from: "Glomac Support", role: "Support", body: "Go to Settings → Leave policies and add a row named Study leave.", at: new Date(ago(6).getTime() + 100 * 6e4), glomac: true }] },
  ]);

  /* Activity feed */
  await M.PlatformEvent.insertMany([
    { kind: "people", text: "Sunrise Clinics added 6 people", companyId: byName.get("Sunrise Clinics"), createdAt: ago(21) },
    { kind: "plan", text: "Enugu Logistics moved from Small to Medium", companyId: byName.get("Enugu Logistics"), createdAt: ago(20) },
    { kind: "payment_failed", text: "Calabar Hotels payment failed (card declined)", companyId: byName.get("Calabar Hotels"), createdAt: ago(1, 14) },
    { kind: "payment", text: "Lagos Bright Schools paid their November invoice", companyId: byName.get("Lagos Bright Schools"), createdAt: new Date(now.getTime() - 3 * 36e5) },
    { kind: "trial", text: "Ibadan Foods started a 14-day trial", companyId: byName.get("Ibadan Foods"), createdAt: new Date(now.getTime() - 2 * 36e5) },
  ]);

  /* Sign-ins over the last 60 days, so Usage shows real numbers (per active user: daily ≈ 8 a month, weekly ≈ 3, rarely 1). */
  const use: Record<string, [number, number]> = {
    "Delta Energy Services": [0.92, 8], "Kano Agro Processors": [0.88, 8], "Port Harcourt Marine Services": [0.41, 3], "Lagos Bright Schools": [0.79, 8], "Enugu Logistics": [0.85, 8],
    "Ibadan Foods": [0.63, 8], "Acme Nigeria Ltd": [0.85, 8], "Sunrise Clinics": [0.71, 8], "Calabar Hotels": [0.18, 1], "Abuja Tech Hub": [0.75, 3], "Jos Crafts Co-op": [0.5, 3],
  };
  const devices = ["phone", "desktop", "phone", "desktop", "desktop", "tablet", "phone", "desktop"] as const;
  let batch: Array<Record<string, unknown>> = [];
  for (const [name, [share, perMonth]] of Object.entries(use)) {
    const staff = staffOf.get(name) ?? [];
    const active = staff.slice(0, Math.round(staff.length * share));
    active.forEach((employeeId, i) => {
      for (let k = 0; k < perMonth; k++) {
        batch.push({ companyId: byName.get(name), employeeId, device: devices[(i + k) % devices.length], at: new Date(now.getTime() - ((k * 29) / perMonth + (i % 5) * 0.1 + 0.2) * 864e5) });
        if (k % 10 !== 9) batch.push({ companyId: byName.get(name), employeeId, device: devices[(i + k) % devices.length], at: new Date(now.getTime() - (31 + (k * 28) / perMonth) * 864e5) });
      }
    });
  }
  for (let i = 0; i < batch.length; i += 5000) await M.SignInEvent.insertMany(batch.slice(i, i + 5000), { ordered: false });
  batch = [];

  /* A little recent activity in each client, so "Features used" reflects real records */
  const feature = (names: string[]) => names.map((n) => byName.get(n)!).filter(Boolean);
  const everyone = [...byName.keys()];
  const firstStaff = (n: string) => staffOf.get(n)![1] ?? staffOf.get(n)![0]!;
  for (const id of feature(everyone.filter((n) => n !== "Jos Crafts Co-op"))) {
    const n = [...byName].find(([, v]) => v === id)![0];
    if (n !== acme.name) await M.LeaveRequest.create({ companyId: id, employeeId: firstStaff(n), type: "annual", start: ahead(10), end: ahead(12), days: 3, status: "pending" });
  }
  for (const n of everyone.filter((x) => !["Abuja Tech Hub", "Jos Crafts Co-op", "Ibadan Foods"].includes(x) && x !== acme.name)) {
    const run = await M.PayrollRun.create({ companyId: byName.get(n), period: `${monthStart(1).getUTCFullYear()}-${String(monthStart(1).getUTCMonth() + 1).padStart(2, "0")}`, status: "paid" });
    await M.Payslip.create({ companyId: byName.get(n), runId: run._id, employeeId: firstStaff(n), period: run.period, gross: 300000, net: 240000 });
  }
  for (const n of everyone.filter((x) => !["Lagos Bright Schools", "Abuja Tech Hub", "Calabar Hotels"].includes(x) && x !== acme.name)) {
    await M.Attendance.create({ companyId: byName.get(n), employeeId: firstStaff(n), date: new Date(now.getTime() - 864e5).toISOString().slice(0, 10), clockIn: ago(1, 8), method: "kiosk" });
  }
  for (const n of ["Delta Energy Services", "Kano Agro Processors", "Lagos Bright Schools", "Enugu Logistics", "Sunrise Clinics"]) await M.Review.create({ companyId: byName.get(n), employeeId: firstStaff(n), status: "draft" });
  for (const n of ["Delta Energy Services", "Kano Agro Processors", "Enugu Logistics", "Ibadan Foods", "Port Harcourt Marine Services"]) await M.Application.create({ companyId: byName.get(n), name: "Applicant", email: `applicant@${n.split(" ")[0]!.toLowerCase()}.ng` });
  for (const n of ["Delta Energy Services", "Kano Agro Processors", "Lagos Bright Schools", "Sunrise Clinics"]) await M.Course.create({ companyId: byName.get(n), title: "Fire safety", hours: 2 });
  for (const n of ["Delta Energy Services", "Kano Agro Processors"]) await M.Logbook.create({ companyId: byName.get(n), employeeId: firstStaff(n), week: 1 });

  /* Glomac team for the owner console */
  await M.User.insertMany([
    { email: "sales@theglomacgroup.com", name: "Sales desk", role: "glomac_admin", consoleRole: "sales", passwordHash: pw },
    { email: "support@theglomacgroup.com", name: "Support desk", role: "glomac_admin", consoleRole: "support", passwordHash: pw },
  ]);
  await M.PlatformSettings.create({ key: "platform" });
  void ownerOf;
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
    { app: "Owner console", email: "admin@theglomacgroup.com", role: "Glomac platform team (full access)" },
    { app: "Owner console", email: "sales@theglomacgroup.com", role: "Sales desk" },
    { app: "Owner console", email: "support@theglomacgroup.com", role: "Support desk" },
  ]);
  console.log("Kiosk PIN for every Acme staff member: 1234");
  await disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await disconnect().catch(() => {});
  process.exit(1);
});
