import "server-only";

/** Email templates (P1–P8). No email service is connected yet, so `sendEmail` only logs; these render the exact message that will go out. */
export type Brand = { name: string; initials?: string | null; email?: string | null; phone?: string | null; colors?: { primary?: string | null; accent?: string | null; highlight?: string | null } | null };
type Fact = [string, string];
type Body = { subject: string; heading: string; intro: string; facts?: Fact[]; highlight?: string; note?: string; button?: [string, string]; attachment?: string; footer: string };

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const safeColor = (c: string | null | undefined, d: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : d);
const safeUrl = (u: string) => (/^(https?:\/\/|\/)/.test(u) ? u : "#");

export const EMAIL_KINDS = ["invite", "payslip", "leave", "offer", "interview", "acceptance", "placement", "completion"] as const;
export type EmailKind = (typeof EMAIL_KINDS)[number];
export const EMAIL_LABEL: Record<EmailKind, string> = { invite: "Invitation to the app", payslip: "Payslip ready", leave: "Leave approved", offer: "Offer letter", interview: "Interview invitation", acceptance: "Internship acceptance", placement: "Supervisor: confirm placement", completion: "Certificate of completion" };

type D = Record<string, string>;
const work = (b: Brand) => `You’re getting this because you work at ${b.name}. Questions? Reply to this email${b.phone ? ` or call HR on ${b.phone}` : ""}.`;

export function compose(kind: EmailKind, b: Brand, d: D): Body {
  switch (kind) {
    case "invite": return { subject: `You’re invited to ${b.name}’s people app`, heading: `Welcome, ${d.first}`, intro: `${d.by} has invited you to ${b.name}’s people app as ${d.role}.`, note: `This link expires on ${d.expires}.`, button: ["Accept invitation", d.link!], footer: work(b) };
    case "payslip": return { subject: `Your ${d.month} payslip is ready`, heading: `Your ${d.month} payslip is ready`, intro: `Hi ${d.first}, your pay for ${d.month} has been sent to your bank.`, highlight: d.net, facts: [["Paid to", d.bank!], ["Pay date", d.date!], ["Period", d.period!]], button: ["View payslip", d.link!], footer: work(b) };
    case "leave": return { subject: `Leave approved: ${d.dates}`, heading: "Your leave is approved", intro: `Hi ${d.first}, ${d.by} approved your ${d.type} from ${d.dates} (${d.days} working days).`, note: d.left, button: ["See my leave", d.link!], footer: work(b) };
    case "offer": return { subject: `Your offer from ${b.name}`, heading: `Congratulations, ${d.first}`, intro: `We’re delighted to offer you the role of ${d.role}, starting ${d.start}, at ${d.pay} a month.`, note: `Please accept or decline by ${d.by}.`, attachment: `Offer letter — ${d.name}.pdf`, button: ["Review and accept offer", d.link!], footer: `Questions about your offer? Reply to this email${b.phone ? ` or call ${b.phone}` : ""}.` };
    case "interview": return { subject: `Interview for ${d.role}`, heading: "Interview invitation", intro: `Dear ${d.first}, thank you for applying to ${b.name}. We’d like to meet you for an interview.`, facts: [["When", d.when!], ["Where", d.where!], ["With", d.panel!], ["How long", d.length!]], button: ["Confirm I’ll attend", d.link!], footer: `You applied for a role at ${b.name}. Need to change the time? Reply to this email.` };
    case "acceptance": return { subject: `Your placement at ${b.name}`, heading: `You’ve got a placement, ${d.first}`, intro: `${b.name} is pleased to offer you a placement in ${d.department} from ${d.dates}${d.stipend ? `, with a stipend of ${d.stipend} a month` : ""}.`, note: `Your acceptance letter is attached. Please accept by ${d.by}.`, attachment: `Acceptance letter ${d.ref}.pdf`, button: ["Accept my placement", d.link!], footer: `You’re getting this because you applied for an internship at ${b.name}.` };
    case "placement": return { subject: `Please confirm: ${d.student}’s placement`, heading: "Please confirm a placement", intro: `Dear ${d.supervisor}, your student ${d.student}${d.matric ? ` (${d.matric})` : ""} has accepted a placement at ${b.name}, from ${d.dates}.`, note: "The same secure link lets you sign their weekly logbook during the programme. It only shows your own students.", button: ["Confirm placement", d.link!], footer: "You’re getting this because a student named you as their supervisor." };
    case "completion": return { subject: "Your certificate of completion", heading: `Congratulations, ${d.first}!`, intro: `You have completed your programme at ${b.name}, ${d.dates}. Your certificate is ready.`, note: `Anyone can check it is genuine on the verify page using number ${d.number}.`, button: ["View certificate", d.link!], footer: `You’re getting this because you were an intern at ${b.name}.` };
  }
}

/** Email-safe HTML: tables and inline styles only. Every value is escaped. */
export function renderEmail(kind: EmailKind, b: Brand, d: D) {
  const m = compose(kind, b, d);
  const navy = safeColor(b.colors?.primary, "#14213D"), accent = safeColor(b.colors?.accent, "#1F7A70"), gold = safeColor(b.colors?.highlight, "#E9B949");
  const facts = m.facts?.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;border:1px solid #e3e7ec;border-radius:10px">${m.facts.map(([k, v], i) => `<tr><td style="padding:10px 14px;color:#5b6576;font-size:13px;${i ? "border-top:1px solid #eef0f3;" : ""}">${esc(k)}</td><td style="padding:10px 14px;font-size:14px;font-weight:600;color:#1b2333;text-align:right;${i ? "border-top:1px solid #eef0f3;" : ""}">${esc(v)}</td></tr>`).join("")}</table>` : "";
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.subject)}</title></head>
<body style="margin:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#1b2333">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e3e7ec">
<tr><td style="background:${navy};padding:18px 24px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${gold};color:${navy};font-weight:800;font-size:13px;width:36px;height:36px;text-align:center;border-radius:8px">${esc((b.initials || b.name.slice(0, 2)).toUpperCase())}</td><td style="padding-left:12px;color:#ffffff;font-weight:700;font-size:15px">${esc(b.name)}</td></tr></table></td></tr>
<tr><td style="padding:28px 24px 8px">
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:${navy}">${esc(m.heading)}</h1>
<p style="margin:0 0 12px;font-size:15px;line-height:1.6">${esc(m.intro)}</p>
${m.highlight ? `<p style="margin:16px 0 4px;font-size:13px;color:#5b6576">Net pay</p><p style="margin:0;font-size:30px;font-weight:800;color:${navy}">${esc(m.highlight)}</p>` : ""}
${facts}
${m.note ? `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#3a4456">${esc(m.note)}</p>` : ""}
${m.attachment ? `<p style="margin:12px 0;padding:10px 14px;background:#f4f6f8;border-radius:8px;font-size:13px">Attached: ${esc(m.attachment)}</p>` : ""}
${m.button ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0 8px"><tr><td style="background:${accent};border-radius:10px"><a href="${esc(safeUrl(m.button[1]))}" style="display:inline-block;padding:13px 22px;color:#ffffff;font-weight:700;font-size:15px;text-decoration:none">${esc(m.button[0])}</a></td></tr></table>` : ""}
</td></tr>
<tr><td style="padding:16px 24px 22px;border-top:1px solid #eef0f3;font-size:12px;line-height:1.6;color:#7a8394">${esc(m.footer)} Sent by Workforce Suite.</td></tr>
</table></td></tr></table></body></html>`;
  const text = [m.heading, "", m.intro, ...(m.highlight ? [`Net pay: ${m.highlight}`] : []), ...(m.facts ?? []).map(([k, v]) => `${k}: ${v}`), ...(m.note ? ["", m.note] : []), ...(m.button ? ["", `${m.button[0]}: ${m.button[1]}`] : []), "", m.footer].join("\n");
  return { subject: m.subject, from: `${b.name} <${b.email || "hr@workforcesuite.ng"}> via Workforce Suite`, html, text };
}

/** Send an email. No provider is connected yet, so this logs the message; connect one (e.g. SMTP or a mail API) here. */
export async function sendEmail(to: string, kind: EmailKind, b: Brand, d: D) {
  const m = renderEmail(kind, b, d);
  console.info(`[email:${kind}] to ${to} · ${m.subject}\n${m.text}`);
  return { sent: false as const, ...m };
}
