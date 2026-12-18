// apps/website/app/(marketing)/privacy/page.tsx
import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Privacy notice" };

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy notice"
      sections={[
        { title: "What this covers", body: "How Glomac handles personal data on our website and when you contact us. Data inside a customer’s workspace is controlled by that customer and covered by the Data processing agreement." },
        { title: "What we collect", body: "Your name, work email, phone, company and message when you sign up, book a demo or ask for help; and basic usage data such as pages visited." },
        { title: "Why we use it", body: "To set up your account, reply to you, bill your company, keep the service secure and improve it. We never sell personal data." },
        { title: "Who we share it with", body: "Service providers who help us run the business — hosting, email and payments (Paystack) — under contracts that protect your data." },
        { title: "How long we keep it", body: "For as long as your company is a customer, then for the periods the law requires for tax and accounting records." },
        { title: "Your rights", body: "Under the Nigeria Data Protection Act 2023 you can ask to see, correct, move or delete your data, and complain to the Nigeria Data Protection Commission." },
        { title: "Contact", body: "Email sales@glomac.example. Our data protection officer details will be added here." },
      ]}
    />
  );
}
