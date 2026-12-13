// packages/email/src/ics.ts
/** A calendar invite (.ics) that Gmail, Outlook and phones show with Yes / No buttons. */

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// Commas, semicolons and backslashes must be escaped; new lines become \n.
const txt = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
// Lines longer than 75 bytes are folded (continued on the next line after a space).
function fold(line: string) {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 73) { out.push(cur); cur = " " + ch; } else cur += ch;
  }
  return [...out, cur].join("\r\n");
}

export type Invite = { uid: string; start: Date; minutes: number; title: string; description?: string; location?: string; url?: string; organizer: { name: string; email: string }; attendee: { name?: string; email: string } };

export function calendarInvite(i: Invite): string {
  const end = new Date(i.start.getTime() + i.minutes * 60_000);
  const lines = [
    "BEGIN:VCALENDAR", "PRODID:-//Glomac//Workforce Suite//EN", "VERSION:2.0", "CALSCALE:GREGORIAN", "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${i.uid}`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(i.start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${txt(i.title)}`,
    ...(i.description ? [`DESCRIPTION:${txt(i.description)}`] : []),
    ...(i.location ? [`LOCATION:${txt(i.location)}`] : []),
    ...(i.url ? [`URL:${i.url.replace(/[\r\n]/g, "")}`] : []),
    `ORGANIZER;CN=${txt(i.organizer.name)}:mailto:${i.organizer.email}`,
    `ATTENDEE;CN=${txt(i.attendee.name || i.attendee.email)};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${i.attendee.email}`,
    "STATUS:CONFIRMED", "SEQUENCE:0",
    "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", "DESCRIPTION:Reminder", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
