// apps/hr/app/api/attendance-photo/route.ts
import { AttendancePhoto, Company, connect, Employee, isValidId, oid, User } from "@workforce/db";
import { getSession } from "@/lib/session";

/**
 * A kiosk photo, for the attendance page: /api/attendance-photo?e=<employee id>&d=<YYYY-MM-DD>&k=in|out
 * Only the HR Officer and Company Owner, or the person's Line Manager, can see it. Never cached.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const e = u.searchParams.get("e") ?? "", d = u.searchParams.get("d") ?? "", k = u.searchParams.get("k") ?? "";
  if (!isValidId(e) || !/^\d{4}-\d{2}-\d{2}$/.test(d) || (k !== "in" && k !== "out")) return new Response("Bad request", { status: 400 });
  const s = await getSession();
  if (!s?.cid) return new Response("Not allowed", { status: 403 });
  await connect();
  const user = await User.findById(s.uid).select("role status sessionVersion employeeId companyId").lean();
  if (!user || user.status !== "active" || String(user.companyId) !== s.cid || (s.sv ?? 0) !== (user.sessionVersion ?? 0)) return new Response("Not allowed", { status: 403 });
  const emp = await Employee.findOne({ _id: oid(e), companyId: user.companyId }).select("managerId mentorId").lean();
  if (!emp) return new Response("Not found", { status: 404 });
  const company = await Company.findById(user.companyId).select("status").lean();
  if (!company || company.status === "suspended") return new Response("Not allowed", { status: 403 });
  const mine = user.role === "manager" && user.employeeId && [emp.managerId, emp.mentorId].some((x) => x && String(x) === String(user.employeeId));
  if (!(user.role === "owner" || user.role === "hr" || mine)) return new Response("Not allowed", { status: 403 });
  const photo = await AttendancePhoto.findOne({ companyId: user.companyId, employeeId: emp._id, date: d, kind: k }).select("jpeg").lean();
  if (!photo) return new Response("Not found", { status: 404 });
  /* A lean() read gives MongoDB's Binary type; its bytes are in .buffer. */
  const raw = photo.jpeg as unknown as Buffer | { buffer: Uint8Array };
  const bytes = Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer);
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" } });
}
