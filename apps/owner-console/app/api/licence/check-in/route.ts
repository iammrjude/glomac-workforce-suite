import { connect, Licence, LicenceCheckin } from "@workforce/db";

/**
 * Self-hosted installs call this every 24 hours:
 *   POST /api/licence/check-in  { "key": "WS-ENT-…", "server": "delta-hr-01", "version": "2.4.1", "seatsUsed": 588, "standby": false }
 * The answer says whether the key is still good, its seat limit and expiry.
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return Response.json({ ok: false, error: "Send JSON." }, { status: 400 }); }
  const s = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const key = s(body.key, 60), server = s(body.server, 60).replace(/[^\w.-]/g, ""), version = s(body.version, 20);
  const seatsUsed = Math.max(0, Math.min(1e6, Math.floor(Number(body.seatsUsed) || 0)));
  if (!key || !server) return Response.json({ ok: false, error: "key and server are required." }, { status: 400 });
  await connect();
  const l = await Licence.findOne({ key });
  if (!l) return Response.json({ ok: false, error: "Unknown key." }, { status: 404 });
  if (l.hosting !== "self") return Response.json({ ok: false, error: "This key is for a cloud workspace." }, { status: 403 });
  const expired = !!l.expiresAt && l.expiresAt.getTime() < Date.now();
  const valid = (l.status === "active" || l.status === "trial") && !expired;
  const known = await LicenceCheckin.exists({ licenceId: l._id, server });
  if (!known && (await LicenceCheckin.countDocuments({ licenceId: l._id })) >= Math.max(1, l.servers ?? 1)) {
    return Response.json({ ok: false, error: `This key allows ${l.servers} server${l.servers === 1 ? "" : "s"}.` }, { status: 409 });
  }
  await LicenceCheckin.updateOne({ licenceId: l._id, server }, { $set: { companyId: l.companyId, version, seatsUsed, standby: body.standby === true, at: new Date() } }, { upsert: true });
  return Response.json({ ok: valid, status: expired ? "expired" : l.status, seats: l.seats, overLimit: seatsUsed > (l.seats ?? 0), expiresAt: l.expiresAt, nextCheckInHours: 24 });
}
