<!-- SETUP-HR.md -->
# Workforce Suite HR app: setup

The HR app (`apps/hr`) is where companies run their people work: staff records, hiring, interns, leave, attendance, payroll, reviews, training and settings. It runs on port 3000 and uses the same database (`packages/db`) and styles (`packages/ui`) as the website.

## Run it on your computer

You need Node.js 26 and MongoDB, the same as the website.

```bash
# 1. From the repo root (skip if you already did this for the website)
npm install

# 2. Settings: copy .env.example and fill in MONGODB_URI and SESSION_SECRET.
#    The seed script reads packages/db/.env.local (skip if you made it for the website).
cp .env.example apps/hr/.env.local
cp .env.example packages/db/.env.local

# 3. Sample data (run once). It refuses to run if the database address contains "prod".
#    Never seed the live database: it adds demo companies and people.
npm run seed

# 4. Start the HR app on http://localhost:3000
npm run dev:hr
```

Make a `SESSION_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Before you push:

```bash
npm run typecheck -w hr
npm run lint:hr
npm test        # payroll and remittance tests
npm run build:hr
```

The payroll tests live in `packages/db/src/payroll.test.ts` (PAYE, pension, NHF, rent relief, staff types) and `apps/hr/lib/payroll.test.ts` (remittance amounts and due dates). If you change a rate, update the expected figures there too.

To try it like production: `npm run build:hr`, then `npm run start:hr`.

## Demo sign-ins (after `npm run seed`)

Every password is `Password123!`. Every Acme kiosk PIN is `1234`. New owners from the website sign-up start at the setup wizard instead.

| Email | Role |
| --- | --- |
| <adaeze@acme.ng> | Owner |
| <funmilayo@acme.ng> | HR |
| <femi@acme.ng> | Manager |
| <tunde@acme.ng> | Staff |
| <kemi@acme.ng> | Intern |
| <auditor@acme.ng> | Auditor (read-only) |
| <amaka@theglomacgroup.com> | Glomac HR (cooperative switched on) |

## What's in it

| Area | Addresses |
| --- | --- |
| Home and approvals | `/dashboard`, `/approvals`, `/notifications`, `/search` |
| People | `/people`, `/people/new`, `/people/import`, `/people/<id>`, `/org-chart`, `/reporting-lines`, `/onboarding` |
| Hiring | `/hiring/jobs`, `/hiring/pipeline`, `/hiring/candidates/<id>`, `/hiring/interviews`, `/hiring/offers` |
| Interns and trainees | `/interns`, `/interns/applications`, `/interns/rotations`, `/interns/evaluations`, `/interns/analytics` |
| Time and pay | `/leave`, `/leave/calendar`, `/attendance`, `/timesheets`, `/payroll`, `/payroll/<month>` |
| Growth | `/performance`, `/goals`, `/training`, `/certificates`, `/projects` |
| Reports | `/analytics`, `/reports` (report builder with CSV downloads) |
| Team | `/messages`, `/rooms` (Meet, Zoom or Teams links), `/announcements` |
| Cooperative (Glomac only) | `/coop`, `/coop/members` |
| Self-service | `/me`, `/me/clock`, `/me/leave`, `/me/pay`, `/me/reviews`, `/me/training`, `/me/documents`, `/me/tasks`, `/me/profile`, `/me/logbook` |
| Settings | `/settings/company` … `/settings/billing` and `/settings/support` (16 sections, plus email template previews). **Glomac support** sends messages to the owner console's support inbox and shows the replies |
| First-run setup | `/setup/1` to `/setup/6` (owners land here until setup is finished) |
| Clock-in tablet | `/kiosk` (set up from Attendance → "Set up a kiosk on this device") |
| Public links | `/accept/<token>` (offers and placements), `/supervisor/<token>` (school supervisors), `/invite/<token>` |

## Not connected yet

These parts are built but need an outside service before they work for real:

- **Email** is built (`packages/email`) and goes out once the SMTP settings are set: see [SETUP-EMAIL.md](SETUP-EMAIL.md). Without them, emails are written to the server log (`[email:…]`) and test sites show links and codes on screen.
- **SMS and WhatsApp** are switched off. Sign-in codes and two-factor codes are emailed instead. See "Planned: SMS and WhatsApp" in the README.
- **Payments.** Paystack isn't connected. "Change plan" creates a due invoice (numbered `INV-YYYY-NNNN`) to pay by bank transfer, and Glomac marks it paid in the owner console.
- **File uploads.** Documents, CVs and logos keep their names only, not the files.
- **Integrations** (WhatsApp, Slack, accounting, bank, job boards) are "ask Glomac to connect" requests.
- **Offline kiosk.** The clock-in tablet needs an internet connection.
- The bank payment file only has the last 4 digits of account numbers, because full numbers aren't stored.
