"use server";

import { Employee, Project } from "@workforce/db";
import { date, done, fail, log, mutCtx, num, str, strs } from "@/lib/actions";
import { idOrNull } from "@/lib/data";

const EDIT = ["owner", "hr", "manager"] as const;
const STATUS = ["planning", "active", "on_hold", "done"] as const;

/** Add or change a project (I4/I5). */
export async function saveProject(fd: FormData) {
  const ctx = await mutCtx([...EDIT]);
  const id = idOrNull(str(fd, "id"));
  const back = id ? `/projects/${id}/edit` : "/projects/new";
  const name = str(fd, "name").slice(0, 100);
  if (!name) fail(back, "Give the project a name.");
  const start = date(fd, "start"), end = date(fd, "end");
  if (start && end && end < start) fail(back, "The end date is before the start date.");
  const owner = idOrNull(str(fd, "ownerId"));
  if (owner && !(await Employee.exists({ _id: owner, companyId: ctx.company._id }))) fail(back, "Choose an owner from your staff.");
  const milestones = str(fd, "milestones").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 20).map((l) => {
    const [title, when, flag] = l.split("|").map((x) => x.trim());
    const due = when ? new Date(when) : undefined;
    return { title: title!.slice(0, 100), due: due && !Number.isNaN(due.getTime()) ? due : undefined, done: /^(done|yes|x)$/i.test(flag ?? "") };
  });
  const data = {
    name, client: str(fd, "client").slice(0, 80), description: str(fd, "description").slice(0, 1000), status: STATUS.find((x) => x === str(fd, "status")) ?? "active",
    departments: strs(fd, "departments").slice(0, 6), ownerId: owner ?? undefined, start, end,
    progress: Math.max(0, Math.min(100, num(fd, "progress"))), budget: Math.max(0, num(fd, "budget")), spent: Math.max(0, num(fd, "spent")), milestones,
  };
  let pid = id;
  if (id) {
    const r = await Project.updateOne({ _id: id, companyId: ctx.company._id }, { $set: data });
    if (!r.matchedCount) fail("/projects", "That project wasn’t found.");
  } else pid = (await Project.create({ ...data, companyId: ctx.company._id, members: owner ? [{ employeeId: owner, role: "Project lead", percent: 20, start, end }] : [] }))._id;
  await log(ctx, id ? "Changed project" : "Created project", name);
  done(`/projects/${pid}`, id ? "Project saved." : "Project created. Add the people working on it.");
}

/** Add someone to a project, or change their role and time. */
export async function setMember(fd: FormData) {
  const ctx = await mutCtx([...EDIT]);
  const id = idOrNull(str(fd, "id")), eid = idOrNull(str(fd, "employeeId"));
  const back = `/projects/${id}`;
  if (!id || !eid || !(await Employee.exists({ _id: eid, companyId: ctx.company._id }))) fail(back, "Choose a person.");
  const p = await Project.findOne({ _id: id, companyId: ctx.company._id });
  if (!p) fail("/projects", "That project wasn’t found.");
  const percent = Math.max(5, Math.min(100, num(fd, "percent") || 20));
  const m = { employeeId: eid, role: str(fd, "role").slice(0, 60) || "Team member", percent, start: date(fd, "start") ?? p.start ?? undefined, end: date(fd, "end") ?? p.end ?? undefined };
  const i = p.members.findIndex((x) => String(x.employeeId) === String(eid));
  if (i >= 0) p.members.splice(i, 1, m as never); else p.members.push(m as never);
  await p.save();
  done(back, i >= 0 ? "Assignment updated." : "Added to the project.");
}

export async function removeMember(fd: FormData) {
  const ctx = await mutCtx([...EDIT]);
  const id = idOrNull(str(fd, "id"));
  await Project.updateOne({ _id: id, companyId: ctx.company._id }, { $pull: { members: { employeeId: idOrNull(str(fd, "employeeId")) } } });
  done(`/projects/${id}`, "Removed from the project.");
}

export async function toggleMilestone(fd: FormData) {
  const ctx = await mutCtx([...EDIT]);
  const id = idOrNull(str(fd, "id"));
  const p = await Project.findOne({ _id: id, companyId: ctx.company._id });
  const m = p?.milestones[Number(str(fd, "i"))];
  if (!p || !m) fail("/projects", "Milestone not found.");
  m.done = !m.done;
  await p.save();
  done(`/projects/${id}`, m.done ? "Milestone ticked off." : "Milestone reopened.");
}

export async function deleteProject(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const p = await Project.findOneAndDelete({ _id: idOrNull(str(fd, "id")), companyId: ctx.company._id });
  await log(ctx, "Deleted project", p?.name ?? "");
  done("/projects", "Project deleted.");
}
