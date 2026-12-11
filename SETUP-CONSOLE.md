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

New team members are invited from **Owner settings → Glomac team access**. No email is sent yet: the console shows an invitation link to copy and send. It works for 7 days.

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
   | `CRON_SECRET` | 16+ random characters. Leave it out to keep the daily billing run off |

   No trailing slash on the addresses. `NEXT_PUBLIC_…` values are built in, so redeploy after changing them.
4. Deploy. `vercel.json` adds the daily billing run (05:00 UTC); it does nothing until `CRON_SECRET` is set.
5. **Create the first console owner.** Don't seed the live database. Instead, from your computer, point `packages/db/.env.local` at the live database for a moment (`MONGODB_URI` and `NEXT_PUBLIC_CONSOLE_URL`), then run:

   ```bash
   npm run console-owner -w @workforce/db -- --email you@theglomacgroup.com --name "Your Name"
   ```

   It prints an invitation link: open it and set your password. Put `packages/db/.env.local` back to your local database afterwards. The script refuses to run once the console has an active owner; invite everyone else from **Owner settings → Glomac team access**.
6. Sign in, then fill in **Owner settings → Business details** (RC number, TIN, bank account) before sending invoices.

If you already seeded the live database by mistake, sign in as <admin@theglomacgroup.com> and change every demo password straight away, or remove the demo data.

## Daily billing run

`GET /api/cron/billing` does the daily billing work: it marks invoices overdue, records reminders on the reminder days, makes a workspace read-only (and later suspends it) when invoices stay unpaid, makes a workspace read-only when its trial ends unpaid, and expires licence keys. Running it twice in a day does no harm.

It only runs with the header `Authorization: Bearer <CRON_SECRET>`, and is switched off until `CRON_SECRET` (16+ characters) is set in the console's environment. On Vercel, `apps/owner-console/vercel.json` calls it every day at 05:00 UTC (06:00 in Lagos) and Vercel sends the header for you. Elsewhere, call it from any scheduler:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<console address>/api/cron/billing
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

- **Email.** Payment reminders and invitations aren't emailed. Reminders are recorded on the invoice and written to the server log (`[email:reminder]`); invitation links are shown to copy.
- **Payments.** Paystack isn't connected. Invoices are paid by bank transfer and marked paid here (card, transfer and USSD payments can be recorded by hand, with the Paystack fee worked out). Owner settings shows "Paystack · not connected".
- **Billing run.** Nothing runs on a schedule until `CRON_SECRET` is set and a scheduler calls the route.
