import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Terms of service" };

export default function Terms() {
  return (
    <LegalPage
      title="Terms of service"
      sections={[
        { title: "Who we are", body: "These terms are an agreement between Glomac (“we”) and the organisation that signs up (“you”) for Workforce Suite (“the service”)." },
        { title: "Your account", body: "The person who signs up confirms they may accept these terms for the organisation. You are responsible for who you invite and the roles you give them." },
        { title: "Plans, prices and payment", body: "Prices are per organisation, set by your plan and billed monthly or yearly in advance, plus VAT. If an invoice is more than 30 days overdue the service becomes read-only until it is paid; after 60 days we may suspend it. We give 30 days’ notice of price changes." },
        { title: "Staff limits", body: "If your billable staff go above your plan’s limit, we tell you and move you to the next plan at your next renewal. Nothing stops working in the meantime." },
        { title: "Your data", body: "You own the data you put into the service. We process it only to provide the service, as set out in the Data processing agreement. You can export it at any time." },
        { title: "Acceptable use", body: "Use the service lawfully. Don’t upload content you have no right to, try to break the service, or use it to send spam." },
        { title: "Availability and support", body: "We aim for the service to be available at all times, apart from planned maintenance we announce in advance. Support is by email, phone and WhatsApp during Lagos business hours." },
        { title: "Ending the agreement", body: "You can cancel at any time from Plan and billing. We keep your data for 90 days so you can export it, then delete it." },
      ]}
    />
  );
}
