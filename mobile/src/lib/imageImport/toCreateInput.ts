import type { ShiftProposal } from './types';

const DAY_PART_ORDER = ['morning', 'late_morning', 'afternoon', 'evening', 'night'] as const;
const AXIS_START = 6;
const RANGES: Record<(typeof DAY_PART_ORDER)[number], [number, number]> = {
  morning: [6, 9],
  late_morning: [9, 12],
  afternoon: [12, 18],
  evening: [18, 24],
  night: [24, 30],
};

function axisHour(value: string | null): number | null {
  if (!value) return null;
  const [hh, mm] = value.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
  let hour = hh + mm / 60;
  if (hour < AXIS_START) hour += 24;
  return hour;
}

function timeRangeToDayParts(startTime: string, endTime: string): [number, number] {
  const startH = axisHour(startTime) ?? AXIS_START;
  const endH = axisHour(endTime) ?? startH + 1;
  let bestStart = 2;
  let bestEnd = 2;
  let bestStartOverlap = 0;
  let bestEndOverlap = 0;

  DAY_PART_ORDER.forEach((part, index) => {
    const [rangeStart, rangeEnd] = RANGES[part];
    const overlapStart = Math.max(0, Math.min(rangeEnd, startH + 0.5) - Math.max(rangeStart, startH - 0.5));
    if (overlapStart > bestStartOverlap || (overlapStart === bestStartOverlap && startH >= rangeStart && startH < rangeEnd)) {
      bestStartOverlap = overlapStart;
      bestStart = index;
    }
    const overlapEnd = Math.max(0, Math.min(rangeEnd, endH + 0.5) - Math.max(rangeStart, endH - 0.5));
    if (overlapEnd > bestEndOverlap || (overlapEnd === bestEndOverlap && endH > rangeStart && endH <= rangeEnd)) {
      bestEndOverlap = overlapEnd;
      bestEnd = index;
    }
  });

  DAY_PART_ORDER.forEach((part, index) => {
    const [rangeStart, rangeEnd] = RANGES[part];
    if (startH >= rangeStart && startH < rangeEnd) bestStart = index;
    if (endH > rangeStart && endH <= rangeEnd) bestEnd = index;
  });

  return [Math.min(bestStart, bestEnd), Math.max(bestStart, bestEnd)];
}

export function proposalCreateFields(proposal: ShiftProposal, category: string) {
  const [startIdx, endIdx] = timeRangeToDayParts(proposal.startTime, proposal.endTime);
  return {
    title: proposal.title.trim() || 'Jobb',
    event_date: proposal.eventDate!,
    end_date: proposal.endDate ?? proposal.eventDate!,
    day_part: DAY_PART_ORDER[startIdx],
    day_part_start: DAY_PART_ORDER[startIdx],
    day_part_end: DAY_PART_ORDER[endIdx],
    start_time: proposal.startTime,
    end_time: proposal.endTime,
    location: proposal.location,
    category,
  };
}
