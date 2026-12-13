import { EventsMap, MonthDayCell, MonthWeekRow } from '../models/calendar.models';

export function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getWeekdayIndex(year: number, month: number, day: number): number {
  return (new Date(year, month - 1, day).getDay() + 6) % 7;
}

export function parseSemesterStart(iso: string): Date {
  const [sy, sm, sd] = String(iso || '2026-09-28')
    .split('-')
    .map(Number);
  return new Date(sy || 2026, (sm || 9) - 1, sd || 28);
}

export function getSemesterWeekNumber(dateObj: Date, semesterStart: Date): number {
  const diffDays = Math.floor((dateObj.getTime() - semesterStart.getTime()) / 86400000);
  return Math.floor(diffDays / 7) + 1;
}

export function getMonthWeeks(
  year: number,
  month: number,
  today: { year: number; month: number; day: number },
  semesterStart: Date,
  totalWeeks: number,
  events: EventsMap
): MonthWeekRow[] {
  const firstOfMonth = new Date(year, month - 1, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const weeks: MonthWeekRow[] = [];

  for (let r = 0; r < 6; r++) {
    const rowMonday = new Date(year, month - 1, 1 - startOffset + r * 7);
    const semWeek = getSemesterWeekNumber(rowMonday, semesterStart);
    const label = semWeek >= 1 && semWeek <= totalWeeks ? `S${semWeek}` : '—';
    const days: MonthDayCell[] = [];
    let hasToday = false;

    for (let c = 0; c < 7; c++) {
      const dObj = new Date(year, month - 1, 1 - startOffset + r * 7 + c);
      const isOut = dObj.getMonth() !== month - 1;
      const dNum = dObj.getDate();
      const isToday =
        !isOut && year === today.year && month === today.month && dNum === today.day;
      if (isToday) hasToday = true;

      const iso = !isOut ? dateKey(year, month, dNum) : null;
      const event = iso ? (events[iso] ?? null) : null;

      days.push({
        d: dNum,
        out: isOut,
        colIdx: c,
        iso,
        isSat: c === 5 && !isOut,
        isSun: c === 6 && !isOut,
        isToday,
        event,
      });
    }

    weeks.push({
      label,
      semWeek,
      active: hasToday,
      allOutside: days.every((d) => d.out),
      days,
    });
  }

  return weeks;
}

export function getWeekDatesFromAnchor(year: number, month: number, day: number): Date[] {
  const anchor = new Date(year, month - 1, day);
  const offset = (anchor.getDay() + 6) % 7;
  const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - offset);
  return Array.from(
    { length: 7 },
    (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
  );
}

export function buildIcsContent(events: EventsMap): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//P3 Calendar//Persona 3 Reload Academic//ES',
    'CALSCALE:GREGORIAN',
  ];

  Object.entries(events).forEach(([iso, ev]) => {
    const ymd = iso.replace(/-/g, '');
    (ev.agenda || []).forEach((a, idx) => {
      const [hh, mm] = String(a.time || '09:00').split(':');
      const startH = String(parseInt(hh, 10) || 9).padStart(2, '0');
      const startM = String(parseInt(mm, 10) || 0).padStart(2, '0');
      const endH = String(Math.min(23, (parseInt(hh, 10) || 9) + 1)).padStart(2, '0');
      lines.push(
        'BEGIN:VEVENT',
        `UID:p3cal-${ymd}-${idx}@local`,
        `DTSTART:${ymd}T${startH}${startM}00`,
        `DTEND:${ymd}T${endH}${startM}00`,
        `SUMMARY:${String(a.title || ev.chip).replace(/[,;]/g, ' ')}`,
        `DESCRIPTION:${String(a.sub || '').replace(/[,;]/g, ' ')}`,
        'END:VEVENT'
      );
    });
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
