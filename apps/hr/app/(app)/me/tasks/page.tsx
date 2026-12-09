import type { Metadata } from "next";
import { Check } from "lucide-react";
import { Task } from "@workforce/db";
import { Card, cn, PageHead, Tabs } from "@/components/ui";
import { sp } from "@/lib/data";
import { requireEmployee } from "@/lib/session";
import { dshort } from "@/lib/time";
import { toggleTask } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "My tasks" };

/** B8: my to-do list from onboarding, reviews and HR. */
export default async function MyTasksPage({ searchParams }: PageProps<"/me/tasks">) {
  const ctx = await requireEmployee();
  const show = sp((await searchParams).show) === "done" ? "done" : "todo";
  const all = await Task.find({ companyId: ctx.company._id, employeeId: ctx.employee._id }).sort({ done: 1, due: 1 }).lean();
  const todo = all.filter((t) => !t.done), done = all.filter((t) => t.done);
  const list = show === "done" ? done : todo;
  const back = show === "done" ? "/me/tasks?show=done" : "/me/tasks";
  return (
    <>
      <PageHead title="My tasks" sub={`${todo.length} to do · ${done.length} done`} />
      <Tabs items={[{ label: "To do", href: "/me/tasks", on: show === "todo", count: todo.length }, { label: "Done", href: "/me/tasks?show=done", on: show === "done", count: done.length }]} />
      <Card>
        {list.length ? (
          <ul className="list">
            {list.map((t) => (
              <li key={String(t._id)}>
                <form action={toggleTask} className="flex w-full items-center gap-3">
                  <input type="hidden" name="id" value={String(t._id)} /><input type="hidden" name="back" value={back} />
                  <button type="submit" aria-label={t.done ? `Mark “${t.title}” as not done` : `Mark “${t.title}” as done`} className={cn("grid size-6 flex-none place-items-center rounded-md border-2", t.done ? "border-teal bg-teal text-white" : "border-[#c3cad5] bg-white hover:border-teal")}>{t.done ? <Check size={14} aria-hidden /> : null}</button>
                  <span className="min-w-0 flex-1"><b className={cn("block text-[14px] font-semibold", t.done && "text-muted line-through")}>{t.title}</b><span className="text-[12.5px] text-muted">{[t.source, t.due ? `${t.done ? "Was due" : "Due"} ${dshort(t.due)}` : ""].filter(Boolean).join(" · ")}</span></span>
                </form>
              </li>
            ))}
          </ul>
        ) : <p className="text-center text-[14px] text-muted">{show === "done" ? "Nothing finished yet." : "Nothing to do right now."}</p>}
      </Card>
      <p className="text-[13px] text-muted">Tasks come from onboarding checklists, reviews and HR requests.</p>
    </>
  );
}
