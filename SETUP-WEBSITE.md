<!-- SETUP-WEBSITE.md -->
# Workforce Suite website: setup

The public website (`apps/website`) built with Next.js 16, React 19, Tailwind CSS 4 and MongoDB (Mongoose).
It shares two packages with the other apps: `packages/ui` (colours, fonts, styles) and `packages/db` (database models).

## What's in it

| Address | Page |
| --- | --- |
| `/` | Home |
| `/features`, `/solutions`, `/pricing` (with price calculator; prices and plan lists come from the owner console), `/security`, `/about` | Marketing pages |
| `/contact` → `/contact/thanks` | Book a demo (saved as a lead in MongoDB) |
| `/help` | Help centre with search |
| `/sign-up` → `/sign-up/done` | Creates a company workspace and its owner |
| `/terms`, `/privacy`, `/dpa` | Legal pages (templates: have a lawyer review them) |
| `/verify` | Check any certificate number |
| `/<company>/careers` | A client company's careers page, e.g. `/acme/careers` |
| `/<company>/careers/jobs/<id>` and `/<company>/careers/internships/<id>` | Job and internship application forms |
| `/<company>/verify` | Certificate check with the company's branding |
| any wrong address | Your own 404 page |

## Run it on your computer

You need Node.js 26 (the version set in `package.json`) and MongoDB (local MongoDB Community Server, or a free MongoDB Atlas cluster).

```bash
# 1. From the repo root, install everything (one lock file for the whole repo)
npm install

# 2. Settings: copy .env.example to these two places and fill in MONGODB_URI
cp .env.example apps/website/.env.local
cp .env.example packages/db/.env.local

# 3. Fill the database with sample companies, jobs and certificates (run once).
#    It refuses to run if the database address contains "prod". Never seed the live database.
npm run seed

# 4. Start the website
npm run dev:website
```

Open <http://localhost:3002>. Try `/acme/careers` and `/verify?no=AN-CRT-2026-0591`.

Sign-up creates the workspace and its owner; the owner then signs in to the HR app (`NEXT_PUBLIC_HR_URL`, see [SETUP-HR.md](SETUP-HR.md)).

Before you push:

```bash
npm run typecheck -w website
npm run lint:website
npm run build:website
```

`npm run typecheck` (without `-w`) checks every app and package at once.

## Still to connect

- **Email**: sign-up confirmation (with Resend, at most 3 an hour), demo calendar invites and "application received" emails go out once the SMTP settings are set ([SETUP-EMAIL.md](SETUP-EMAIL.md)). Without them, test sites show the sign-up link on the "Check your email" page and print emails in the server log. Set `DEMO_MEETING_URL` to your Google Meet or Zoom link to put it in demo invites.
- **File uploads**: CVs and placement letters are checked (type and 5 MB limit) but not stored yet. Only the file name is saved.
- **Social media links** in the footer and contact page point to `#` until the real Glomac accounts are added.
- **Company details** (RC number, address) are placeholders marked `[TO BE ADDED]`.
- **Payments**: Paystack is not connected; paid plans are billed by invoice from the HR app.
