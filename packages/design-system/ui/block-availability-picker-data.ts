import type { Tone } from '@repo/design-system/ui/agent-kit';

export type Person = {
  readonly id: string;
  readonly name: string;
  readonly initials: string;
  readonly tone: Tone;
};

export const INVITEES: ReadonlyArray<Person> = [
  { id: 'iv', name: 'Ines Varga', initials: 'IV', tone: 'blue' },
  { id: 'nh', name: 'Noor Haddad', initials: 'NH', tone: 'orange' },
  { id: 'km', name: 'Kofi Mensah', initials: 'KM', tone: 'violet' },
  { id: 'lb', name: 'Lena Brandt', initials: 'LB', tone: 'pink' },
];

export const MINUTES = 45;

/** Slot starts, in minutes after midnight: 9:00, 10:00, 11:00, 12:00, 1:30, 2:30, 3:30 and 4:30. */
const STARTS = [540, 600, 660, 720, 810, 870, 930, 990] as const;

export type Day = {
  readonly short: string;
  readonly long: string;
  readonly num: number;
  readonly date: string;
  /** One string per slot, one letter per invitee: `f` free, `b` busy. */
  readonly slots: ReadonlyArray<string>;
};

export const DAYS: readonly [Day, ...Day[]] = [
  {
    short: 'Mon',
    long: 'Monday',
    num: 16,
    date: 'Nov 16',
    slots: ['bbff', 'ffff', 'ffbf', 'ffbb', 'ffff', 'fbff', 'ffff', 'bffb'],
  },
  {
    short: 'Tue',
    long: 'Tuesday',
    num: 17,
    date: 'Nov 17',
    slots: ['fbbb', 'bfbf', 'bfbb', 'fbff', 'bbbf', 'fffb', 'bbff', 'ffbf'],
  },
  {
    short: 'Wed',
    long: 'Wednesday',
    num: 18,
    date: 'Nov 18',
    slots: ['ffff', 'fffb', 'ffff', 'bbff', 'ffbf', 'ffff', 'fffb', 'ffff'],
  },
  {
    short: 'Thu',
    long: 'Thursday',
    num: 19,
    date: 'Nov 19',
    slots: ['ffbf', 'bbfb', 'bfff', 'ffff', 'fbfb', 'ffbb', 'bbbf', 'fffb'],
  },
  {
    short: 'Fri',
    long: 'Friday',
    num: 20,
    date: 'Nov 20',
    slots: ['fffb', 'ffff', 'fbbf', 'bbbb', 'bfff', 'ffff', 'ffbf', 'fbff'],
  },
];

/** `1:30 PM` for a time in minutes after midnight. */
const clock = (minutes: number): string => {
  const hour24 = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${hour24 < 12 ? 'AM' : 'PM'}`;
};

/** `9:00 AM to 9:45 AM` for a slot. */
export const range = (slot: number): string => {
  const start = STARTS[slot] ?? STARTS[0];
  return `${clock(start)} to ${clock(start + MINUTES)}`;
};

export const busyCount = (bits: string): number => [...bits].filter((c) => c === 'b').length;
const isEveryoneFree = (bits: string): boolean => busyCount(bits) === 0;
export const openSlots = (day: Day): number => day.slots.filter(isEveryoneFree).length;

/** The slot a day opens on: the first one everyone can make, or the first slot. */
export const defaultSlot = (day: Day): number => {
  const free = day.slots.findIndex(isEveryoneFree);
  return Math.max(0, free);
};

/** What a screen reader says for a slot: its time and who is busy. */
export const slotLabel = (bits: string, slot: number): string => {
  const busy = INVITEES.filter((_, i) => bits[i] === 'b').map((p) => p.name.split(' ')[0] ?? '');
  let who = 'Everyone is free.';
  if (busy.length > 0) {
    who = `${busy.join(' and ')} ${busy.length === 1 ? 'is' : 'are'} busy.`;
  }
  return `${range(slot)}. ${who}`;
};

/** What a screen reader says for a day. */
export const dayLabel = (day: Day): string => {
  const open = openSlots(day);
  return `${day.long}, ${day.date}, ${open} open ${open === 1 ? 'slot' : 'slots'}`;
};

/** The border of a busy bar and of the busy swatch in the legend: the muted ink at 60%. */
export const BUSY_BORDER = 'color-mix(in oklab, var(--fg-muted) 60%, transparent)';
/** The same on native, which reads hex: `fgMuted` with a 60% alpha byte. */
export const BUSY_ALPHA = '99';
