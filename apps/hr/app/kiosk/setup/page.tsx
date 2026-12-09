import { Card, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { getKiosk } from "@/lib/kiosk";
import { requireRole } from "@/lib/session";
import { startKiosk } from "../actions";

export const instant = false;

/** HR: make this device a clock-in tablet. */
export default async function KioskSetup() {
  const ctx = await requireRole(["owner", "hr"]);
  const current = await getKiosk();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center gap-5 p-6">
      <PageHead title="Set up a clock-in tablet" sub={`For ${ctx.company.name}`} />
      <Card>
        <form action={startKiosk} className="flex flex-col gap-4">
          <div className="field"><label htmlFor="location">Who clocks in here</label><select id="location" name="location" className="inp" defaultValue={current?.location ?? ""}><option value="">Everyone, all locations</option>{(ctx.company.locations ?? []).map((l) => <option key={l}>{l}</option>)}</select><span className="hint">Staff whose location matches will be listed</span></div>
          <p className="text-[13.5px] text-muted">This device will stay a kiosk until HR removes it from Attendance. Staff clock in with their 4-digit PIN; nobody can open the rest of the app from the kiosk. You can sign out of your own account afterwards.</p>
          <Submit>Start the kiosk</Submit>
        </form>
      </Card>
    </div>
  );
}
