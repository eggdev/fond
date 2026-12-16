import * as BlockColors from '@repo/design-system/ui/block-colors';

export type Person = {
  readonly id: string;
  readonly name: string;
  readonly first: string;
  readonly initials: string;
  readonly color: 1 | 2 | 3 | 4 | 5;
};

export const PEOPLE: Readonly<globalThis.Record<string, Person>> = {
  ines: { id: 'ines', name: 'Ines Varga', first: 'Ines', initials: 'IV', color: 1 },
  tomas: { id: 'tomas', name: 'Tomas Reyes', first: 'Tomas', initials: 'TR', color: 2 },
  noor: { id: 'noor', name: 'Noor Haddad', first: 'Noor', initials: 'NH', color: 3 },
  kofi: { id: 'kofi', name: 'Kofi Mensah', first: 'Kofi', initials: 'KM', color: 4 },
  lena: { id: 'lena', name: 'Lena Brandt', first: 'Lena', initials: 'LB', color: 5 },
  arjun: { id: 'arjun', name: 'Arjun Patel', first: 'Arjun', initials: 'AP', color: 2 },
};

export const PERSON_COLOR: ReadonlyArray<{ readonly fill: string; readonly ink: string }> = [
  BlockColors.hueColors.sky,
  BlockColors.hueColors.sky,
  BlockColors.hueColors.green,
  BlockColors.hueColors.orange,
  BlockColors.hueColors.violet,
  BlockColors.hueColors.pink,
];

export const DEFAULT_TEXT = '45 minutes with Noor and Kofi next week, in the morning';
export const PLACEHOLDER = '30 minutes with Lena this week, afternoons';
export const WORK_TICKS = 6;

const DAY0 = Date.UTC(2026, 10, 9);
export const NOW_DAY = 2;
const NOW_MIN = 9 * 60;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;
export const WEEKDAY_NAMES = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;
export const DAY_START = 8 * 60;
export const DAY_END = 18 * 60;

type Busy = readonly [from: number, to: number, title: string];

const CALENDARS: Readonly<globalThis.Record<string, ReadonlyArray<ReadonlyArray<Busy>>>> = {
  ines: [
    [[14, 15, 'Clinic rounds']],
    [[12, 13, 'Team lunch']],
    [[8, 10, 'Clinic rounds']],
    [[13, 15, 'Home visits']],
    [[15, 16, 'Clinic rounds']],
  ],
  noor: [
    [[8, 11, 'Patient visits']],
    [[9.5, 12, 'Patient visits']],
    [[12, 14, 'Patient visits']],
    [[9, 11, 'Patient visits']],
    [[8, 12, 'Patient visits']],
  ],
  kofi: [
    [[10.5, 12, 'Release prep']],
    [[8, 10, 'Visit']],
    [[10, 12, 'Visit']],
    [[8, 10, 'Visit']],
    [[13, 15, 'Visit']],
  ],
  lena: [
    [[9, 12, 'Release prep']],
    [[14, 16, 'Planning']],
    [[9, 11, 'Release prep']],
    [[12, 13, 'Team lunch']],
    [[10, 12, 'Planning']],
  ],
  tomas: [
    [[13, 15, 'Clinic rounds']],
    [[9, 11, 'Staffing review']],
    [[11, 13, 'Clinic rounds']],
    [[14, 16, 'Staffing review']],
    [[9, 10, 'Clinic rounds']],
  ],
  arjun: [
    [[9, 10, 'Pilot sync']],
    [[10, 12, 'Pilot sync']],
    [[14, 16, 'Pilot sync']],
    [[9, 11, 'Pilot sync']],
    [[13, 14, 'Pilot sync']],
  ],
};

export const busyOn = (
  personId: string,
  day: number,
): ReadonlyArray<{ readonly from: number; readonly to: number; readonly title: string }> =>
  (CALENDARS[personId]?.[((day % 7) + 7) % 7] ?? []).map(([from, to, title]) => ({
    from: from * 60,
    to: to * 60,
    title,
  }));

export type Guest = {
  readonly id: string;
  readonly name: string;
  readonly initials: string;
  readonly color: number;
  readonly linked: boolean;
};

export type Parsed = {
  readonly minutes: number;
  readonly guests: ReadonlyArray<Guest>;
  readonly days: ReadonlyArray<number>;
  readonly rangeLabel: string;
  readonly from: number;
  readonly to: number;
  readonly windowLabel: string;
  readonly noun: string;
};

export type Suggestion = {
  readonly day: number;
  readonly start: number;
  readonly kind: 'best' | 'buffered' | 'free' | 'conflict';
  readonly conflicts: ReadonlyArray<string>;
};

export const STOP = new Set([
  'next',
  'this',
  'today',
  'tomorrow',
  'on',
  'in',
  'at',
  'before',
  'after',
  'around',
  'for',
  'any',
  'anytime',
  'sometime',
  'morning',
  'mornings',
  'afternoon',
  'afternoons',
  'evening',
  'evenings',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'week',
  'weekly',
  'about',
  'by',
  'during',
  'early',
  'late',
  'the',
  'a',
  'an',
  'to',
  'of',
  'and',
]);

export const dayLabel = (day: number) => {
  const d = new Date(DAY0 + day * 86_400_000);
  return `${WEEKDAYS[((day % 7) + 7) % 7] ?? ''}, ${MONTHS[d.getUTCMonth()] ?? ''} ${d.getUTCDate()}`;
};

export const peopleLabel = (guests: ReadonlyArray<Guest>) => {
  const names = guests.map((g) => g.name);
  return names.length === 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;
};

const rank = (s: Suggestion) => {
  if (s.kind === 'best') {
    return 0;
  }
  return s.kind === 'conflict' ? 2 : 1;
};

type Slot = {
  readonly day: number;
  readonly start: number;
  readonly hits: ReadonlyArray<string>;
  readonly buffered: boolean;
};

function evaluateSlot(p: Parsed, day: number, start: number): Slot {
  const end = start + p.minutes;
  const hits: string[] = [];
  let buffered = true;
  for (const g of p.guests) {
    if (!g.linked) {
      continue;
    }
    for (const b of busyOn(g.id, day)) {
      if (b.from < end && b.to > start) {
        hits.push(`${g.name === 'You' ? 'You have' : `${g.name} has`} ${b.title.toLowerCase()}`);
      } else if (b.from < end + 15 && b.to > start - 15) {
        buffered = false;
      }
    }
  }
  return { day, start, hits: [...new Set(hits)], buffered };
}

export function suggestTimes(p: Parsed): ReadonlyArray<Suggestion> {
  const slots: Slot[] = [];
  for (const day of p.days) {
    for (let start = p.from; start + p.minutes <= p.to; start += 15) {
      if (!(day === NOW_DAY && start < NOW_MIN)) {
        slots.push(evaluateSlot(p, day, start));
      }
    }
  }
  const free = slots.filter((s) => s.hits.length === 0);
  const out: Suggestion[] = [];
  const first = free[0];
  if (first !== undefined) {
    out.push({ day: first.day, start: first.start, kind: 'best', conflicts: [] });
  }
  for (const day of p.days) {
    if (out.length >= 3 || out.some((s) => s.day === day)) {
      continue;
    }
    const here = free.filter((s) => s.day === day);
    const pick = here.find((s) => s.buffered) ?? here[0];
    if (pick !== undefined) {
      out.push({
        day,
        start: pick.start,
        kind: pick.buffered ? 'buffered' : 'free',
        conflicts: [],
      });
    }
  }
  const rest = slots.filter((s) => s.hits.length > 0);
  for (const day of p.days) {
    if (out.length >= 3 || out.some((s) => s.day === day)) {
      continue;
    }
    const here = rest
      .filter((s) => s.day === day)
      .toSorted((a, b) => a.hits.length - b.hits.length || a.start - b.start);
    const pick = here[0];
    if (pick !== undefined) {
      out.push({ day, start: pick.start, kind: 'conflict', conflicts: pick.hits });
    }
  }
  return out.toSorted((a, b) => rank(a) - rank(b) || a.day - b.day);
}

const clock = (min: number) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

export const slotLabel = (s: Suggestion, minutes: number) =>
  `${dayLabel(s.day)}, ${clock(s.start)} to ${clock(s.start + minutes)}`;

export function reasonOf(s: Suggestion, noun: string) {
  if (s.kind === 'best') {
    return 'Everyone is free and it is the earliest clear slot';
  }
  if (s.kind === 'buffered') {
    return 'Everyone is free, with a gap before and after';
  }
  if (s.kind === 'free') {
    return 'Everyone is free, but it sits right next to another meeting';
  }
  return `No clear ${noun} is left, so someone would need to move`;
}
