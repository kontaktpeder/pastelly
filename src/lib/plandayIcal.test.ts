import { describe, expect, it } from 'vitest';
import {
  isPlandayFeedUrl,
  parsePlandayIcal,
  shiftsInRange,
} from '../../supabase/functions/planday-shifts/parseIcal';

const SAMPLE = [
  'BEGIN:VCALENDAR',
  'BEGIN:VEVENT',
  'CATEGORIES:Opplæring',
  'DTEND;TZID=Europe/Oslo:20260912T001500',
  'DTSTART;TZID=Europe/Oslo:20260911T170000',
  'LOCATION:Basso Social Oslo AS - DiningSix\\nStorgata 10B\\, 0155',
  'SUMMARY:Servitør',
  'UID:shift-1@api.planday.com',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'STATUS:CANCELLED',
  'DTSTART;TZID=Europe/Oslo:20260913T120000',
  'DTEND;TZID=Europe/Oslo:20260913T180000',
  'SUMMARY:Avlyst',
  'UID:shift-2@api.planday.com',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'DTSTART:20260914T150000Z',
  'DTEND:20260914T200000Z',
  'SUMMARY:Kveld',
  'UID:shift-3@api.planday.com',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

describe('parsePlandayIcal', () => {
  it('reads wall-clock shifts and skips cancelled ones', () => {
    const shifts = parsePlandayIcal(SAMPLE);
    expect(shifts).toHaveLength(2);
    expect(shifts[0]).toMatchObject({
      id: 'shift-1@api.planday.com',
      title: 'Servitør',
      eventDate: '2026-09-11',
      endDate: null,
      startTime: '17:00',
      endTime: '00:15',
      location: 'Basso Social Oslo AS - DiningSix, Storgata 10B, 0155',
      category: 'Opplæring',
    });
  });

  it('turns a UTC stamp into Oslo time', () => {
    const shifts = parsePlandayIcal(SAMPLE);
    // 15:00Z in September is 17:00 in Oslo.
    expect(shifts[1]).toMatchObject({
      eventDate: '2026-09-14',
      startTime: '17:00',
      endTime: '22:00',
    });
  });

  it('keeps shifts that overlap the requested days', () => {
    const shifts = parsePlandayIcal(SAMPLE);
    expect(shiftsInRange(shifts, '2026-09-11', '2026-09-11').map((shift) => shift.id)).toEqual([
      'shift-1@api.planday.com',
    ]);
  });

  it('accepts only a Planday iCal link', () => {
    expect(isPlandayFeedUrl('https://ical.prod-westeurope.planday.cloud/Abcdefghij1234567890_x')).toBe(true);
    expect(isPlandayFeedUrl('https://example.com/Abcdefghij1234567890')).toBe(false);
    expect(isPlandayFeedUrl('http://ical.prod-westeurope.planday.cloud/Abcdefghij1234567890')).toBe(false);
  });
});
