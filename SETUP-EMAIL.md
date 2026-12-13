<!-- SETUP-EMAIL.md -->
# Email setup

Workforce Suite sends email with **Nodemailer over SMTP** (`packages/email`). The mail server is set in each app's `.env.local` (and in Vercel's Environment Variables), so you can start with Gmail and later move to a company address or an email service **without changing any code**.

With no `SMTP_HOST`, nothing is sent: emails are written to the server log, and test sites show links and codes on screen. That is fine for development.

## 1. Settings

Put the **same values in all three apps** (website, HR app, owner console):

| Key | What to put |
| --- | --- |
| `SMTP_HOST` | The mail server, e.g. `smtp.gmail.com` |
| `SMTP_PORT` | `465` (TLS) or `587` (STARTTLS). Port 25 doesn't work on Vercel |
| `SMTP_USER` | The mailbox you sign in with |
| `SMTP_PASS` | Its password. For Gmail, an **App Password** (below) |
| `EMAIL_FROM` | Who emails come from, e.g. `Workforce Suite <notifications@theglomacgroup.com>` |
| `EMAIL_REPLY_TO` | Where replies to Workforce Suite emails go, e.g. `support@theglomacgroup.com` |
| `EMAIL_DAILY_LIMIT` | Most emails in 24 hours. Gmail: `450`. Google Workspace: `1900`. Empty: no limit |
| `EMAIL_PER_MINUTE` | Optional. Microsoft 365: `30` |
| `CRON_SECRET` | Owner console only. 16+ random characters; turns on the email worker and the daily run |
| `DEMO_MEETING_URL` | Website only, optional. Your Google Meet or Zoom link for demo invites |

Emails sent **in a company's name** (payslips, invitations, leave, offers) show as "Adewale Foods via Workforce Suite", are sent from your `EMAIL_FROM` address (so they aren't marked as spam), and replies go to the company's own email from Settings → Company. Workforce Suite emails (sign-up, invoices, reminders) reply to `EMAIL_REPLY_TO`.

## 2. Start with Gmail

1. Use a Gmail account for the company, not a personal one.
2. Turn on **2-Step Verification**: Google Account → Security.
3. Create an **App Password**: Google Account → Security → 2-Step Verification → App passwords. Name it "Workforce Suite". Copy the 16 letters.
4. Set:

   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=yourcompany@gmail.com
   SMTP_PASS=abcd efgh ijkl mnop
   EMAIL_FROM=Workforce Suite <yourcompany@gmail.com>
   EMAIL_REPLY_TO=yourcompany@gmail.com
   EMAIL_DAILY_LIMIT=450
   ```

Gmail only sends from the account itself (or an address added under Gmail → Settings → Accounts → "Send mail as"). Free Gmail allows about **500 emails a day**; with `EMAIL_DAILY_LIMIT=450` anything over the limit waits for the next day instead of failing. A company with 300 staff uses 300 for one payroll, so move to a company address before you have several large clients.

## 3. Later: a company address

Create a mailbox just for sending, e.g. `notifications@theglomacgroup.com`, with replies going to `support@`.

| Where theglomacgroup.com email is hosted | `SMTP_HOST` | `SMTP_PORT` | Limit |
| --- | --- | --- | --- |
| Google Workspace | `smtp.gmail.com` | 465 | 2,000 a day (500 on trial) |
| Microsoft 365 | `smtp.office365.com` | 587 | 10,000 recipients a day, 30 a minute (turn on "Authenticated SMTP" for the mailbox) |
| Web hosting (cPanel) | `mail.theglomacgroup.com` | 465 | Ask the host; often 100–500 an hour |
| An email service (Brevo, Mailgun, Amazon SES, Zoho ZeptoMail) | Their SMTP address | 587 | Their plan |

Ask whoever manages the domain to add these **DNS records**, or emails will land in spam:

- **SPF**: lets your mail host send for the domain (the host gives you the exact record).
- **DKIM**: signs each email (turn it on in Google Admin, Microsoft 365 Defender, or your host, then add the record it gives).
- **DMARC**: start with `v=DMARC1; p=none; rua=mailto:support@theglomacgroup.com`.

Then change only the env values and redeploy. Nothing else changes.

## 4. What is sent, and when

**Straight away** (the person is waiting for it): sign-up confirmation and Resend, demo calendar invite, "application received", invitations, password resets, sign-in codes and two-factor codes, leave decisions, interview invites (with a calendar invite), offers, internship acceptance, school supervisor emails, certificates, console invitations, new invoices made by hand, receipts and support-reply notices.

**Queued** and sent by the email worker in batches: payslips (the first 25 go right after "mark as paid"), overdue reminders, trial-ending, read-only, suspended and licence notices, monthly invoices and scheduled reports.

If sending fails, the email is tried again after 1, 5, 30 and 120 minutes, then marked **Failed**. The owner console's **Emails** page shows every email with its status and error, and has **Try again** and **Send waiting emails now**.

Emails hold links, never payslip figures or report data: people sign in to see them.

Candidates have no account, so interview and offer emails ask them to **reply**; HR records the answer as before.

## 5. Schedules (owner console)

| Address | When | What |
| --- | --- | --- |
| `/api/cron/emails` | Every 15 minutes | The email worker |
| `/api/cron/billing` | Every day, 05:00 UTC (6 am Lagos) | New invoices, reminders, locks, notices, scheduled reports |

Both need `Authorization: Bearer <CRON_SECRET>`. On Vercel, `apps/owner-console/vercel.json` sets them up and sends the header for you:

- the daily run is a **Cron Job** (`crons`);
- the email worker is a **Vercel Schedule** (`schedules`, in beta). On the free plan a run can start up to 15 minutes late, so a queued email can take up to about 30 minutes.

If the 15-minute schedule doesn't work on your account, remove the `schedules` block from `vercel.json` and use [cron-job.org](https://cron-job.org) (free): create a job for `https://<console address>/api/cron/emails`, every 15 minutes, with the request header `Authorization: Bearer <your CRON_SECRET>`.

## 6. Check it works

1. Set the values in `apps/owner-console/.env.local` and start the console.
2. Owner settings → Glomac team access → invite yourself. The email should arrive within a minute.
3. Open **Emails** in the console: it should say **Sent**. If it says **Failed**, the error tells you why (wrong password, port blocked, daily limit).

Common errors:

- `Invalid login` / `Username and Password not accepted`: use an App Password, not your normal Gmail password.
- `Greeting never received` or a timeout: wrong port; use 465 with Gmail.
- `Daily user sending limit exceeded`: lower `EMAIL_DAILY_LIMIT`, or move to a company address.
