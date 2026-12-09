import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Certificate, Course } from "@workforce/db";
import { Badge, Bar, Card, LinkBtn, PageHead, Table } from "@/components/ui";
import { requireEmployee } from "@/lib/session";
import { dshort } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "My training" };

/** B6: courses assigned to me and my certificates. */
export default async function MyTrainingPage() {
  const ctx = await requireEmployee();
  const e = ctx.employee;
  const [courses, certs] = await Promise.all([
    Course.find({ companyId: ctx.company._id, "enrolled.employeeId": e._id }).sort({ date: 1 }).lean(),
    Certificate.find({ companyId: ctx.company._id, employeeId: e._id }).sort({ issuedAt: -1 }).lean(),
  ]);
  const mine = courses.map((c) => ({ c, me: c.enrolled.find((x) => String(x.employeeId) === String(e._id)) })).filter((x) => !["done", "completed"].includes(x.me?.status ?? ""));
  const pct = (s?: string | null) => (s === "done" || s === "completed" ? 100 : s === "in_progress" ? 50 : 0);
  return (
    <>
      <PageHead title="My training" sub="Courses assigned to you and your certificates" actions={<LinkBtn href="/training" icon={BookOpen}>Browse catalogue</LinkBtn>} />
      {mine.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {mine.map(({ c, me }) => {
            const late = c.date && new Date(c.date) < new Date();
            return (
              <article key={String(c._id)} className="card flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className={late ? "text-[12.5px] font-semibold text-coral" : "text-[12.5px] text-muted"}>{c.date ? `${late ? "Was due" : "Due"} ${dshort(c.date)}` : "No deadline"}</span><Badge tone={c.mandatory ? "coral" : "gray"}>{c.mandatory ? "Mandatory" : "Optional"}</Badge></div>
                <h3 className="text-[16px]">{c.title}</h3>
                <p className="text-[13px] text-muted">{[c.category, c.hours ? `${c.hours} h` : "", c.trainer].filter(Boolean).join(" · ")}</p>
                <div className="flex items-center gap-3"><Bar value={pct(me?.status)} className="flex-1" label={c.title} /><b className="text-[13px] tabular-nums">{pct(me?.status)}%</b></div>
                <Link href={`/training/${c._id}`} className="btn bs sm self-start">{me?.status === "in_progress" ? "Continue" : "Start"}</Link>
              </article>
            );
          })}
        </div>
      ) : <div className="card text-center text-[14px] text-muted">No courses assigned right now.</div>}
      <Card title="My certificates" pad={false}>
        <Table
          cols={[{ label: "Certificate" }, { label: "Number" }, { label: "Issued" }, { label: "" }]}
          rows={certs.map((x) => ({
            key: String(x._id), href: `/certificates/${x._id}`,
            cells: [<b key="t" className="font-semibold">{x.title}</b>, <code key="n" className="text-[13px]">{x.number}</code>, x.revoked ? <Badge key="r" tone="coral">Revoked</Badge> : dshort(x.issuedAt), <Link key="v" href={`/certificates/${x._id}`} className="btn bs sm">View</Link>],
            phone: { title: x.title, sub: `${x.number} · ${dshort(x.issuedAt)}` },
          }))}
          empty="Certificates from finished courses show here."
        />
      </Card>
    </>
  );
}
