// packages/email/src/templates.ts
/**
 * Every email the suite sends: the words (compose) and the email-safe HTML and plain text (renderEmail).
 * P1–P8 are the designed emails; the rest follow the same layout. Every value is escaped.
 */

export type Brand = { name: string; initials?: string | null; email?: string | null; phone?: string | null; colors?: { primary?: string | null; accent?: string | null; highlight?: string | null } | null };
type Fact = [string, string];
export type Body = { subject: string; heading: string; intro: string; facts?: Fact[]; highlight?: [string, string]; note?: string; button?: [string, string]; attachment?: string; code?: string; footer: string };

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const safeColor = (c: string | null | undefined, d: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : d);
const safeUrl = (u: string) => (/^(https?:\/\/|\/)/.test(u) ? u : "#");

/** The eight designed emails (P1–P8), shown under Settings → Emails in the HR app. */
export const EMAIL_KINDS = ["invite", "payslip", "leave", "offer", "interview", "acceptance", "placement", "completion"] as const;
export type EmailKind = (typeof EMAIL_KINDS)[number];
export const EMAIL_LABEL: Record<EmailKind, string> = { invite: "Invitation to the app", payslip: "Payslip ready", leave: "Leave approved", offer: "Offer letter", interview: "Interview invitation", acceptance: "Internship acceptance", placement: "Supervisor: confirm placement", completion: "Certificate of completion" };

/** Every kind of email, including account, billing and website emails. */
export const ALL_KINDS = [
  ...EMAIL_KINDS,
  // Sent in a company's name
  "leave_declined", "application", "school_update", "report", "reset", "code",
  // Sent in Workforce Suite's name
  "signup", "workspace", "demo", "console_invite", "invoice", "reminder", "receipt", "trial_ending", "trial_free", "read_only", "suspended", "licence", "support_reply",
] as const;
export type AnyKind = (typeof ALL_KINDS)[number];
export const isKind = (k: string): k is AnyKind => (ALL_KINDS as readonly string[]).includes(k);

export type D = Record<string, string | undefined>;
const work = (b: Brand) => `You’re getting this because you work at ${b.name}. Questions? Reply to this email${b.phone ? ` or call HR on ${b.phone}` : ""}.`;
const account = (b: Brand) => `You’re getting this because you have an account with ${b.name}. If you didn’t expect it, you can ignore it.`;
const billing = (b: Brand) => `You’re getting this because you are the owner of a ${b.name} workspace. Questions about billing? Reply to this email.`;
const btn = (label: string, link?: string): [string, string] | undefined => (link ? [label, link] : undefined);

export function compose(kind: AnyKind, b: Brand, values: D): Body {
  // A missing value shows as nothing rather than "undefined".
  const d: D = new Proxy(values, { get: (t, k) => (typeof k === "string" ? t[k] ?? "" : undefined) });
  switch (kind) {
    /* P1–P8 */
    case "invite": return { subject: `You’re invited to ${b.name}’s people app`, heading: `Welcome, ${d.first}`, intro: `${d.by} has invited you to ${b.name}’s people app as ${d.role}.`, note: `This link expires on ${d.expires}.`, button: btn("Accept invitation", d.link), footer: work(b) };
    case "payslip": return { subject: `Your ${d.month} payslip is ready`, heading: `Your ${d.month} payslip is ready`, intro: `Hi ${d.first}, your pay for ${d.month} has been sent to your bank.`, highlight: ["Net pay", d.net || ""], facts: [["Paid to", d.bank || "Your bank account"], ["Pay date", d.date || ""], ["Period", d.period || ""]], note: "For your privacy, the payslip itself is only in the app. Sign in to view or download it.", button: btn("View payslip", d.link), footer: work(b) };
    case "leave": return { subject: `Leave approved: ${d.dates}`, heading: "Your leave is approved", intro: `Hi ${d.first}, ${d.by} approved your ${d.type} from ${d.dates} (${d.days} working day${d.days === "1" ? "" : "s"}).`, note: d.left, button: btn("See my leave", d.link), footer: work(b) };
    case "offer": return { subject: `Your offer from ${b.name}`, heading: `Congratulations, ${d.first}`, intro: `We’re delighted to offer you the role of ${d.role}${d.start ? `, starting ${d.start}` : ""}, at ${d.pay} a month.`, note: `${d.by ? `Please let us know by ${d.by}` : "Please let us know soon"} whether you accept. Simply reply to this email${b.phone ? ` or call ${b.phone}` : ""}.`, button: btn("Review and accept offer", d.link), footer: `You applied for a role at ${b.name}. Questions about your offer? Reply to this email.` };
    case "interview": return { subject: `Interview for ${d.role}`, heading: "Interview invitation", intro: `Dear ${d.first}, thank you for applying to ${b.name}. We’d like to meet you for an interview.`, facts: [["When", d.when || ""], ["Where", d.where || ""], ...(d.panel ? [["With", d.panel] as Fact] : []), ["How long", d.length || "About 45 minutes"]], note: "Please reply to this email to confirm you’ll attend, or to ask for another time.", button: btn("Confirm I’ll attend", d.link), footer: `You applied for a role at ${b.name}. Need to change the time? Reply to this email.` };
    case "acceptance": return { subject: `Your placement at ${b.name}`, heading: `You’ve got a placement, ${d.first}`, intro: `${b.name} is pleased to offer you a placement in ${d.department} from ${d.dates}${d.stipend ? `, with a stipend of ${d.stipend} a month` : ""}.`, note: `Your acceptance letter (${d.ref}) is ready at the link below. Please accept${d.by ? ` by ${d.by}` : " soon"}.`, button: btn("Accept my placement", d.link), footer: `You’re getting this because you applied for an internship at ${b.name}.` };
    case "placement": return { subject: `Please confirm: ${d.student}’s placement`, heading: "Please confirm a placement", intro: `Dear ${d.supervisor || "Supervisor"}, your student ${d.student}${d.matric ? ` (${d.matric})` : ""} has accepted a placement at ${b.name}, from ${d.dates}.`, note: "The same secure link lets you sign their weekly logbook during the programme. It only shows your own students.", button: btn("Confirm placement", d.link), footer: "You’re getting this because a student named you as their supervisor." };
    case "completion": return { subject: "Your certificate of completion", heading: `Congratulations, ${d.first}!`, intro: `You have completed your programme at ${b.name}, ${d.dates}. Your certificate is ready.`, note: `Anyone can check it is genuine on the verify page using number ${d.number}.`, button: btn("View certificate", d.link), footer: `You’re getting this because you were an intern at ${b.name}.` };

    /* Company emails */
    case "leave_declined": return { subject: `Leave request not approved: ${d.dates}`, heading: "Your leave request wasn’t approved", intro: `Hi ${d.first}, ${d.by} did not approve your ${d.type} for ${d.dates}.`, note: d.comment ? `Their comment: “${d.comment}”` : "Speak to your manager or HR if you’d like to talk about it.", button: btn("See my leave", d.link), footer: work(b) };
    case "application": return { subject: `We’ve received your application${d.role ? ` for ${d.role}` : ""}`, heading: `Thank you, ${d.first}`, intro: `We’ve received your ${d.internship ? "internship " : ""}application${d.role ? ` for ${d.role}` : ""} at ${b.name}.`, note: "We read every application. If you are shortlisted, we’ll contact you by email. There’s no need to apply again.", footer: `You’re getting this because you applied on ${b.name}’s careers page.` };
    case "school_update": return { subject: `${d.what || "Placement update"}${d.student ? `: ${d.student}` : ""}`, heading: d.what || "An update on your student", intro: `Dear ${d.supervisor || "Supervisor"}, there is an update on ${d.student}’s placement at ${b.name}: ${d.detail || d.what}.`, note: "Your secure link only shows your own students.", button: btn("Open my students", d.link), footer: "You’re getting this because a student named you as their supervisor." };
    case "report": return { subject: `Report ready: ${d.name}`, heading: `${d.name} is ready`, intro: `Hi ${d.first}, your ${d.often} report “${d.name}” is ready for ${d.date}.`, note: "For your staff’s privacy, the figures are not in this email. Sign in to view or download them.", button: btn("Open the report", d.link), footer: `You’re getting this because someone at ${b.name} scheduled this report for you. HR can change who gets it in Reports.` };
    case "reset": return { subject: "Reset your password", heading: "Reset your password", intro: `Hi ${d.first}, someone (hopefully you) asked to reset the password for ${d.email}.`, note: "The link works for one hour. If you didn’t ask, ignore this email; your password stays the same.", button: btn("Choose a new password", d.link), footer: account(b) };
    case "code": return { subject: `Your sign-in code: ${d.code}`, heading: "Your sign-in code", intro: `Hi ${d.first}, use this code to sign in. It works for 10 minutes.`, code: d.code, note: "Never share this code. Nobody from HR or Workforce Suite will ask for it.", footer: account(b) };

    /* Workforce Suite emails */
    case "signup": return { subject: `Confirm your email to set up ${d.company}`, heading: `Welcome, ${d.first}`, intro: `Thanks for choosing ${b.name}. Confirm your email to start setting up ${d.company}’s workspace.`, note: "The link works for 24 hours.", button: btn("Confirm email and set up", d.link), footer: `You’re getting this because someone signed up for ${b.name} with this email. If it wasn’t you, ignore this email.` };
    case "workspace": return { subject: `Your ${b.name} workspace for ${d.company} is ready`, heading: `Welcome, ${d.first}`, intro: `${d.by ? `${d.by} at Glomac` : "Glomac"} has set up ${d.company}’s ${b.name} workspace for you. Choose a password to start.`, note: "The link works for 7 days.", button: btn("Set my password", d.link), footer: account(b) };
    case "demo": return { subject: `Your ${b.name} demo: ${d.when}`, heading: `See you soon, ${d.first}`, intro: `Your demo with the ${b.name} team is booked for ${d.when} (Lagos time). It takes about 30 minutes.`, facts: [["When", d.when || ""], ["Where", d.link ? "Video call (link below)" : "Video call"]], note: d.link ? "A calendar invite is attached. Need another time? Reply to this email." : "A calendar invite is attached. We’ll send the video link before the call. Need another time? Reply to this email.", button: btn("Join the call", d.link), footer: `You’re getting this because you booked a demo on the ${b.name} website.` };
    case "console_invite": return { subject: "You’re invited to the Glomac owner console", heading: `Welcome, ${d.first}`, intro: `${d.by} has invited you to the Glomac owner console as ${d.role}.`, note: "The link works for 7 days.", button: btn("Accept invitation", d.link), footer: "You’re getting this because a Glomac console owner invited you." };
    case "invoice": return { subject: `Invoice ${d.number} for ${d.company}`, heading: `Your invoice for ${d.period}`, intro: `Hi ${d.first}, here is ${d.company}’s ${b.name} invoice.`, highlight: ["Amount due", d.amount || ""], facts: [["Invoice", d.number || ""], ["Period", d.period || ""], ["Due", d.due || ""]], note: d.pay || "Pay by bank transfer using the details on the invoice, then reply to this email with the payment reference.", button: btn("View and pay invoice", d.link), footer: billing(b) };
    case "reminder": return { subject: `Reminder: invoice ${d.number} is ${d.days} day${d.days === "1" ? "" : "s"} overdue`, heading: "Your invoice is overdue", intro: `Hi ${d.first}, invoice ${d.number} for ${d.company} was due on ${d.due} and hasn’t been paid yet.`, highlight: ["Amount due", d.amount || ""], note: `To keep everyone’s access, please pay soon. Workspaces become read-only ${d.readOnly || "30"} days after the due date.${d.pay ? ` ${d.pay}` : ""}`, button: btn("View and pay invoice", d.link), footer: billing(b) };
    case "receipt": return { subject: `Payment received: ${d.number}`, heading: "Thank you for your payment", intro: `Hi ${d.first}, we’ve received ${d.company}’s payment for invoice ${d.number}.`, highlight: ["Amount paid", d.amount || ""], facts: [["Paid on", d.date || ""], ["Method", d.method || ""], ...(d.reference ? [["Reference", d.reference] as Fact] : [])], button: btn("View receipt", d.link), footer: billing(b) };
    case "trial_ending": return { subject: `Your ${b.name} trial ends on ${d.date}`, heading: `Your trial ends in ${d.days} day${d.days === "1" ? "" : "s"}`, intro: `Hi ${d.first}, ${d.company}’s free trial ends on ${d.date}.`, note: "Choose a plan to keep everything running. If you don’t, a small workspace moves to the Free plan; a bigger one becomes read-only until a plan is paid. Nothing is deleted.", button: btn("Choose a plan", d.link), footer: billing(b) };
    case "trial_free": return { subject: `${d.company} is now on the ${d.plan} plan`, heading: `Your trial has ended: you’re on the ${d.plan} plan`, intro: `Hi ${d.first}, ${d.company}’s free trial has ended. Because you have ${d.max} people or fewer, your workspace stays open on the ${d.plan} plan at no charge.`, note: `Everything keeps working. When you grow past ${d.max} people, choose a paid plan from Plan and billing.`, button: btn("See plans", d.link), footer: billing(b) };
    case "read_only": return { subject: `${d.company}’s workspace is now read-only`, heading: "Your workspace is read-only", intro: `Hi ${d.first}, ${d.reason}. Everyone can still sign in and see their records, but nobody can make changes.`, note: "Pay the overdue invoice or choose a plan and everything unlocks straight away. Nothing has been deleted.", button: btn("Go to billing", d.link), footer: billing(b) };
    case "suspended": return { subject: `${d.company}’s workspace is suspended`, heading: "Your workspace is suspended", intro: `Hi ${d.first}, ${d.reason}. Staff can still see their own payslips, but nothing else works.`, note: "Pay the overdue invoice or reply to this email to talk to us. Nothing has been deleted.", button: btn("Go to billing", d.link), footer: billing(b) };
    case "licence": return { subject: `Your ${b.name} licence expires on ${d.expires}`, heading: "Time to renew your licence", intro: `Hi ${d.first}, ${d.company}’s ${b.name} licence (${d.key}) expires on ${d.expires}, in ${d.days} days.`, note: "Reply to this email to renew. Without a valid licence, your own server stops accepting changes.", footer: billing(b) };
    case "support_reply": return { subject: `Re: ${d.subject}`, heading: "Glomac Support replied", intro: `Hi ${d.first}, we’ve replied to your support request “${d.subject}”.`, note: "For your privacy, the reply is only in the app. Sign in to read it and answer.", button: btn("Read the reply", d.link), footer: account(b) };
  }
}

/** Email-safe HTML (tables and inline styles only) and a plain-text copy. */
export function renderEmail(kind: AnyKind, b: Brand, d: D) {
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
${m.code ? `<p style="margin:18px 0;padding:14px;background:#f4f6f8;border-radius:10px;text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:${navy}">${esc(m.code)}</p>` : ""}
${m.highlight ? `<p style="margin:16px 0 4px;font-size:13px;color:#5b6576">${esc(m.highlight[0])}</p><p style="margin:0;font-size:30px;font-weight:800;color:${navy}">${esc(m.highlight[1])}</p>` : ""}
${facts}
${m.note ? `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#3a4456">${esc(m.note)}</p>` : ""}
${m.attachment ? `<p style="margin:12px 0;padding:10px 14px;background:#f4f6f8;border-radius:8px;font-size:13px">Attached: ${esc(m.attachment)}</p>` : ""}
${m.button ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0 8px"><tr><td style="background:${accent};border-radius:10px"><a href="${esc(safeUrl(m.button[1]))}" style="display:inline-block;padding:13px 22px;color:#ffffff;font-weight:700;font-size:15px;text-decoration:none">${esc(m.button[0])}</a></td></tr></table>
<p style="margin:0 0 12px;font-size:12px;line-height:1.5;color:#7a8394;word-break:break-all">Button not working? Copy this link: ${esc(safeUrl(m.button[1]))}</p>` : ""}
</td></tr>
<tr><td style="padding:16px 24px 22px;border-top:1px solid #eef0f3;font-size:12px;line-height:1.6;color:#7a8394">${esc(m.footer)} Sent by Workforce Suite.</td></tr>
</table></td></tr></table></body></html>`;
  const text = [m.heading, "", m.intro, ...(m.code ? ["", `Code: ${m.code}`] : []), ...(m.highlight ? [`${m.highlight[0]}: ${m.highlight[1]}`] : []), ...(m.facts ?? []).map(([k, v]) => `${k}: ${v}`), ...(m.note ? ["", m.note] : []), ...(m.button ? ["", `${m.button[0]}: ${m.button[1]}`] : []), "", m.footer, "Sent by Workforce Suite."].join("\n");
  return { subject: m.subject, html, text };
}
