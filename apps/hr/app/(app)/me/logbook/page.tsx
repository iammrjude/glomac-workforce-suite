import type { Metadata } from "next";
import { Send } from "lucide-react";
import { Employee, Logbook } from "@workforce/db";
import { LogbookWeek } from "@/components/logbook";
import { Card, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { sp, weekOf } from "@/lib/data";
import { requireEmployee } from "@/lib/session";
import { saveLogDay, submitWeek } from "../../interns/actions";

export const instant = false;
export const metadata: Metadata = { title: "My logbook" };

/** The intern's own logbook: add today's entry and send the week to the mentor. */
export default async function MyLogbookPage({ searchParams }: PageProps<"/me/logbook">) {
  const ctx = await requireEmployee();
  const e = ctx.employee;
  const now = Math.max(1, weekOf(e.startDate));
  const week = Number(sp((await searchParams).week)) || now;
  const book = await Logbook.findOne({ employeeId: e._id, week }).lean();
  const mentor = e.mentorId ? await Employee.findById(e.mentorId).select("name").lean() : null;
  const open = !book?.submittedAt;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <PageHead title="My logbook" sub={`Week ${now} of your programme${mentor ? ` · mentor ${mentor.name}` : ""}`} />
      <LogbookWeek e={e} week={week} base="/me/logbook" mentorName={mentor?.name}>
        {open && week <= now ? (
          <Card title="Add an entry">
            <form action={saveLogDay} className="flex flex-col gap-3">
              <div className="grid grid-cols-[1fr_90px] gap-3"><div className="field"><label htmlFor="day">Day</label><input id="day" name="day" type="date" required className="inp" defaultValue={today} max={today} /></div><div className="field"><label htmlFor="hours">Hours</label><input id="hours" name="hours" type="number" step="0.5" min={0} max={16} className="inp" defaultValue={8} /></div></div>
              <div className="field"><label htmlFor="text">What did you do?</label><textarea id="text" name="text" rows={4} required className="inp" placeholder="e.g. Built a lead tracker in Excel for the promo team" /></div>
              <Submit>Save entry</Submit>
            </form>
            {book?.days?.length ? <form action={submitWeek} className="mt-4 border-t border-line pt-4"><input type="hidden" name="week" value={week} /><Submit variant="n" icon={<Send size={16} aria-hidden />}>Send week {week} to {mentor?.name.split(" ")[0] ?? "mentor"}</Submit></form> : null}
          </Card>
        ) : null}
      </LogbookWeek>
    </>
  );
}
