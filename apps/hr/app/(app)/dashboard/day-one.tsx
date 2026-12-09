import Link from "next/link";
import { Check, ChevronRight, FileSpreadsheet, LifeBuoy } from "lucide-react";
import { Employee, PayrollRun, User } from "@workforce/db";
import { Card, LinkBtn, PageHead } from "@/components/ui";
import type { Ctx } from "@/lib/session";

/** Design O1: a brand-new workspace with a getting-started checklist. */
export async function DayOne({ ctx }: { ctx: Ctx }) {
  const cid = ctx.company._id;
  const [people, users, runs] = await Promise.all([
    Employee.countDocuments({ companyId: cid }),
    User.countDocuments({ companyId: cid }),
    PayrollRun.countDocuments({ companyId: cid }),
  ]);
  const steps: Array<[string, string, boolean, string]> = [
    ["Company details and logo", "Done during setup", ctx.company.setupStep >= 2 || ctx.company.setupDone, "/settings/company"],
    ["Add your staff types", "Who works for you", ctx.company.setupStep >= 4 || ctx.company.setupDone, "/settings/staff-types"],
    ["Bring in your people", "Import from Excel or add one by one", people > 1, "/people/import"],
    ["Set up leave policies and holidays", "5 minutes", false, "/settings/leave"],
    ["Invite managers and HR", "They’ll get a text and email", users > 1, "/settings/users/invite"],
    ["Run your first payroll", "When your people are in", runs > 0, "/payroll/new"],
  ];
  const doneCount = steps.filter((s) => s[2]).length;
  return (
    <>
      <PageHead title={`Welcome to ${ctx.company.name}`} sub="Your workspace is ready. Here’s how to get the most out of it." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card title={`Get started · ${doneCount} of ${steps.length} done`}>
          <ol className="list">
            {steps.map(([t, sub, isDone, href]) => (
              <li key={t}>
                <span className={`grid size-7 shrink-0 place-items-center rounded-full ${isDone ? "bg-teal text-white" : "border-[1.5px] border-[#c9ced6]"}`}>{isDone ? <Check size={15} strokeWidth={3} aria-hidden /> : null}</span>
                <Link href={href} className="flex min-w-0 flex-1 items-center gap-2 text-inherit no-underline">
                  <span className="min-w-0 flex-1"><b className={`block font-semibold ${isDone ? "text-muted line-through" : ""}`}>{t}</b><span className="text-[12.5px] text-muted">{isDone ? "Done" : sub}</span></span>
                  <ChevronRight size={16} className="text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ol>
        </Card>
        <div className="flex flex-col gap-5">
          <Card>
            <span className="mb-3 grid size-11 place-items-center rounded-xl bg-teal-50 text-teal"><FileSpreadsheet size={20} aria-hidden /></span>
            <h2>Bring everyone in at once</h2>
            <p className="mt-1.5 text-muted">Download our Excel template, fill it in and upload it. We check every row before importing.</p>
            <LinkBtn href="/people/import" variant="p" className="mt-4">Import staff</LinkBtn>
          </Card>
          <Card>
            <span className="mb-3 grid size-11 place-items-center rounded-xl bg-gold-50 text-gold-800"><LifeBuoy size={20} aria-hidden /></span>
            <h2>Need help?</h2>
            <p className="mt-1.5 text-muted">Book a free 30-minute setup call with our Lagos team.</p>
            <LinkBtn href={`${process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002"}/contact?topic=setup`} className="mt-4">Book a call</LinkBtn>
          </Card>
        </div>
      </div>
    </>
  );
}
