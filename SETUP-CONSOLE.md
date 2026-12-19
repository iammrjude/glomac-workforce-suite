<!-- SETUP-CONSOLE.md -->
# Workforce Suite owner console: setup

The owner console (`apps/owner-console`) is Glomac's private app for running Workforce Suite: client companies, invoices and payments, plans and pricing, licence keys, usage, the support inbox and Glomac's own settings. It runs on port 3001 and uses the same database (`packages/db`) and styles (`packages/ui`) as the HR app and the website.

Only Glomac staff can sign in. Client users (owners, HR, staff) are refused, and console accounts can't sign in to the HR app.

## Run it on your computer

You need Node.js 26 and MongoDB, the same as the other apps.

```bash
# 1. From the repo root (skip if you already did this)
npm install

# 2. Settings: copy .env.example and fill in MONGODB_URI and SESSION_SECRET.
cp .env.example apps/owner-console/.env.local

# 3. Sample data (run once, from the repo root). It refuses to run if the database address contains "prod".
#    Never seed the live database: it adds demo companies, invoices and tickets.
npm run seed

# 4. Start the console on http://localhost:3001
npm run dev:console
```

Use a different `SESSION_SECRET` in each app if you like; the console's sign-in cookie (`wfs_console`) is separate from the HR app's.

Before you push:

```bash
npm run typecheck -w owner-console
npm run lint:console
npm run build:console
```

To try it like production: `npm run build:console`, then `npm run start:console`.

## Demo sign-ins (after `npm run seed`)

Every password is `Password123!`. Five wrong passwords in a row lock an account for 15 minutes.

| Email | Console role | Can open |
| --- | --- | --- |
| <admin@theglomacgroup.com> | Owner | Everything |
| <sales@theglomacgroup.com> | Sales | Overview, client companies (and editing them), invoices, usage |
| <support@theglomacgroup.com> | Support | Client companies (read-only), usage, support inbox |

New team members are invited from **Owner settings → Glomac team access**. They get an email with the invitation link, which the console also shows in case you need to send it yourself. It works for 7 days.

## What's in it

| Screen (design) | Addresses |
| --- | --- |
| Overview (O1) | `/overview`, `/activity` |
| Client companies (O2, O3) | `/companies`, `/companies/new`, `/companies/<id>` with `/plan`, `/features`, `/notes`, `/suspend` |
| Invoices and payments (O4, O5) | `/invoices`, `/invoices/new`, `/invoices/<number>`, `/invoices/<number>/paid` |
| Plans and pricing (O6) | `/plans`, `/plans/<plan>/features`, `/plans/rules`, `/plans/add-ons` |
| Licence keys (O7) | `/licences`, `/licences/new`, `/licences/<id>`, `/licences/<id>/revoke` |
| Usage (O8) | `/usage` |
| Support inbox (O9) | `/support` (filter with `?f=open`, `waiting`, `closed` or `all`) |
| Owner settings (O10) | `/settings`, `/settings/billing`, `/settings/team/new`, `/settings/team/<id>`, `/settings/legal/<doc>` |
| Search | `/search?q=…` (companies, invoices, licence keys and tickets, limited to what the role can open) |
| Sign-in | `/sign-in`, `/invite/<token>` |

CSV downloads: `/api/export/companies`, `/api/export/vat` and `/api/export/usage`.

## How it connects to the other apps

- **Plans and prices** saved here are the ones the website's pricing page and the HR app's billing page show.
- **Support:** HR and owners write to Glomac from **Settings → Glomac support** in the HR app (also linked from the HR error page). Their messages land in the support inbox; replies show in the HR app. Internal notes and drafts stay in the console.
- **Usage:** the HR app records each sign-in (and the kind of device) for the usage figures.
- **Invoices:** plan changes requested in the HR app create `INV-YYYY-NNNN` invoices here. Marking an invoice paid lifts a read-only lock when nothing else is overdue.
- **Support access:** Glomac staff can't open a client's employee data unless the client turns on support access in the HR app (**Settings → Security and sign-in**).

## Deploy to Vercel

1. In Vercel, add a new project from the same GitHub repo, named for example `glomac-workforce-console`.
2. **Root Directory:** `apps/owner-console`. Leave the framework (Next.js), build and install commands as Vercel suggests; it installs from the repo root because of the workspaces.
3. **Environment variables** (Production, and Preview if you use it):

   | Key | Value |
   | --- | --- |
   | `MONGODB_URI` | The live Atlas address (same database as the HR app and website) |
   | `SESSION_SECRET` | 32+ random characters (a different one from the HR app's is safest) |
   | `NEXT_PUBLIC_CONSOLE_URL` | The console's own address, e.g. `https://glomac-workforce-console.vercel.app` (invitation links use it) |
   | `NEXT_PUBLIC_HR_URL` | The HR app's address |
   | `NEXT_PUBLIC_WEBSITE_URL` | The website's address |
   | `CRON_SECRET` | 16+ random characters. Leave it out to keep the daily run and the email worker off |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `EMAIL_DAILY_LIMIT` | Email settings: see [SETUP-EMAIL.md](SETUP-EMAIL.md). Use the same values in all three apps |

   No trailing slash on the addresses. `NEXT_PUBLIC_…` values are built in, so redeploy after changing them.
4. Deploy. `vercel.json` adds the daily run (05:00 UTC) and the email worker (every 15 minutes); they do nothing until `CRON_SECRET` is set.
5. **Set up a fresh live database.** Never seed the live database: the sample data adds fake companies and the public password `Password123!`. Instead, from your computer, point `packages/db/.env.local` at the live database for a moment (`MONGODB_URI`, `NEXT_PUBLIC_CONSOLE_URL` and `NEXT_PUBLIC_HR_URL`, all with the live values), then run these two commands in this order:

   **a) The Console Owner and the plans.**

   ```bash
   npm run console-owner -w @workforce/db -- --email you@theglomacgroup.com --name "Your Name"
   ```

   It prints an invitation link to the owner console: open it and set your password. It also adds the **5 default plans** (Free, Small, Medium, Large, Enterprise) if they're missing. The script refuses to run once the console has an active owner; invite everyone else from **Owner settings → Glomac team access**.

   **b) Glomac's own HR workspace**, for Glomac's own staff.

   ```bash
   npm run console-owner -w @workforce/db -- --glomac-workspace --owner-email md@theglomacgroup.com --owner-name "Full Name" --hr-email hr@theglomacgroup.com --hr-name "Full Name"
   ```

   It creates **The Glomac Group** workspace (address `glomac`): never billed, all features on, and the Glomac Cooperative switched on. It prints one invitation link to the HR workspace for each person:
   - **Company Owner (required)**, for example the Managing Director. Only the Company Owner gives the final payroll approval, chooses payroll deputies and can invite another Company Owner. On first sign-in they see the setup steps (departments, branches and so on).
   - **HR Officer (optional)**. Leave out `--hr-email` and `--hr-name` and the Company Owner can invite them later in **Settings → Users**.

   Each link is valid for 7 days. The script refuses to run if Glomac's workspace already exists, or if an email already has an account. Everyone else at Glomac is invited from inside the workspace, in **Settings → Users** or **People**.

   Put `packages/db/.env.local` back to your local database afterwards.

   **Plans only.** If the console already has an owner but the live database has no plans (the Pricing page and sign-up show none), run:

   ```bash
   npm run console-owner -w @workforce/db -- --plans-only
   ```

   It adds only the plans that are missing, and updates plans that still have the first, unedited wording. It never changes prices or a plan you've edited.

   **Prices.** The plans start with sample prices. When management decides the real ones, the Console Owner changes them in **Plans and pricing** and presses **Publish changes**: the website and new invoices use them straight away, with no code change. Every plan includes all features; plans differ by number of people, storage and support.
6. Sign in, then fill in **Owner settings → Business details** (RC number, TIN, bank account) before sending invoices.

If you already seeded the live database by mistake, sign in as `admin@theglomacgroup.com` and change every demo password straight away, or remove the demo data.

## Daily run and email worker

`GET /api/cron/billing` does the daily work, in this order:

1. **Monthly and yearly invoices.** Each active or read-only company on a paid plan gets an invoice when its next invoice date arrives: the plan price (or agreed Enterprise price; yearly is that × the "yearly months" setting) plus monthly add-ons, plus VAT, due in 7 days. Free, trial, suspended and Glomac's own workspace are skipped. A company's first run carries on from the end of its last invoice, so nothing is billed twice, and a database rule stops two invoices for the same period. Paying a plan-change invoice from the HR app switches the company to that plan and sets its next invoice date.
2. **Overdue invoices and reminders** (on the reminder days, 3, 7 and 14 by default), then read-only and suspended workspaces, trials that ended unpaid, and expired licence keys. The owner is emailed about each change.
3. **Notices:** trial ending in 3 days, licence ending in 30 and 7 days.
4. **Scheduled reports** from the HR app's report builder.

Running it twice in a day does no harm.

`GET /api/cron/emails` is the email worker. It sends queued emails (payslips, reminders, notices, reports) and tries failed ones again. On Vercel it runs every 15 minutes through the `schedules` entry in `vercel.json` (Vercel Schedules, beta; on the free plan a run can start up to 15 minutes late). If that ever stops working, call the same address from [cron-job.org](https://cron-job.org) every 15 minutes with the header `Authorization: Bearer <CRON_SECRET>`. The **Emails** page lists every email and has "Send waiting emails now".

It only runs with the header `Authorization: Bearer <CRON_SECRET>`, and is switched off until `CRON_SECRET` (16+ characters) is set in the console's environment. On Vercel, `apps/owner-console/vercel.json` calls it every day at 05:00 UTC (06:00 in Lagos) and Vercel sends the header for you. Elsewhere, call it from any scheduler:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<console address>/api/cron/billing
curl -H "Authorization: Bearer $CRON_SECRET" https://<console address>/api/cron/emails
```

Support can pause the automatic lock for a client for 7 days from the support inbox while a payment problem is sorted out.

## Self-hosted licence check-ins

Self-hosted installs report in every 24 hours:

```bash
curl -X POST https://<console address>/api/licence/check-in \
  -H "Content-Type: application/json" \
  -d '{"key":"WS-ENT-7Q4K-DELTA","server":"delta-hr-01","version":"2.4.1","seatsUsed":588,"standby":false}'
```

The answer says whether the key is still good (`ok`), its seat limit, whether the install is over it, and the expiry date. A key only accepts as many servers as it was issued for; cloud keys are refused.

## Not connected yet

- **Payments.** Paystack isn't connected. Invoices are paid by bank transfer and marked paid here (card, transfer and USSD payments can be recorded by hand, with the Paystack fee worked out). Owner settings shows "Paystack · not connected".
- **Schedules.** Nothing runs on a schedule until `CRON_SECRET` is set.
- **Email** only goes out once the SMTP settings are set (see [SETUP-EMAIL.md](SETUP-EMAIL.md)); until then it's written to the server log and listed as "Logged only" on the Emails page.
