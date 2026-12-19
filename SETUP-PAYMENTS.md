<!-- SETUP-PAYMENTS.md -->
# Payments: setup, testing and going live

How clients pay Glomac for Workforce Suite, how to switch on online payments with Paystack, how to test them, and how to go live. **Switching from test to live is a change of one setting, not of code.**

## How clients pay

| Way to pay | How it's recorded | Who does it |
| --- | --- | --- |
| **Pay now** (card, bank transfer or USSD through Paystack) | Automatically, as soon as Paystack confirms | Nobody. It happens on its own |
| **Bank transfer** straight into Glomac's account | **Mark as paid** on the invoice in the owner console | Console Owner or Console Sales |

Either way, the same things happen when an invoice is paid:

- the invoice is marked **Paid**, with the method, date and reference,
- a receipt is emailed to the client's Company Owner,
- the console's **Activity** shows the payment,
- a workspace that was **read-only or suspended for not paying** gets full access back at once (if no other invoice is still overdue),
- a **plan change** (upgrade, or switching to yearly) takes effect at once, and the next invoice date moves forward,
- a company **still on its free trial** that pays for a plan becomes active on that plan.

A workspace **suspended by the Console Owner** (not for money) stays suspended after paying. Only **Reactivate** on the company page in the console lifts it.

## The three payment modes

The mode comes only from the `PAYSTACK_SECRET_KEY` setting on the **HR workspace** project.

| Mode | `PAYSTACK_SECRET_KEY` | What clients see |
| --- | --- | --- |
| **Off** | empty | Bank transfer only. **Pay now** is hidden, and the Paystack option on **Change plan** says "Not switched on yet" |
| **Test mode** | `sk_test_…` | **Pay now** opens Paystack's test page. Only Paystack's test cards work. No real money moves |
| **Live** | `sk_live_…` | **Pay now** takes real payments into Glomac's Paystack account |

The owner console shows the current mode in **Owner settings → Online payments (Paystack)**: *Off*, *Test mode* or *Live*. It also shows the webhook address to give Paystack and the bank account clients see on invoices. If the live site is still on a test key, it shows a red warning.

## Before you start (once)

1. In the owner console, open **Owner settings → Business details** and fill in **Bank account for transfers** (for example `Glomac Ltd · GTBank · 0123456789`), the **RC number** and the **TIN**. The bank account is printed on every invoice and in the invoice and reminder emails.
2. Make sure the daily run is on: the owner console needs `CRON_SECRET` (see [SETUP-EMAIL.md](SETUP-EMAIL.md)). The daily run creates the monthly and yearly invoices, sends reminders, and makes workspaces read-only or suspended when invoices stay unpaid.
3. Check the billing rules in **Owner settings → Billing rules → Edit**: VAT (7.5%), reminder days (3, 7 and 14 days after the due date), read-only after 30 days overdue, suspended after 60.

## Step 1: Paystack account and test keys

1. Open a Paystack business account at paystack.com. Test keys are available straight away. Live keys come after Paystack has verified the business (CAC documents, director ID, settlement bank account).
2. In the Paystack dashboard, make sure you're in **Test mode** (the switch at the top). Open **Settings → API Keys & Webhooks** and copy the **Test Secret Key** (`sk_test_…`).
   Never share the secret key, paste it in chat or commit it to GitHub. Only Vercel holds it.

## Step 2: Put the test key in Vercel

1. Vercel → the **HR workspace** project (for example `glomac-workforce-hr`) → **Settings → Environment Variables**.
2. Add `PAYSTACK_SECRET_KEY` = the `sk_test_…` key, for **Production** (and Preview if you use it).
3. **Redeploy** the HR workspace (Deployments → the latest one → **Redeploy**). Environment variables only take effect after a redeploy.

The key goes **only** on the HR workspace project. The owner console and the website don't need it: the console asks the HR workspace which mode it's in.

## Step 3: Tell Paystack where to confirm payments (webhook)

1. In the owner console, open **Owner settings** and copy the **Webhook address for Paystack**. It looks like `https://glomac-workforce-hr.vercel.app/api/paystack/webhook`.
2. In Paystack (still in **Test mode**) → **Settings → API Keys & Webhooks** → **Test Webhook URL**, paste it and save.
3. Leave the **Test Callback URL** empty. The system gives Paystack the right return address for each payment.

Why the webhook matters: if someone pays and closes the page before coming back, Paystack still tells the system through the webhook, and the invoice is marked paid. Every webhook message must carry Paystack's signature, and the system checks each payment with Paystack again before marking anything paid. A payment is never counted twice, even when both the webhook and the return page report it.

## Step 4: Check the mode

In the owner console, **Owner settings → Online payments (Paystack)** should say **Test mode · no real money**. If it says *Off*, the key isn't set or the HR workspace wasn't redeployed. If it says *Couldn't reach the HR workspace*, check `NEXT_PUBLIC_HR_URL` in the console's settings.

## Step 5: Test checklist

Use a client workspace made for testing (not a real client). Paystack's test cards are listed on Paystack's **Test payments** page: <https://paystack.com/docs/payments/test-payments/> . Use any future expiry date. At the time of writing, the declined card is `4084 0800 0000 5408` (CVV `001`).

Tick each one:

- [ ] **Card payment.** In the test workspace, as Company Owner or HR Officer: **Settings → Plan & billing**, open an unpaid invoice, press **Pay now**, and pay with a successful test card. You come back to **Payment received**. The invoice shows **Paid**, the Company Owner gets a receipt email, and the console's **Activity** shows the payment.
- [ ] **Close the page.** Start another payment, pay with a test card, then close the tab before it returns. Within a minute the invoice shows **Paid** (the webhook did it).
- [ ] **Declined card.** Pay with the declined test card. The invoice stays unpaid. In the console, the invoice shows **Card payment failed**, and **Activity** shows it.
- [ ] **Cancel on Paystack.** Open **Pay now** and close Paystack's window without paying. Nothing changes and nothing is flagged.
- [ ] **Bank transfer / USSD on Paystack.** Paystack's test page offers these too. The invoice is recorded with that method.
- [ ] **Upgrade a plan.** **Plan & billing → Upgrade → choose a plan → Card, bank transfer or USSD (Paystack) → Request invoice**, then pay. The page says *You're now on the … plan*, and the console's company page shows the new plan.
- [ ] **Read-only workspace.** Use a test company with an invoice more than 30 days overdue (the developer can set one up; the daily run then makes it read-only). The workspace shows the red **read-only** banner. Pressing **Pay … now** on the banner and paying unlocks it straight away.
- [ ] **Bank transfer marked by hand.** In the console: **Invoices → an unpaid invoice → Mark as paid**, choose **Bank transfer to Glomac**, enter the bank reference, save. The invoice shows **Paid**, and the receipt is emailed.
- [ ] **Emails.** The invoice and reminder emails show Glomac's bank account and, in test or live mode, the Pay now option.

## Step 6: Go live

Only after Paystack has verified the business and given live keys:

1. In Paystack, switch to **Live mode**. Under **Settings → API Keys & Webhooks**, copy the **Live Secret Key** (`sk_live_…`) and paste the same webhook address into the **Live Webhook URL**. Test and live have separate webhook settings, so both need it.
2. In Vercel → HR workspace project → **Environment Variables**, change `PAYSTACK_SECRET_KEY` to the `sk_live_…` key. Redeploy the HR workspace.
3. In the owner console, **Owner settings** should now say **Live · real payments**.
4. Make one small real payment to be sure: create a test client company in the console (**Companies → Add company**), give it a manual invoice of ₦100 from **Invoices → New invoice**, and pay it with a real card from that company's workspace. Check it's marked paid and that the money shows in the Paystack dashboard. Refund it from Paystack if you want.

No code change and no new deployment of the website or console is needed.

**Going back to test mode** (for example to try something new): put the `sk_test_…` key back and redeploy the HR workspace. **Switching payments off:** delete the variable and redeploy. Clients then pay by bank transfer only.

## Money in, money out

- Paystack keeps its fee and pays the rest into Glomac's settlement bank account on its normal schedule. The fee Paystack charged is recorded on each invoice in the console.
- Refunds are made in the Paystack dashboard. If you refund a payment, also make a correction in the console (for example a new manual invoice, or a note on the company).
- If a client pays an invoice that was cancelled, the money is recorded against that invoice and **Activity** asks the team to check whether to refund or credit it.

## When something goes wrong

| What you see | What it means | What to do |
| --- | --- | --- |
| Console says **Off** | No key on the HR workspace, or no redeploy after adding it | Add `PAYSTACK_SECRET_KEY` to the **HR workspace** project and redeploy |
| Console says **Couldn't reach the HR workspace** | The console's `NEXT_PUBLIC_HR_URL` is wrong | Fix it in the console project's settings (no trailing slash) and redeploy the console |
| Red warning: **live site still using a test key** | Production is on `sk_test_…` | Put the `sk_live_…` key in and redeploy the HR workspace |
| **Pay now** says *We couldn't reach Paystack* | Paystack was down, or the key is wrong or has been rolled | Check the key in Paystack and Vercel. Clients can still pay by bank transfer |
| Paid, but the invoice still shows unpaid | The webhook isn't set, or set in the wrong mode (test vs live) | Check the webhook address in Paystack for the mode you're in. Paystack's dashboard → the transaction → **Webhook** shows whether it was delivered |
| **Activity**: *doesn't match the invoice* | Money arrived for a different amount | Check in Paystack. Refund, or ask the client to pay the difference and mark the invoice paid by hand |
| **Activity**: *payment received for an unknown invoice* | A payment came in that doesn't match any invoice | Find the client from the Paystack transaction (email address) and record it by hand |
| Workspace still read-only after paying | Another invoice is also overdue, or it was suspended by the Console Owner | Look at the company's invoices in the console. A Console Owner suspension is lifted with **Reactivate** |

## Free trials and the Free plan

- A new company gets a free trial. Three days before it ends, the Company Owner gets an email.
- When the trial ends **without a paid plan**:
  - if the company fits the **Free** plan (up to 10 people; interns, NYSC members, apprentices and casual staff count as half), it simply carries on, active, on the Free plan, and the Company Owner is told by email,
  - if it's bigger, the workspace becomes **read-only** (nothing is deleted) until they pay for a plan. They can still open **Plan & billing**, choose a plan and pay.
- A plan request (from **Change plan**) that isn't paid by its due date simply lapses and is cancelled. It is never chased and never locks the workspace. Asking for a new plan cancels any earlier unpaid request.

## Where it is in the code

| Part | Where |
| --- | --- |
| Paystack calls, checks and webhook signature | `apps/hr/lib/paystack.ts` |
| Webhook | `apps/hr/app/api/paystack/webhook/route.ts` |
| Mode for the console | `apps/hr/app/api/paystack/status/route.ts` (shows only *off / test / live*, never the key) |
| Pay now, return page, plan checkout | `apps/hr/app/(app)/settings/billing/` |
| What "paid" does (shared by Paystack and Mark as paid) | `packages/email/src/billing.ts` (`recordInvoicePayment`, `recordPaymentProblem`) |
| Daily run: invoices, reminders, read-only, suspended, trials | `apps/owner-console/lib/billing.ts` |
| Mode, webhook address and bank account in the console | `apps/owner-console/lib/payments.ts`, **Owner settings** |
