/** Planday publishes one VEVENT per shift, with wall-clock times in Europe/Oslo. */

export type PlandayShift = {
  id: string;
  title: string;
  eventDate: string;
  endDate: string | null;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  category: string | null;
};

const FEED_URL =
  /^https:\/\/ical\.[a-z0-9-]+\.planday\.cloud\/[A-Za-z0-9_-]{16,200}$/;

export function isPlandayFeedUrl(value: string): boolean {
  return FEED_URL.test(value.trim());
}

export function unfoldIcal(raw: string): string[] {
  const text = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines: string[] = [];
  for (const line of text.split('\n')) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else if (line.length > 0) {
      lines.push(line);
    }
  }
  return lines;
}

function unescapeText(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function property(line: string): { name: string; value: string } | null {
  const split = line.indexOf(':');
  if (split < 0) return null;
  const name = line.slice(0, split).split(';')[0]?.toUpperCase();
  if (!name) return null;
  return { name, value: line.slice(split + 1) };
}

type Stamp = { date: string; time: string | null; utc: boolean };

function parseStamp(value: string): Stamp | null {
  const match = value.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2}))?(Z)?$/);
  if (!match) return null;
  return {
    date: `${match[1]}-${match[2]}-${match[3]}`,
    time: match[4] ? `${match[4]}:${match[5]}` : null,
    utc: Boolean(match[7]),
  };
}

/** UTC stamp → Europe/Oslo wall clock. Local TZID stamps are already wall clock. */
function toOslo(stamp: Stamp): { date: string; time: string | null } {
  if (!stamp.utc || !stamp.time) return { date: stamp.date, time: stamp.time };
  const [hour, minute] = stamp.time.split(':').map(Number);
  const [year, month, day] = stamp.date.split('-').map(Number);
  const instant = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Oslo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return {
    date: `${pick('year')}-${pick('month')}-${pick('day')}`,
    time: `${pick('hour')}:${pick('minute')}`,
  };
}

function addDays(ymd: string, days: number): string {
  const [year, month, day] = ymd.split('-').map(Number);
  const date = new Date(year, month - 1, day + days);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${mm}-${dd}`;
}

export function parsePlandayIcal(raw: string): PlandayShift[] {
  const lines = unfoldIcal(raw);
  const shifts: PlandayShift[] = [];
  let current: Record<string, string> | null = null;

  const flush = () => {
    if (!current) return;
    const block = current;
    current = null;
    if ((block.STATUS || '').toUpperCase() === 'CANCELLED') return;
    const start = block.DTSTART ? parseStamp(block.DTSTART) : null;
    if (!start) return;
    const startWall = toOslo(start);
    const end = block.DTEND ? parseStamp(block.DTEND) : null;
    const endWall = end ? toOslo(end) : null;
    const title = unescapeText(block.SUMMARY || '').replace(/\s+/g, ' ').trim();
    const location = unescapeText(block.LOCATION || '').replace(/\s*\n\s*/g, ', ').replace(/\s+/g, ' ').trim();
    const category = unescapeText(block.CATEGORIES || '').replace(/\s+/g, ' ').trim();
    // A shift that only spills past midnight stays on the day it starts.
    const crossesIntoMorning = endWall
      && endWall.date > startWall.date
      && (endWall.date > addDays(startWall.date, 1) || (endWall.time != null && endWall.time > '05:00'));
    shifts.push({
      id: (block.UID || `${startWall.date}-${startWall.time || 'all'}-${title}`).trim(),
      title: title || 'Vakt',
      eventDate: startWall.date,
      endDate: crossesIntoMorning && endWall ? endWall.date : null,
      startTime: startWall.time,
      endTime: endWall?.time ?? null,
      location: location || null,
      category: category || null,
    });
  };

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      current = {};
      continue;
    }
    if (line === 'END:VEVENT') {
      flush();
      continue;
    }
    if (!current) continue;
    const prop = property(line);
    if (!prop) continue;
    if (!current[prop.name]) current[prop.name] = prop.value;
  }
  return shifts;
}

export function shiftsInRange(shifts: PlandayShift[], from: string, to: string): PlandayShift[] {
  return shifts.filter((shift) => {
    const end = shift.endDate || shift.eventDate;
    return shift.eventDate <= to && end >= from;
  });
}
