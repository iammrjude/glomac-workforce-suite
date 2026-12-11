import { apiUser, csv, forbidden } from "@/lib/api";
import { seatText } from "@/lib/data";
import { usageData } from "@/lib/usage";

/** Usage by company for the last 30 days, as a CSV. */
export async function GET() {
  if (!(await apiUser("usage"))) return forbidden();
  const { usage } = await usageData();
  return csv("usage-last-30-days", ["Company", "Plan", "People", "Seats", "Active users (30 days)", "Active users %", "Sign-ins (30 days)", "Use", "Storage (MB)"],
    usage.map((r) => [r.name, r.planName, r.people, seatText(r.seats), r.users, Math.round(r.share), r.signIns, r.level, r.storageMB]));
}
