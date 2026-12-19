// apps/hr/components/shell/app-shell.tsx
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Bell, Clock, Lock, LogOut, Search } from "lucide-react";
import { Conversation, Invoice, LeaveRequest, Message, Notification, payrollStatusesFor, PayrollRun, Task } from "@workforce/db";
import { payrollActor } from "@/lib/payroll-actor";
import { homeFor } from "@/lib/session";
import { initials } from "@workforce/ui";
import { navFor, tabsFor } from "@/lib/nav";
import { ROLE_LABEL, type Ctx } from "@/lib/session";
import { naira, nowMs } from "@/lib/data";
import { BottomTabs, MobileMenu, SideNav, type Counts } from "./nav-client";

async function countsFor(ctx: Ctx): Promise<Counts> {
  const cid = ctx.company._id;
  const eid = ctx.employee?._id;
  const [leave, payroll, tasks, notes, convos] = await Promise.all([
    ctx.role === "owner" || ctx.role === "hr"
      ? LeaveRequest.countDocuments({ companyId: cid, status: "pending" })
      : ctx.role === "manager" && eid
        ? LeaveRequest.countDocuments({ companyId: cid, status: "pending" }) // filtered to the team on the approvals page
        : Promise.resolve(0),
    /* Payroll runs waiting for this person (Company Owner, deputies, HR Officer, Finance Officer): see payroll-rules.ts */
    ctx.role === "auditor" ? Promise.resolve(0)
      : payrollActor(ctx).then((a) => { const st = payrollStatusesFor(a); return st.length ? PayrollRun.countDocuments({ companyId: cid, status: { $in: st }, headcount: { $gt: 0 } }) : 0; }),
    eid ? Task.countDocuments({ companyId: cid, employeeId: eid, done: false }) : Promise.resolve(0),
    eid ? Notification.countDocuments({ companyId: cid, employeeId: eid, read: false }) : Promise.resolve(0),
    eid ? Conversation.find({ companyId: cid, participants: eid }).select("_id").lean() : Promise.resolve([]),
  ]);
  const messages = eid && convos.length
    ? await Message.countDocuments({ conversationId: { $in: convos.map((c) => c._id) }, senderId: { $ne: eid }, readBy: { $ne: eid } })
    : 0;
  return { approvals: leave + payroll, tasks, notifications: notes, messages };
}

function TrialBanner({ ctx }: { ctx: Ctx }) {
  const c = ctx.company;
  if (c.status !== "trial" || !c.trialEndsAt || !(ctx.role === "owner" || ctx.role === "hr")) return null;
  const days = Math.ceil((new Date(c.trialEndsAt).getTime() - nowMs()) / 864e5);
  if (days > 7) return null;
  const when = new Date(c.trialEndsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Lagos" });
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-[14px] bg-navy px-5 py-4 text-white">
      <Clock size={20} className="text-gold" aria-hidden />
      <div className="min-w-0 flex-1">
        <b className="block text-[15px]">{days <= 0 ? "Your free trial has ended" : `Your free trial ends in ${days} day${days === 1 ? "" : "s"}`}</b>
        <span className="text-[13px] text-[#c9d2e3]">On {when} your workspace moves to the Small plan unless you choose another. Nothing is lost either way.</span>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <Link href="/settings/billing" className="btn border-white/40 bg-transparent text-white hover:bg-white/10">Compare plans</Link>
        <Link href="/billing/checkout" className="btn bg">Choose a plan</Link>
      </div>
    </div>
  );
}

async function ReadOnlyBanner({ ctx }: { ctx: Ctx }) {
  if (ctx.company.status !== "read_only" && ctx.company.status !== "suspended") return null;
  const byConsole = ctx.company.status === "suspended" && ctx.company.lockReason === "console";
  // The oldest real overdue invoice (not a cancelled one, and not an optional plan request)
  const inv = byConsole ? null : await Invoice.findOne({ companyId: ctx.company._id, status: "overdue", void: { $ne: true }, kind: { $ne: "plan_change" } }).sort({ dueAt: 1 }).lean();
  const days = inv?.dueAt ? Math.max(1, Math.floor((nowMs() - new Date(inv.dueAt).getTime()) / 864e5)) : null;
  const amount = inv ? naira((inv.amount ?? 0) + (inv.vat ?? 0)) : null;
  const admin = ctx.role === "owner" || ctx.role === "hr";
  const title = ctx.company.status === "suspended" ? "Your workspace is suspended" : "Your workspace is read-only";
  const why = byConsole
    ? "Glomac has suspended this workspace. Contact Glomac support to talk about it. "
    : inv ? `Invoice ${inv.number} (${amount}) is ${days} day${days === 1 ? "" : "s"} overdue. `
    : "Your free trial has ended. Choose a plan to unlock everything. ";
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-[14px] border border-[#f1c7ba] bg-coral-50 px-5 py-4 text-[#a23f22]">
      <Lock size={20} aria-hidden />
      <div className="min-w-0 flex-1">
        <b className="block text-[15px]">{title}</b>
        <span className="text-[13px]">
          {why}
          Staff can still sign in, see payslips and clock in, but nothing can be changed{byConsole ? "." : " until it’s paid. Nothing has been deleted."}
        </span>
      </div>
      {admin ? (
        <div className="flex flex-wrap gap-2.5">
          {byConsole ? <Link href="/settings/support" className="btn bs">Contact Glomac support</Link>
            : inv ? <><Link href="/settings/billing" className="btn bs">Plan and billing</Link><Link href={`/settings/billing/invoices/${inv.number}`} className="btn bdanger">Pay {amount} now</Link></>
            : <Link href="/settings/billing" className="btn bdanger">Choose a plan</Link>}
        </div>
      ) : null}
    </div>
  );
}

/** The signed-in frame: sidebar, top bar, banners and (on phones) the menu and bottom tabs. */
export async function AppShell({ ctx, children }: { ctx: Ctx; children: ReactNode }) {
  const c = ctx.company;
  const groups = navFor(ctx.role, c.modules ?? []);
  const counts = await countsFor(ctx);
  const name = ctx.employee?.name ?? ctx.user.name;
  const title = ctx.role === "employee" || ctx.role === "intern" || ctx.role === "finance" || ctx.role === "manager"
    ? ctx.employee?.jobTitle || ROLE_LABEL[ctx.role]!
    : ctx.role === "owner" ? `${ctx.employee?.jobTitle ? `${ctx.employee.jobTitle} · ` : ""}Owner` : ROLE_LABEL[ctx.role]!;
  const brand = { "--brand": c.colors?.primary ?? "#14213d", "--brand-accent": c.colors?.accent ?? "#1f7a70", "--brand-highlight": c.colors?.highlight ?? "#e9b949" } as CSSProperties;
  const sub = c.isGlomac ? "People hub" : "HR workspace";

  return (
    <div style={brand} className="min-h-full bg-surface md:flex">
      {/* Sidebar: icons only on tablets, full on laptops and desktops */}
      <aside className="sticky top-0 hidden h-screen w-19 shrink-0 flex-col gap-3.5 overflow-y-auto bg-brand px-3 py-4.5 text-[#c9d2e3] md:flex xl:w-64 xl:px-3.5">
        <Link href={homeFor(ctx.role)} className="flex items-center justify-center gap-2.75 px-0 py-1 no-underline xl:justify-start xl:px-2">
          <span className="grid size-9.5 shrink-0 place-items-center rounded-[10px] bg-brand-highlight font-display text-[15px] font-extrabold text-brand">{c.initials}</span>
          <span className="hidden min-w-0 xl:block">
            <span className="block truncate font-display text-[15px] font-bold text-white">{c.name}</span>
            <span className="block text-xs text-[#8a96ad]">{sub}</span>
          </span>
        </Link>
        <SideNav groups={groups} counts={counts} />
        <div className="mt-auto flex flex-col gap-2 border-t border-white/10 pt-3">
          <form action="/sign-out" method="post">
            <button type="submit" title="Sign out" className="flex w-full items-center justify-center gap-3 rounded-[9px] px-3 py-1.75 text-sm font-medium text-[#c9d2e3] hover:bg-white/5 hover:text-white xl:justify-start">
              <LogOut size={18} strokeWidth={1.8} className="text-[#8a96ad]" aria-hidden /><span className="sr-only xl:not-sr-only">Sign out</span>
            </button>
          </form>
          <p className="hidden px-3 text-xs text-[#8a96ad] xl:block">Powered by Workforce Suite</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex min-h-15 items-center gap-3 border-b border-line bg-white px-4 py-2.5 md:min-h-16 md:gap-4 md:px-6 md:py-3 xl:px-8">
          <div className="md:hidden">
            <MobileMenu groups={groups} counts={counts} company={{ name: c.name, initials: c.initials }} person={{ name, title, initials: initials(name) }} />
          </div>
          <Link href={homeFor(ctx.role)} className="flex min-w-0 items-center gap-2.5 no-underline md:hidden">
            <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-brand-highlight font-display text-[13px] font-extrabold text-brand">{c.initials}</span>
            <b className="truncate font-display text-[15px] text-navy">{c.name}</b>
          </Link>
          <form action="/search" className="hidden h-10 max-w-105 flex-1 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-muted md:flex" role="search">
            <Search size={16} aria-hidden />
            <label htmlFor="global-search" className="sr-only">Search</label>
            <input id="global-search" name="q" placeholder="Search people, requests, documents" className="w-full border-0 bg-transparent text-sm text-ink outline-none" />
          </form>
          <div className="ml-auto flex items-center gap-3">
            <Link href="/notifications" aria-label={counts.notifications ? `Notifications, ${counts.notifications} unread` : "Notifications"} className="relative grid size-10 place-items-center rounded-[10px] border border-line bg-white text-[#3a4456]">
              <Bell size={18} strokeWidth={1.8} aria-hidden />
              {counts.notifications ? <span className="absolute right-2.25 top-2 size-2 rounded-full border-2 border-white bg-coral" aria-hidden /> : null}
            </Link>
            <Link href="/me/profile" className="hidden items-center gap-2.5 no-underline md:flex">
              <span className="grid size-9 place-items-center rounded-full bg-[#efe9f6] text-[12.5px] font-bold text-[#5b3f86]">{initials(name)}</span>
              <span className="hidden xl:block">
                <b className="block text-sm text-navy">{name}</b>
                <span className="block text-xs text-muted">{title}</span>
              </span>
            </Link>
          </div>
        </header>

        <main id="main" className="flex flex-col gap-5.5 px-4 pb-12 pt-5 md:px-6 md:pt-7 xl:px-8">
          <TrialBanner ctx={ctx} />
          <ReadOnlyBanner ctx={ctx} />
          {children}
        </main>
      </div>

      <BottomTabs items={tabsFor(ctx.role)} />
    </div>
  );
}
