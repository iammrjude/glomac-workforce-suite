// apps/website/app/(marketing)/dpa/page.tsx
import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Data processing agreement" };

export default function Dpa() {
  return (
    <LegalPage
      title="Data processing agreement"
      sections={[
        { title: "Roles", body: "The customer is the data controller for staff and candidate data in its workspace. Glomac is the data processor." },
        { title: "What we process", body: "Employee, candidate, intern and contractor records, including pay, leave, performance and identity documents, as the customer chooses to enter them." },
        { title: "Our commitments", body: "We process data only on the customer’s instructions, keep it confidential, protect it with appropriate security, and help the customer meet data subject requests." },
        { title: "Sub-processors", body: "We use hosting, email and payment providers. We list them in the product and give notice before adding a new one." },
        { title: "Security", body: "Encryption in transit and at rest, daily encrypted backups, role-based access, two-factor sign-in, and a full audit log of changes." },
        { title: "Breaches", body: "We tell the customer without undue delay, and within 48 hours of becoming aware of a personal data breach." },
        { title: "Support access", body: "Glomac staff access a workspace only when the customer grants time-limited access, and every action is logged." },
        { title: "End of service", body: "The customer can export all data. We delete it 90 days after the account ends, unless the law requires us to keep it." },
      ]}
    />
  );
}
