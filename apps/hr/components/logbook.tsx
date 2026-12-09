import Link from "next/link";
import { Check, Clock } from "lucide-react";
import { Logbook, type EmployeeDoc } from "@workforce/db";
import { Avatar, Badge, Card, cn } from "@/components/ui";
import { dlong, dshort } from "@/lib/time";
import { weekOf } from "@/lib/data";


/** I2: one week of an intern's logbook with its sign-offs. Used by the intern, mentor, HR and the school. */
export async function LogbookWeek({ e, week, base, mentorName, children }: { e: Pick<EmployeeDoc, "_id" | "name" | "startDate" | "supervisor">; week: number; base: string; mentorName?: string; children?: React.ReactNode }) {
  const books = await Logbook.find({ employeeId: e._id }).sort({ week: 1 }).lean();
  const now = Math.max(1, weekOf(e.startDate));
  const weeks = [...new Set([...books.map((b) => b.week), now])].sort((a, b) => a - b).slice(-8);
  const book = books.find((b) => b.week === week);
  const hours = (book?.days ?? []).reduce((a, d) => a + (d.hours ?? 0), 0);
  const ws = book?.weekStart ?? (e.startDate ? new Date(new Date(e.startDate).getTime() + (week - 1) * 7 * 864e5) : null);
  const step = (ok: boolean, who: string, role: string, when: string) => (
    <li className="flex items-center gap-3"><Avatar name={who} size={32} /><span className="min-w-0 flex-1"><b className="block text-[14px]">{who}</b><span className="text-[12.5px] text-muted">{role}</span></span><span className="text-right text-[12.5px]">{ok ? <Badge tone="teal"><Check size={12} aria-hidden />Signed</Badge> : <Badge tone="gray"><Clock size={12} aria-hidden />Waiting</Badge>}<span className="mt-0.5 block text-muted">{when}</span></span></li>
  );
  return (
    <>
      <nav aria-label="Weeks" className="flex flex-wrap gap-1.5">
        {weeks.map((w) => { const b = books.find((x) => x.week === w); return <Link key={w} href={`${base}${base.includes("?") ? "&" : "?"}week=${w}`} scroll={false} aria-current={w === week ? "page" : undefined} className={cn("chip", w === week && "on")}>W{w}{b?.mentorSignedAt ? " ✓" : ""}</Link>; })}
      </nav>
      <p className="text-[14px] font-semibold">Week {week}{ws ? ` · ${dshort(ws)} – ${dshort(new Date(new Date(ws).getTime() + 4 * 864e5))}` : ""} · {hours} hours</p>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card title="Daily entries" action={<span className="text-[13px] font-semibold">{hours} hours</span>}>
          {book?.days?.length ? (
            <ul className="list">
              {book.days.map((d, i) => <li key={i} className="items-start!"><b className="w-24 flex-none text-[13px]">{d.date ? new Date(d.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos" }) : ""}</b><span className="min-w-0 flex-1 text-[14px]">{d.text}</span><b className="flex-none text-[13px] tabular-nums">{d.hours} h</b></li>)}
            </ul>
          ) : <p className="text-[14px] text-muted">No entries for this week yet.</p>}
          {book?.mentorComment ? <div className="mt-4 rounded-[10px] bg-surface p-3 text-[13.5px]"><b className="block text-[12.5px] text-muted">Mentor comment</b>{book.mentorComment}</div> : null}
          {book?.schoolComment ? <div className="mt-3 rounded-[10px] bg-surface p-3 text-[13.5px]"><b className="block text-[12.5px] text-muted">School supervisor comment</b>{book.schoolComment}</div> : null}
        </Card>
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Sign-offs">
            <ul className="flex flex-col gap-4">
              {step(!!book?.submittedAt, e.name, "Intern", book?.submittedAt ? `Sent ${dshort(book.submittedAt)}` : "Not sent")}
              {step(!!book?.mentorSignedAt, book?.mentorName ?? mentorName ?? "Mentor", "Mentor", book?.mentorSignedAt ? dlong(book.mentorSignedAt) : "")}
              {step(!!book?.schoolSignedAt, e.supervisor?.name ?? "School supervisor", "School supervisor", book?.schoolSignedAt ? dlong(book.schoolSignedAt) : "")}
            </ul>
          </Card>
          {children}
        </div>
      </div>
    </>
  );
}
