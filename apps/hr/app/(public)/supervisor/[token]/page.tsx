// apps/hr/app/(public)/supervisor/[token]/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Lock } from "lucide-react";
import { Application, Company, connect, Employee, Logbook, supervisorLinkLive } from "@workforce/db";
import { Avatar, Badge, Card, cn } from "@/components/ui";
import { Submit, Toast } from "@/components/client";
import { naira } from "@/lib/data";
import { dlong, dshort } from "@/lib/time";
import { schoolConfirm, schoolFinal, schoolSignWeek } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Supervisor access", robots: { index: false } };

type Q = { student?: string; app?: string; final?: string; week?: string };

/** I3, J6 and K5: what a school supervisor sees from their secure link — only their own students. */
async function Desk({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Q> }) {
  const [{ token }, q] = await Promise.all([params, searchParams]);
  await connection();
  await connect();
  const found = token.length > 20 ? (await Employee.findOne({ "supervisor.token": token }).select("supervisor companyId endDate").lean()) ?? (await Application.findOne({ supervisorToken: token }).select("supervisor companyId endDate").lean()) : null;
  /* Links stop working 30 days after the programme ends; HR can send a fresh one. */
  const seed = found && supervisorLinkLive({ validUntil: "validUntil" in (found.supervisor ?? {}) ? (found.supervisor as { validUntil?: Date | null }).validUntil : null, endDate: found.endDate }) ? found : null;
  const email = seed?.supervisor?.email;
  if (!seed || !email) return <main className="grid min-h-screen place-items-center p-6"><div className="card max-w-md text-center"><h1>This link isn’t valid</h1><p className="mt-2 text-[14px] text-muted">It may have expired. Ask the company’s HR team for a new one.</p></div></main>;
  const company = await Company.findById(seed.companyId).select("name initials colors address").lean();
  const [students, apps] = await Promise.all([
    Employee.find({ companyId: seed.companyId, "supervisor.email": email }).sort({ name: 1 }).lean(),
    Application.find({ companyId: seed.companyId, "supervisor.email": email, "acceptance.acceptedAt": { $ne: null }, schoolConfirmedAt: null }).lean(),
  ]);
  const books = await Logbook.find({ employeeId: { $in: students.map((s) => s._id) } }).sort({ week: 1 }).lean();
  const waiting = (id: unknown) => books.filter((b) => String(b.employeeId) === String(id) && b.mentorSignedAt && !b.schoolSignedAt);
  const finalDue = (e: (typeof students)[number]) => e.forms?.some((f) => !f.uploaded && f.companySignedAt && !f.schoolSignedAt);
  const app = apps.find((a) => String(a._id) === q.app) ?? (!q.student && !q.final ? apps[0] : undefined);
  const sel = app ? undefined : students.find((s) => String(s._id) === (q.student ?? q.final)) ?? students.find((s) => waiting(s._id).length || finalDue(s)) ?? students[0];
  const mode = app ? "confirm" : sel && (q.final === String(sel._id) || (!waiting(sel._id).length && finalDue(sel))) ? "final" : "logbook";
  const pend = sel ? waiting(sel._id) : [];
  const book = sel ? (books.find((b) => String(b.employeeId) === String(sel._id) && String(b.week) === q.week) ?? pend[0] ?? [...books].reverse().find((b) => String(b.employeeId) === String(sel._id))) : undefined;
  const mentor = (sel?.mentorId ?? app?.acceptance?.mentorId) ? await Employee.findById(sel?.mentorId ?? app?.acceptance?.mentorId).select("name jobTitle").lean() : null;
  const who = seed.supervisor?.name || email;
  const base = `/supervisor/${token}`;
  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <span className="grid size-9 place-items-center rounded-[9px] font-display text-[13px] font-extrabold" style={{ background: company?.colors?.highlight ?? "#E9B949", color: company?.colors?.primary ?? "#14213D" }}>{company?.initials}</span>
          <div className="min-w-0 flex-1"><b className="block font-display text-[15px] text-navy">{company?.name} · Supervisor access</b><span className="text-[12.5px] text-muted">Signed in as {who} · sees only their own students</span></div>
          <span className="flex items-center gap-1.5 text-[12.5px] text-muted"><Lock size={13} aria-hidden />Secure link</span>
        </div>
      </header>
      <main className="mx-auto grid max-w-6xl items-start gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="flex flex-col gap-3">
          <h2 className="text-[15px]">Your students at {company?.name.split(" ")[0]}</h2>
          <ul className="card p-1.5!">
            {apps.map((a) => <li key={String(a._id)}><Link href={`${base}?app=${a._id}`} className={cn("flex items-center gap-2.5 rounded-lg p-2.5 text-inherit no-underline hover:bg-surface", app && String(app._id) === String(a._id) && "bg-teal-50")}><Avatar name={a.name} size={32} /><span className="min-w-0"><b className="block truncate text-[13.5px]">{a.name}</b><span className="text-[12px] text-gold-800">Placement to confirm</span></span></Link></li>)}
            {students.map((s) => { const w = waiting(s._id); return <li key={String(s._id)}><Link href={`${base}?student=${s._id}`} className={cn("flex items-center gap-2.5 rounded-lg p-2.5 text-inherit no-underline hover:bg-surface", !app && sel && String(sel._id) === String(s._id) && "bg-teal-50")}><Avatar name={s.name} size={32} /><span className="min-w-0"><b className="block truncate text-[13.5px]">{s.name}</b><span className={cn("text-[12px]", w.length || finalDue(s) ? "text-gold-800" : "text-muted")}>{finalDue(s) ? "Final sign-off waiting" : w.length ? `Week${w.length > 1 ? "s" : ""} ${w.map((b) => b.week).join(", ")} waiting for you` : "Up to date"}</span></span></Link></li>; })}
          </ul>
          <p className="text-[12.5px] text-muted">Your sign-off is recorded with the date and your IP address.</p>
        </aside>
        <section className="flex min-w-0 flex-col gap-4">
          {mode === "confirm" && app ? (
            <Card title={`Confirm placement · ${app.name}`} sub={[app.course, app.level, app.matricNo ? `Matric no. ${app.matricNo}` : ""].filter(Boolean).join(" · ")}>
              <dl className="kv">{[["Company", `${company?.name}${company?.address ? `, ${company.address}` : ""}`], ["Department", app.acceptance?.department ?? "—"], ["Dates", `${dlong(app.acceptance?.start)} – ${dlong(app.acceptance?.end)}`], ["Industry-based supervisor", mentor ? `${mentor.name}, ${mentor.jobTitle}` : "—"], ["Stipend", app.acceptance?.stipend ? `${naira(app.acceptance.stipend)} a month` : "None"], ["Student accepted", dshort(app.acceptance?.acceptedAt)]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              <form action={schoolConfirm} className="mt-5 flex flex-col gap-3"><input type="hidden" name="token" value={token} /><input type="hidden" name="app" value={String(app._id)} /><div className="field"><label htmlFor="note">Note to {company?.name.split(" ")[0]} (optional)</label><textarea id="note" name="note" rows={3} className="inp" /></div><Submit className="self-end">Confirm placement</Submit></form>
            </Card>
          ) : mode === "final" && sel ? (
            <Card title={`Final sign-off · ${sel.name}`} sub={`${[sel.course, sel.school].filter(Boolean).join(" · ")} · ${dshort(sel.startDate)} – ${dshort(sel.endDate)}`}>
              <dl className="kv">{[["Logbook weeks signed", `${books.filter((b) => String(b.employeeId) === String(sel._id) && b.mentorSignedAt).length}`], ["Mentor’s final rating", sel.evaluation?.overall ? `${sel.evaluation.overall} / 5` : "—"]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              {sel.evaluation?.ratings ? <ul className="list mt-4">{Object.entries(sel.evaluation.ratings as unknown as Record<string, number>).map(([k, v]) => <li key={k} className="justify-between text-[14px]"><span>{k}</span><b>{v}</b></li>)}</ul> : null}
              <ul className="list mt-4">{(sel.forms ?? []).map((f, i) => <li key={i} className="justify-between text-[14px]"><span>{f.name}</span>{f.uploaded || f.schoolSignedAt ? <Badge tone="teal">Done</Badge> : f.companySignedAt ? <Badge tone="gold">Needs your signature</Badge> : <Badge tone="gray">Company to sign first</Badge>}</li>)}</ul>
              {finalDue(sel) ? <form action={schoolFinal} className="mt-5 flex flex-col gap-3"><input type="hidden" name="token" value={token} /><input type="hidden" name="student" value={String(sel._id)} /><div className="field"><label htmlFor="name">Sign by typing your name</label><input id="name" name="name" required className="inp" defaultValue={seed.supervisor?.name ?? ""} /></div><Submit className="self-end">Sign final forms</Submit></form> : <p className="mt-4 text-[14px] text-muted">Nothing waiting for you here.</p>}
            </Card>
          ) : sel && book ? (
            <Card title={`${sel.name} · Week ${book.week}`} sub={`${book.weekStart ? `${dshort(book.weekStart)} · ` : ""}${sel.department} · ${book.days.reduce((a, d) => a + (d.hours ?? 0), 0)} hours${book.mentorSignedAt ? ` · mentor ${book.mentorName} signed ${dshort(book.mentorSignedAt)}` : ""}`}>
              <ul className="list">{book.days.map((d, i) => <li key={i} className="items-start!"><b className="w-24 flex-none text-[13px]">{d.date ? new Date(d.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : ""}</b><span className="flex-1 text-[14px]">{d.text}</span><b className="text-[13px]">{d.hours} h</b></li>)}</ul>
              {book.mentorComment ? <div className="mt-4 rounded-[10px] bg-surface p-3 text-[13.5px]"><b className="block text-[12.5px] text-muted">Mentor comment</b>{book.mentorComment}</div> : null}
              {book.mentorSignedAt && !book.schoolSignedAt ? (
                <form action={schoolSignWeek} className="mt-5 flex flex-col gap-3">
                  <input type="hidden" name="token" value={token} /><input type="hidden" name="id" value={String(book._id)} /><input type="hidden" name="student" value={String(sel._id)} />
                  <div className="field"><label htmlFor="comment">Your comment</label><textarea id="comment" name="comment" rows={3} className="inp" /></div>
                  <div className="flex flex-wrap justify-end gap-2.5"><Submit variant="s" name="intent" value="changes">Ask for changes</Submit><Submit name="intent" value="sign">Sign week {book.week}</Submit></div>
                </form>
              ) : <p className="mt-4 text-[14px] text-muted">{book.schoolSignedAt ? `You signed this week on ${dlong(book.schoolSignedAt)}.` : "Waiting for the mentor to sign first."}</p>}
              {pend.length > 1 ? <p className="mt-3 text-[13px]">Also waiting: {pend.filter((b) => b.week !== book.week).map((b) => <Link key={b.week} href={`${base}?student=${sel._id}&week=${b.week}`} className="mr-2">Week {b.week}</Link>)}</p> : null}
            </Card>
          ) : <Card><p className="text-[14px] text-muted">Nothing waiting for you right now.</p></Card>}
        </section>
      </main>
      <p className="pb-6 text-center text-[12px] text-muted">Powered by Workforce Suite</p>
    </div>
  );
}

export default function SupervisorPage({ params, searchParams }: PageProps<"/supervisor/[token]">) {
  return <><Suspense fallback={<p className="p-6 text-[14px] text-muted">Loading…</p>}><Desk params={params} searchParams={searchParams as Promise<Q>} /></Suspense><Suspense fallback={null}><Toast /></Suspense></>;
}
