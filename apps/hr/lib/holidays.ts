/**
 * Nigerian public holidays with fixed dates, plus Good Friday and Easter Monday (worked out from Easter).
 * Islamic holidays (Eid el-Fitr, Eid el-Kabir, Maulud) depend on the moon and are announced by the
 * Federal Government each year, so they are not guessed here.
 */
function easter(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(y, month - 1, day));
}

export function publicHolidays(y: number): Array<{ name: string; date: Date }> {
  const e = easter(y);
  const add = (d: Date, n: number) => new Date(d.getTime() + n * 864e5);
  return [
    { name: "New Year’s Day", date: new Date(Date.UTC(y, 0, 1)) },
    { name: "Good Friday", date: add(e, -2) },
    { name: "Easter Monday", date: add(e, 1) },
    { name: "Workers’ Day", date: new Date(Date.UTC(y, 4, 1)) },
    { name: "Democracy Day", date: new Date(Date.UTC(y, 5, 12)) },
    { name: "Independence Day", date: new Date(Date.UTC(y, 9, 1)) },
    { name: "Christmas Day", date: new Date(Date.UTC(y, 11, 25)) },
    { name: "Boxing Day", date: new Date(Date.UTC(y, 11, 26)) },
  ];
}

/** Holidays from today to the end of the year. */
export function holidaysLeft(now = new Date()): Array<{ name: string; date: Date }> {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return publicHolidays(now.getUTCFullYear()).filter((h) => h.date.getTime() >= today);
}

/** Weekdays between two dates that are not public holidays. */
export function leaveDays(start: Date, end: Date): { days: number; holidays: string[] } {
  const hol = [...publicHolidays(start.getUTCFullYear()), ...publicHolidays(end.getUTCFullYear())];
  const names: string[] = [];
  let n = 0;
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const last = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  while (d.getTime() <= last) {
    const w = d.getUTCDay();
    const h = hol.find((x) => x.date.getTime() === d.getTime());
    if (h && w !== 0 && w !== 6) names.push(h.name);
    else if (w !== 0 && w !== 6) n++;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return { days: n, holidays: names };
}
