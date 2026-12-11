import { apiUser, csv, forbidden } from "@/lib/api";
import { byValue, clientRows, STATUS_LABEL } from "@/lib/data";

/** All client companies as a CSV. */
export async function GET() {
  if (!(await apiUser("companies"))) return forbidden();
  const rows = (await clientRows()).sort(byValue);
  return csv("client-companies", ["Company", "Owner", "Owner email", "State", "Plan", "People", "Seats", "Monthly fee (₦, before VAT)", "Status", "Overdue (₦)", "Client since"],
    rows.map((r) => [r.name, r.owner, r.ownerEmail, r.state, r.planName, r.people, r.seats, r.monthly, STATUS_LABEL[r.status][0], r.overdue || "", r.since]));
}
