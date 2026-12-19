<!-- README.md -->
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
  - [Email](#email)
  - [Planned for later](#planned-for-later)
  - [Planned: SMS and WhatsApp](#planned-sms-and-whatsapp)
    - [Where SMS was going to be used](#where-sms-was-going-to-be-used)
    - [How to add SMS later](#how-to-add-sms-later)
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
| **Company Owner** | Cost, headcount and risk; final approval on payroll, offers and job posts (or a named payroll deputy) |
| **HR Officer** | Everything: setup, records, payroll, hiring, reviews, training |
| **Line Manager** | Their team: approvals, calendar, reviews, scorecards, fixing missing clock-outs |
| **Finance Officer** | Their own records, plus payroll: confirms the Finance check |
| **Staff Member** (all types) | Their own leave, payslips, reviews, training, documents and tasks |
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

- **SMS and WhatsApp:** switched off for now; everything that needed SMS uses email instead. See [Planned: SMS and WhatsApp](#planned-sms-and-whatsapp).
- **Payments:** Paystack is built. It switches on when `PAYSTACK_SECRET_KEY` is set (see [SETUP-PAYMENTS.md](SETUP-PAYMENTS.md)): card, bank transfer or USSD, marked paid automatically. Test → live is a change of key only. Until then, invoices are paid by bank transfer and Glomac marks them paid in the owner console.
- **Daily billing run and email worker:** built, but they only run once `CRON_SECRET` is set (see [SETUP-EMAIL.md](SETUP-EMAIL.md)).
- **File storage:** CVs, letters, documents and logos keep their file names only.
- **Offline kiosk:** not built (the tablet needs an internet connection).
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

Before you push, run the same checks GitHub runs on every push (`.github/workflows/ci.yml`):

```bash
npm run typecheck                             # every app and package
npm run lint:website && npm run lint:hr && npm run lint:console
npm test                                      # payroll rules, statutory remittances and email templates
npm run build:website && npm run build:hr && npm run build:console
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
| Phone | Clock-in from the phone (with the location check when the company sets branch locations), casual-worker light home |
| Desktop | Emails, design system, feedback sheets |

Layout rules:

- **Tablet:** the side menu collapses to icons.
- **Phone:** the side menu becomes a ☰ menu, tables become stacked cards, and dialogs become bottom sheets.

## Plans and pricing model

- Pricing is **per organisation, by company size**, not per person. **Every plan includes all features**; plans differ by number of people, storage and support.
- The Console Owner sets prices in the owner console (**Plans and pricing → Publish changes**). The website and new invoices use them straight away. A fresh live database gets the 5 plans from `npm run console-owner -w @workforce/db -- --plans-only`.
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
- Payments in naira (₦) through Paystack, by card, bank transfer or USSD (built; switches on with `PAYSTACK_SECRET_KEY`).

## Email

Every email goes through one shared package, `packages/email`, using **Nodemailer over SMTP**. The mail server is chosen in the `.env.local` files (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`), so you can start with Gmail and later move to a company mailbox such as `notifications@theglomacgroup.com` or an email service, without changing code. With no SMTP settings, emails are written to the server log instead, and test sites show links and codes on screen.

- **Sent straight away:** sign-up confirmation (with a Resend button), demo calendar invite, "application received", invitations, password resets, sign-in and two-factor codes, leave decisions, interview invites (with a calendar invite), offers, internship acceptance, school supervisor updates, certificates, console team invitations, new invoices, receipts and support-reply notices.
- **Queued and sent in batches** by the email worker (`/api/cron/emails` in the owner console, every 15 minutes): payslips, overdue reminders, trial-ending, read-only, suspended and licence notices, monthly invoices and scheduled reports. Failed emails are tried again after 1, 5, 30 and 120 minutes.
- **Daily run** (`/api/cron/billing`, 6 am Lagos): creates monthly and yearly invoices, marks overdue invoices, sends reminders on days 3, 7 and 14, locks unpaid workspaces, and emails scheduled reports.
- Emails carry links, never payslip figures or report data, so staff data stays inside the app.
- The owner console's **Emails** page lists every email, its status and errors, with "Try again".

Setup, Gmail App Passwords, sending limits and moving to a company address: [SETUP-EMAIL.md](SETUP-EMAIL.md).

## Planned for later

These are not built. They stay planned until there's a clear need:

- USSD clock-in for staff without smartphones
- SMS for two-step sign-in (2FA), and sign-in codes by SMS
- Sign-in with a phone number
- WhatsApp notifications
- API access for client companies' own software
- Single sign-on (Google Workspace, Microsoft Entra ID)
- Self-hosting on a client company's own servers
- Fully custom approval steps
- Offline mode for the kiosk

## Planned: SMS and WhatsApp

SMS and WhatsApp are **switched off** for now. Where the designs used SMS, the app uses email instead. We'll come back to them later.

### Where SMS was going to be used

| Place | Today (email instead) | With SMS later |
| --- | --- | --- |
| Sign-in code (M1, M2) | Code is emailed; the Phone tab is hidden | Staff without an email (drivers, cleaners, casual workers) sign in with their phone number |
| Two-factor sign-in for owners and HR | Code is emailed | Optional SMS code |
| Payslip alerts (N2) | "Payslip ready" email | Short text: "Your December pay has been paid" |
| Clock-in codes (Integrations) | Shared kiosk tablet and the app | Codes by text |
| "WhatsApp and SMS alerts" add-on (owner console, ₦8,000/month) | Don't sell it yet | Paid extra that covers SMS costs |

### How to add SMS later

1. Choose a Nigerian provider with an OTP route that reaches numbers on the Do Not Disturb (DND) list, for example **Termii** or **Africa's Talking** (it has a free sandbox for testing). International providers cost far more per SMS to Nigerian networks.
2. Register a **transactional sender ID** (for example "Glomac") through the provider early: approval takes 2–3 weeks. A promotional sender ID can't be used for codes.
3. Add a `packages/sms` package that works like `packages/email`: provider settings from env (`SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SENDER_ID`), a "log only" mode when nothing is set, and the same queue and retries.
4. Switch the Phone tab back on in `apps/hr/app/(auth)/forms.tsx` and the phone lookup in `requestCode` (`apps/hr/app/(auth)/actions.ts`), and remove "sms" and "whatsapp" from `PLANNED` on the Integrations page.
5. Only send payslip and clock-in texts to companies with the "alerts" add-on.

Expect about ₦2–₦6.50 per SMS page; there is no free plan for real messages.

## Repository layout

```text
glomac-workforce-suite/
├── apps/
│   ├── website/        # Marketing site + each client's careers and verify pages (port 3002)
│   ├── hr/             # HR app for desktop, tablet and phone, plus the clock-in kiosk (port 3000)
│   └── owner-console/  # Glomac's private console: clients, invoices, plans, licences, usage, support (port 3001)
├── packages/
│   ├── db/             # MongoDB models, payroll rules (PAYE, pension, NHF) and their tests, sign-in helpers, seed data
│   ├── email/          # Email templates, Nodemailer sending, the email queue and worker, calendar invites, tests
│   └── ui/             # Shared colours, fonts and components
├── .github/workflows/  # ci.yml: typecheck, lint, tests and builds on every push
├── .env.example        # Settings to copy into each .env.local
├── SETUP-WEBSITE.md    # How to run and check the website
├── SETUP-HR.md         # How to run and check the HR app
├── SETUP-CONSOLE.md    # How to run and check the owner console
├── SETUP-PAYMENTS.md   # Paystack: test mode, checklist, going live
├── SETUP-EMAIL.md      # How to set up email (Gmail now, a company address later) and the schedules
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
- [ ] Gmail App Password now; later a company sending address (e.g. `notifications@theglomacgroup.com`) with SPF, DKIM and DMARC records
- [ ] Paystack account: add `PAYSTACK_SECRET_KEY` and the webhook URL, run the test checklist, then go live (see [SETUP-PAYMENTS.md](SETUP-PAYMENTS.md))
- [ ] Glomac's bank account, RC number and TIN in **Owner settings → Business details** (printed on invoices)
- [ ] File storage for uploads (CVs, placement letters, documents and logos keep their file names only)
- [ ] Run `npm run console-owner -w @workforce/db -- --plans-only` on the live database, then set real prices in the owner console
- [ ] A `CRON_SECRET` on the owner console, so the daily run and the 15-minute email worker start
- [ ] SMS provider and sender ID (later; see [Planned: SMS and WhatsApp](#planned-sms-and-whatsapp))

## Licence

Proprietary. © 2026 Glomac. All rights reserved. No part of this project may be copied, shared or used without written permission from Glomac.
