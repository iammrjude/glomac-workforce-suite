# Workforce Suite website: setup

The public website (`apps/website`) built with Next.js 16, React 19, Tailwind CSS 4 and MongoDB (Mongoose).
It shares two packages with the other apps: `packages/ui` (colours, fonts, styles) and `packages/db` (database models).

## What's in it

| Address | Page |
| --- | --- |
| `/` | Home |
| `/features`, `/solutions`, `/pricing` (with price calculator), `/security`, `/about` | Marketing pages |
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

You need Node.js 22.18 or newer and MongoDB (local MongoDB Community Server, or a free MongoDB Atlas cluster).

```bash
# 1. From the repo root, install everything (one lock file for the whole repo)
npm install

# 2. Settings: copy .env.example to these two places and fill in MONGODB_URI
cp .env.example apps/website/.env.local
cp .env.example packages/db/.env.local

# 3. Fill the database with sample companies, jobs and certificates (run once)
npm run seed

# 4. Start the website
npm run dev:website
```

Open <http://localhost:3002>. Try `/acme/careers` and `/verify?no=AN-CRT-2026-0591`.

Before you push:

```bash
npm run typecheck
npm run lint:website
npm run build:website
```

## Still to connect

- **Email**: sign-up confirmation, demo invites and application receipts are not emailed yet. On test sites the sign-up link is shown on the "Check your email" page and printed in the server log.
- **File uploads**: CVs and placement letters are checked (type and 5 MB limit) but not stored yet. Only the file name is saved.
- **Social media links** in the footer and contact page point to `#` until the real Glomac accounts are added.
- **Company details** (RC number, address) are placeholders marked `[TO BE ADDED]`.
