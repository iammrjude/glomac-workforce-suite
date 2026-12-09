import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Application, Company, connect, Employee } from "@workforce/db";
import { AuthFrame } from "@/components/auth-frame";
import { Submit, Toast } from "@/components/client";
import { naira } from "@/lib/data";
import { dlong, dshort } from "@/lib/time";
import { answerPlacement } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Your placement offer", robots: { index: false } };

async function Offer({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await connection();
  await connect();
  const a = token.length > 20 ? await Application.findOne({ "acceptance.token": token }).lean() : null;
  const company = a ? await Company.findById(a.companyId).select("name initials colors").lean() : null;
  if (!a?.acceptance || !company) return <AuthFrame><h1>This link isn’t valid</h1><p className="mt-2 text-[14px] text-muted">It may have expired. Ask HR for a new one.</p></AuthFrame>;
  const acc = a.acceptance;
  const mentor = acc.mentorId ? await Employee.findById(acc.mentorId).select("name").lean() : null;
  const answered = acc.acceptedAt || acc.declinedAt;
  return (
    <AuthFrame company={company}>
      <h1 className="text-[26px]!">{acc.acceptedAt ? "You’ve accepted your placement" : acc.declinedAt ? "You declined this placement" : "You’ve been offered a placement"}</h1>
      <p className="mt-1.5 text-[14px] text-muted">{company.name} would like you to join as an intern{acc.department ? ` in ${acc.department}` : ""}.</p>
      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-surface p-4 text-[14px]">
        {[["Department", acc.department ?? "—"], ["Mentor", mentor?.name ?? "—"], ["Dates", `${dshort(acc.start)} – ${dshort(acc.end)}`], ["Stipend", acc.stipend ? `${naira(acc.stipend)} a month` : "None"]].map(([k, v]) => <div key={k}><dt className="text-[12px] text-muted">{k}</dt><dd className="m-0 font-semibold">{v}</dd></div>)}
      </dl>
      {!answered ? (
        <form action={answerPlacement} className="mt-5 flex flex-col gap-4">
          <input type="hidden" name="token" value={token} />
          <label className="flex items-start gap-2.5 text-[14px]"><input type="checkbox" name="agree" className="mt-1 size-4 accent-teal" />I accept the placement and agree to keep a weekly logbook.{a.supervisor?.name ? ` My school supervisor, ${a.supervisor.name}, will be told.` : ""}</label>
          <div className="field"><label htmlFor="phone">Phone number</label><input id="phone" name="phone" type="tel" className="inp" defaultValue={a.phone ?? ""} /><span className="hint">For your sign-in code and reminders</span></div>
          <div className="flex gap-2.5"><Submit className="flex-1" name="answer" value="accept">Accept placement</Submit><Submit variant="s" name="answer" value="decline">Decline</Submit></div>
          {acc.sentAt ? <p className="text-[12.5px] text-muted">Please reply by {dlong(new Date(new Date(acc.sentAt).getTime() + 7 * 864e5))}.</p> : null}
        </form>
      ) : <p className="mt-5 text-[14px]">{acc.acceptedAt ? "HR will send your sign-in link before your first day. See you soon!" : "Thank you for letting us know."}</p>}
    </AuthFrame>
  );
}

export default function AcceptPage({ params }: PageProps<"/accept/[token]">) {
  return <><Suspense fallback={<AuthFrame><p className="text-[14px] text-muted">Loading…</p></AuthFrame>}><Offer params={params} /></Suspense><Suspense fallback={null}><Toast /></Suspense></>;
}
