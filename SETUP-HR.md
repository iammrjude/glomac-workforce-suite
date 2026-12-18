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

## Paystack (online invoice payments)

1. Open a Paystack business account. Test keys are available straight away; live keys come after Paystack verifies the business.
2. In Vercel, HR app project → Settings → Environment Variables, add `PAYSTACK_SECRET_KEY` (`sk_test_…` to test, `sk_live_…` for real payments), then redeploy.
3. In Paystack → Settings → API keys & webhooks, set the webhook URL to `https://<HR app address>/api/paystack/webhook`.
4. Test: open an unpaid invoice in **Settings → Plan & billing**, press **Pay now**, and pay with one of Paystack's test cards. The invoice is marked paid, a receipt is emailed, and a read-only workspace reopens.

Every payment is double-checked with Paystack before an invoice is marked paid, webhook messages must carry Paystack's signature, and an invoice is never marked paid twice.

## Company settings worth knowing

- **Settings → Company → Work rules** (Company Owner or HR Officer): late after (15 min), overtime after (40 h a week) and rate (1.5×), payday (the 28th, or the last working day), and the kiosk photo check (off; photos kept 30 days, 7 to 90).
- **Settings → Company → Branch locations:** set a branch's location and allowed distance (200 m by default, 50 m to 2 km) to turn on the location check for phone clock-in. Branches without a location have no check. Tick **Can clock in from anywhere** on a staff record for field staff.
- **Settings → Approval steps:** shows who approves what. The Company Owner names up to two **payroll deputies** here.
- **Finance Officer:** give this title in **Settings → Users** (or on a staff record) to the person who confirms the payroll Finance check. Without one, the HR Officer confirms it and the record says so.
- **Payroll steps:** HR Officer prepares and checks → Finance Officer checks → Company Owner (or a deputy) gives the final approval → HR Officer pays and marks it paid. Whoever prepared a payroll can never give its final approval.

## Not connected yet

These parts are built but need an outside service before they work for real:

- **Email** is built (`packages/email`) and goes out once the SMTP settings are set: see [SETUP-EMAIL.md](SETUP-EMAIL.md). Without them, emails are written to the server log (`[email:…]`) and test sites show links and codes on screen.
- **SMS and WhatsApp** are switched off. Sign-in codes and two-factor codes are emailed instead. See "Planned: SMS and WhatsApp" in the README.
- **Payments (Paystack).** Built. Add `PAYSTACK_SECRET_KEY` to the HR app (see below) and **Pay now** appears on unpaid invoices: card, bank transfer or USSD. Until then, invoices are paid by bank transfer and Glomac marks them paid in the owner console.
- **File uploads.** Documents, CVs and logos keep their names only, not the files.
- **Integrations** (Slack, accounting, bank, job boards and others) are "ask Glomac to connect" requests. WhatsApp and SMS are planned for later.
- **Offline kiosk.** The clock-in tablet needs an internet connection.
- The bank payment file only has the last 4 digits of account numbers, because full numbers aren't stored.
