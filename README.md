# Workforce Suite by Glomac

**A workforce management application covering recruitment, applicant tracking, employee records, intern management, training, performance reviews, manager assignments, project assignments, certificates and workforce analytics.**

Workforce Suite is general, white-label software that any business can use. Each client company gets its own workspace with its own logo, name and colours, and its staff see the client's brand. Glomac owns and runs the platform, sells plans to each organisation and manages clients from a private owner console.

It covers every kind of worker: full-time, contract, part-time, casual, interns (SIWES), NYSC members and consultants. Its intern tools (cohorts, mentors, weekly logbooks, sign-off by university supervisors, stipends and completion certificates) can directly support internship programmes such as Glomac's own.

> **Status:** In development. The website, the HR app and the owner console are built and run on the stack below. Email, SMS, payments and file storage are not connected yet (see [Build status](#build-status)).

---

## Contents

- [Workforce Suite by Glomac](#workforce-suite-by-glomac)
  - [Contents](#contents)
  - [What it does](#what-it-does)
    - [Internship programme, start to finish](#internship-programme-start-to-finish)
  - [Who uses it](#who-uses-it)
  - [Products in this project](#products-in-this-project)
  - [Build status](#build-status)
  - [Tech stack](#tech-stack)
  - [Getting started](#getting-started)
  - [Design files](#design-files)
  - [Brand and design system](#brand-and-design-system)
  - [Devices](#devices)
  - [Plans and pricing model](#plans-and-pricing-model)
  - [Glomac cooperative](#glomac-cooperative)
  - [Nigerian compliance](#nigerian-compliance)
  - [Repository layout](#repository-layout)
  - [Still needed before launch](#still-needed-before-launch)
  - [Licence](#licence)

---

## What it does

| Area | Features |
| --- | --- |
| **Recruitment and applicant tracking** | Job posts, careers page, applications, candidate pipeline, interview scheduling and scorecards, offer letters |
| **Employee records** | Records for every staff type, profiles and documents, bulk import from Excel |
| **Manager assignments** | Org chart, reporting lines, who manages whom, approval chains |
| **Onboarding** | Checklists and templates, invite links, first-day tasks |
| **Time and leave** | Leave requests and approval chains, team calendar, timesheets, attendance, clock-in by app, tablet kiosk (name + PIN) or location |
| **Payroll** | Salary structures, monthly payroll runs (prepare → HR check → finance → owner → pay), payslips by app, email and USSD |
| **Performance** | Review cycles, self and manager reviews, goals |
| **Training and certificates** | Courses, training records, certificates with public verification |
| **Intern management** | SIWES, NYSC, graduate trainee and apprentice programmes, start to finish (see below) |
| **Project assignments** | Assign staff, interns, contractors and consultants to projects; track time against each project |
| **Communication** | Announcements, direct messages to anyone in the company, departmental meeting rooms (Google Meet, Zoom or Microsoft Teams) |
| **Workforce analytics** | Headcount, cost, turnover, leave, attendance and training dashboards; saved reports; Excel export; audit log |
| **Admin** | Company settings, branding, modules, staff types, approval chains, users and roles, security (2FA), integrations, billing |
| **Reaching every worker** | Light home screen for casual workers, offline mode, USSD menu, SMS and WhatsApp notices |

### Internship programme, start to finish

Any company can run an internship programme in Workforce Suite. It can directly support programmes such as Glomac's own.

The stages, in order: **Apply → Review → Accept → School confirms → Rotations and logbooks → Final evaluation → School/ITF forms → Exit → Certificate**

| Stage | What happens |
| --- | --- |
| **Apply** | An internships section on the company's careers page. Students apply with school, course, level, matric number, internship type and dates, preferred department, CV and the school's placement letter (IT letter) |
| **Review** | Applications go through the same hiring pipeline as jobs, with student details added. HR filters by school, department or missing letter |
| **Accept** | HR sends an acceptance letter (department, mentor, dates, stipend, rotation plan). The intern accepts in the app |
| **School confirms** | The university supervisor confirms the placement through a secure link that shows only their own students |
| **Rotations and logbooks** | A rotation plan moves interns between departments, with a mentor for each. Weekly logbooks are signed by the mentor and the school supervisor |
| **Final evaluation** | The mentor rates the intern on standard criteria (each company can edit the list) and makes a recommendation. The intern writes a self-assessment |
| **School/ITF forms** | Forms are signed digitally in the app, with a scanned upload as a backup. The school supervisor signs the final assessment online |
| **Exit** | An exit checklist: return items, final stipend, exit survey, access closed |
| **Certificate** | A completion certificate is issued automatically and sent to the intern and the school, with an option to invite the intern to a graduate role |
| **Analytics** | Applications by school, acceptance and completion rates, mentor workload, logbook timeliness and interns hired afterwards |

## Who uses it

| Role | What they see |
| --- | --- |
| **Business owner** | Cost, headcount and risk; final approval on pay and hires |
| **HR administrator** | Everything: setup, records, payroll, hiring, reviews, training |
| **Manager** | Their team: approvals, calendar, reviews, scorecards |
| **Staff** (all types) | Their own leave, payslips, reviews, training, documents and tasks |
| **Intern** | Accepts the placement; sees programme progress, next rotation, logbook, stipend, mentor; writes the final self-assessment; downloads the certificate |
| **Auditor** | Read-only view of payroll and audit records |
| **University supervisor** | Through a secure link, sees only their own students: confirms placements, signs logbooks and the final assessment |
| **Glomac platform team** | Owner console: clients, plans, licences, invoices, usage, support |

## Products in this project

1. **HR web app** (desktop/laptop): the main app for HR, owners, managers and staff.
2. **Tablet**: the same app on tablets, plus a shared **clock-in kiosk**.
3. **Phone**: self-service for staff, interns and managers, plus HR and owner views.
4. **Glomac owner console**: Glomac's private console for running the platform.
5. **Marketing website**: product, pricing, sign-up, contact, help and legal pages. Each client company also gets **careers** and **certificate verification** pages under its own brand.

The HR web app, tablet and phone versions are one responsive web app (`apps/hr`), not three separate apps. It adjusts its layout to the screen size.

## Build status

| Product | Folder | Status |
| --- | --- | --- |
| Marketing website, careers and verification pages | `apps/website` | Built. See [SETUP-WEBSITE.md](SETUP-WEBSITE.md) |
| HR web app (desktop, tablet and phone layouts) | `apps/hr` | Built. See [SETUP-HR.md](SETUP-HR.md) |
| Clock-in kiosk | `apps/hr` (`/kiosk`) | Built, online only |
| Glomac owner console | `apps/owner-console` | Built. See [SETUP-CONSOLE.md](SETUP-CONSOLE.md) |
| Native phone app (Play Store) | — | Not started. Phones use the responsive web app for now |

Designed but **not working yet**, because each needs an outside service:

- **Email, SMS and WhatsApp:** nothing is sent yet. Links are shown on screen and written to the server log while developing.
- **Payments:** Paystack is not connected. Plan changes create an invoice to pay by bank transfer, and Glomac marks it paid in the owner console.
- **Daily billing run** (overdue invoices, reminders, read-only lock, licence expiry): built, but only runs once `CRON_SECRET` is set and a scheduler calls it.
- **File storage:** CVs, letters, documents and logos keep their file names only.
- **USSD menu, offline mode and location clock-in:** not built.
- **Two-factor sign-in:** saved as a company setting but not enforced at sign-in yet.
- **Integrations** (Slack, accounting, bank, job boards and others): shown as "ask Glomac to connect" requests.

## Tech stack

- **Next.js 16** (App Router, Cache Components) with **React 19** and **TypeScript**
- **Tailwind CSS 4** for styles, **lucide-react** for icons
- **MongoDB** with **Mongoose** (MongoDB Atlas or a local MongoDB)
- **npm workspaces** monorepo, **Node.js 26**

## Getting started

```bash
npm install                                   # once, from the repo root
cp .env.example apps/website/.env.local       # then fill in the values
cp .env.example apps/hr/.env.local
cp .env.example apps/owner-console/.env.local
cp .env.example packages/db/.env.local
npm run seed                                  # sample data (never on the live database)
npm run dev:website                           # http://localhost:3002
npm run dev:hr                                # http://localhost:3000
npm run dev:console                           # http://localhost:3001
```

Never commit `.env.local` files; `.gitignore` keeps them out. Full steps, demo sign-ins and checks are in [SETUP-WEBSITE.md](SETUP-WEBSITE.md), [SETUP-HR.md](SETUP-HR.md) and [SETUP-CONSOLE.md](SETUP-CONSOLE.md).

## Design files

All screens are designed as playable canvases. Press **Play** on any screen to click through it like the real app.

| # | Canvas | What it covers | Screens | Link |
| --- | --- | --- | --- | --- |
| 1 | **Desktop HR App** | The main web app for HR, owners, managers, staff and interns, plus the design system, dialogs, states and emails | 129 | [Open canvas](https://claude.ai/artifact/2pHvYFZLMUi3D7RrdXcnre) |
| 2 | **Tablet** | The same app on tablet, plus the clock-in kiosk | 125 | [Open canvas](https://claude.ai/artifact/JB5g5najgzKKvcGR5ECuiF) |
| 3 | **Mobile App** | The phone app, plus USSD, SMS, WhatsApp and offline screens | 135 | [Open canvas](https://claude.ai/artifact/X3vxpnHLq7vDrtEUDRHFJ7) |
| 4 | **Glomac Owner Console** | Glomac's private console: clients, plans, licences, invoices, usage, support | 31 | [Open canvas](https://claude.ai/artifact/PMayoqp7xaLmGtAQyhyJav) |
| 5 | **Website** | Marketing site, plus each client's careers, internship application and certificate verification pages | 69 | [Open canvas](https://claude.ai/artifact/WSJz2KxDSxQjPPxK29HD8Y) |

**Clickable prototype** (the first working mock-up, used as the checklist for the canvases): [Open prototype](https://claude.ai/artifact/BDgsLTJFQBdU8UnyijhpzH)

Direct links:

- Desktop HR App: <https://claude.ai/artifact/2pHvYFZLMUi3D7RrdXcnre>
- Tablet: <https://claude.ai/artifact/JB5g5najgzKKvcGR5ECuiF>
- Mobile App: <https://claude.ai/artifact/X3vxpnHLq7vDrtEUDRHFJ7>
- Glomac Owner Console: <https://claude.ai/artifact/PMayoqp7xaLmGtAQyhyJav>
- Website: <https://claude.ai/artifact/WSJz2KxDSxQjPPxK29HD8Y>
- Prototype: <https://claude.ai/artifact/BDgsLTJFQBdU8UnyijhpzH>

> All six links are shared publicly, so anyone with the link can view them.

The canvases include every page, plus dialogs, empty and error states, payroll and billing states, emails, SMS, USSD and WhatsApp messages. The sample client used throughout is **Acme Nigeria Ltd**, a fictional company.

**Where to start:** on the Desktop HR App canvas, press Play on **A1 HR dashboard**. To walk through the internship programme, press Play on **Interns and trainees** and follow the tabs.

## Brand and design system

The default Workforce Suite brand is below. Each client replaces the logo, name and main colours with its own.

| Token | Colour | Use |
| --- | --- | --- |
| Navy | `#14213D` | Sidebar, headings, primary text |
| Teal | `#1F7A70` / `#2A9D8F` | Primary buttons, links, success |
| Gold | `#E9B949` | Highlights, badges, logo mark |
| Coral | `#C2502F` | Alerts and errors only |
| Background | `#F4F6F8` | Page background |

**Glomac-branded screens** use gold `#F2C14E` accents: the owner console on the navy side menu shown in its design, the cooperative on forest green `#0F3B33`.

**Typography:** Manrope for headings, Inter for body text.

The design system sheet (colours, type, buttons, badges, forms, tables, cards) is the first screen on the Desktop HR App canvas.

## Devices

Every screen has a desktop/laptop, tablet and phone version. A few exist on only one device because of what they are:

| Only on | Screens |
| --- | --- |
| Tablet | Clock-in kiosk |
| Phone | USSD, SMS, WhatsApp, location clock-in, offline mode, casual-worker light home (in the code so far: the light home and clock-in from the phone) |
| Desktop | Emails, design system, feedback sheets |

Layout rules:

- **Tablet:** the side menu collapses to icons.
- **Phone:** the side menu becomes a ☰ menu, tables become stacked cards, and dialogs become bottom sheets.

## Plans and pricing model

- Pricing is **per organisation, by company size**, not per person.
- Tiers: **Free** (up to 10 people), **Small** (11–50), **Medium** (51–150), **Large** (151–500) and **Enterprise** (501+).
- Interns, NYSC members, apprentices and casual workers count as **half a seat**.
- Monthly or yearly billing. Every new workspace starts with a 14-day trial.
- If a trial ends unpaid, the workspace becomes read-only. Data is never deleted while the account is active.

## Glomac cooperative

For **Glomac staff only**. It is switched off for every other client company.

- **Opt-in:** a worker chooses whether to join. Nothing is deducted unless they sign up.
- Members contribute a chosen **percentage of salary** each month by payroll deduction.
- After **6 months**, members can take **double** what they put in. For example, ₦100,000 contributed lets the member take ₦200,000. The money can go towards a start-up, personal needs, education and similar.
- The platform links to Glomac's **separate cooperative app** on the Google Play Store. Set its address in `NEXT_PUBLIC_COOP_URL` once it exists.

> ⚠️ The "double after 6 months" terms should be reviewed by Glomac's accountant and lawyer before launch.

## Nigerian compliance

The design follows Nigerian rules. Each rate must be checked against current law before the payroll engine is built.

- **PAYE** using the Nigeria Tax Act 2025 bands (in force from 2026), including rent relief. People on ₦70,000 a month or less pay no PAYE.
- **Pension** 8% employee / 10% employer, **NHF** 2.5%, **NSITF** 1%, **ITF** 1%.
- **5% withholding tax** for consultants; interns and NYSC members are treated separately.
- **Nigeria Data Protection Act (NDPA) 2023**: privacy notice, data processing agreement, audit log, and Glomac support access only when the client allows it.
- Payments in naira (₦) through Paystack, by card, bank transfer or USSD (planned; Paystack is not connected yet).

## Repository layout

```text
glomac-workforce-suite/
├── apps/
│   ├── website/        # Marketing site + each client's careers and verify pages (port 3002)
│   ├── hr/             # HR app for desktop, tablet and phone, plus the clock-in kiosk (port 3000)
│   └── owner-console/  # Glomac's private console: clients, invoices, plans, licences, usage, support (port 3001)
├── packages/
│   ├── db/             # MongoDB models, payroll rules (PAYE, pension, NHF), sign-in helpers, seed data
│   └── ui/             # Shared colours, fonts and components
├── .env.example        # Settings to copy into each .env.local
├── SETUP-WEBSITE.md    # How to run and check the website
├── SETUP-HR.md         # How to run and check the HR app
├── SETUP-CONSOLE.md    # How to run and check the owner console
├── LICENSE
└── README.md
```

## Still needed before launch

- [ ] Glomac's real social media links (icons are placeholders; swap in official brand-kit icons)
- [ ] Glomac's website address, phone numbers and email addresses
- [ ] RC number, TIN and bank details for invoices
- [ ] Cooperative app's Google Play Store link
- [ ] Legal review of Terms, Privacy notice, DPA and cooperative terms
- [ ] Accountant review of payroll and statutory rates
- [ ] Confirm the default SIWES/ITF form names (for example "ITF Form 8", "SCAF") with someone who runs SIWES placements
- [ ] Trademark and CAC name check for "Workforce Suite" (a US company sells a product called "WorkForce Suite"; always using "Workforce Suite by Glomac" helps tell them apart)
- [ ] Hosting (for example Vercel) and the production MongoDB Atlas cluster
- [ ] Email and SMS provider, Paystack account, and file storage for uploads
- [ ] A `CRON_SECRET` and a daily schedule for the owner console's billing run

## Licence

Proprietary. © 2026 Glomac. All rights reserved. No part of this project may be copied, shared or used without written permission from Glomac.
