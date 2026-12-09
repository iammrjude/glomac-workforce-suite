/** E3: a CSV template with the columns the import expects. */
export function GET() {
  const body = "﻿Name,Email,Phone,Department,Job title,Staff type,Start date,Monthly gross\r\nBlessing Okoro,blessing.okoro@company.ng,+234 805 000 6677,Sales,Sales Executive,Full-time,01/12/2026,350000\r\n";
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="staff-import-template.csv"' } });
}
