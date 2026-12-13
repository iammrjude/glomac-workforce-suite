// apps/hr/app/(app)/settings/integrations/page.tsx
import type { Metadata } from "next";
import { Badge, Card, Note, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { requestIntegration } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Integrations" };

const LIST: Array<[string, string, string]> = [
  ["email", "Email from your own address", "Invitations, payslips and letters are already emailed for you. Ask us to send them from your own domain"],
  ["whatsapp", "WhatsApp Business", "Leave approvals and reminders on WhatsApp"],
  ["sms", "SMS", "Sign-in codes and payslip alerts by text message. Planned for a later release"],
  ["google", "Google Calendar and Meet", "Interview invites and leave on calendars"],
  ["zoom", "Zoom", "Video interviews"],
  ["microsoft", "Microsoft Teams and Outlook", "Calendar sync and Teams notifications"],
  ["slack", "Slack", "Announcements and approvals in Slack"],
  ["sso", "Single sign-on", "Google Workspace or Microsoft Entra ID"],
  ["accounting", "Accounting", "Sage, QuickBooks, Zoho Books: payroll journals"],
  ["bank", "Bank payments", "Send salary payment files to your bank"],
  ["paystack", "Paystack", "Pay your Workforce Suite invoices by card"],
  ["jobboards", "Job boards", "LinkedIn and Jobberman postings and applicants"],
];

/** Not available yet, so they can't be requested. */
const PLANNED = new Set(["sms", "whatsapp"]);

/** L11: connections to other services. Glomac sets each one up with you. */
export default async function IntegrationsPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const asked = new Set(ctx.company.integrations ?? []);
  return (
    <>
      <PageHead title="Integrations" sub="Connect the tools you already use" crumbs={[{ label: "Settings" }]} />
      <Note tone="gold">Integrations are set up by the Glomac team with you, because each needs your own account details. Ask for one below and we’ll be in touch. Until then, use the CSV downloads for bank files, pension and PAYE schedules.</Note>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {LIST.map(([k, t, d]) => (
          <Card key={k}>
            <div className="flex items-start justify-between gap-3"><h3 className="font-display text-[15px] font-bold">{t}</h3>{PLANNED.has(k) ? <Badge tone="gray">Planned</Badge> : asked.has(k) ? <Badge tone="gold">Requested</Badge> : <Badge tone="gray">Not connected</Badge>}</div>
            <p className="mt-1 text-[13.5px] text-muted">{d}</p>
            {PLANNED.has(k) ? null : <form action={requestIntegration} className="mt-3"><input type="hidden" name="key" value={k} /><Submit small variant="s">{asked.has(k) ? "Cancel request" : "Ask to connect"}</Submit></form>}
          </Card>
        ))}
      </div>
    </>
  );
}
