/** Links and contact details shared by the nav, footer and pages. */
export const APP_URL = process.env.NEXT_PUBLIC_WEB_URL ?? "http://localhost:3000";

export const CONTACT = {
  website: "www.glomac.example",
  email: "sales@glomac.example",
  phone: "+234 800 000 0000",
};

export const PRODUCT_LINKS = [
  { title: "Every kind of worker", text: "Full-time to casual, one system", href: "/features#workers" },
  { title: "Payroll that knows Nigeria", text: "PAYE, pension, NHF done for you", href: "/features#payroll" },
  { title: "Hiring in one place", text: "Careers page to offer letter", href: "/features#hiring" },
  { title: "Leave and attendance", text: "Phone, kiosk or location", href: "/features#leave" },
  { title: "Reviews and training", text: "Goals, courses, certificates", href: "/features#reviews" },
  { title: "Interns and SIWES logbooks", text: "Cohorts, mentors, sign-offs", href: "/features#interns" },
] as const;

export const RESOURCE_LINKS = [
  { title: "Help centre", text: "Guides and answers", href: "/help" },
  { title: "Security and data protection", text: "How we keep your data safe", href: "/security" },
  { title: "About Glomac", text: "Who builds Workforce Suite", href: "/about" },
  { title: "Verify a certificate", text: "Check a training or internship certificate", href: "/verify" },
] as const;
