import * as AgentKit from '@repo/design-system/ui/agent-kit';
import type { Tone } from '@repo/design-system/ui/agent-kit';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const THIS_WEEK = [150, 191, 180, 226, 220, 172, 145] as const;
export const LAST_WEEK = [133, 128, 155, 160, 177, 167, 150] as const;
export const TOTAL = THIS_WEEK.reduce((a, b) => a + b, 0);
/** Sample figures: the week before is the 1,184 visits the 8.4 percent is measured against. */
export const CHANGE = 8.4;

/** The chart's value axis runs from 107 to 269, so the lines fill the plot. */
const LOW = 107;
const HIGH = 269;
/** A value as a share of the plot's height, from the bottom. */
const fit = (value: number) => ((value - LOW) / (HIGH - LOW)) * 100;

/** The line of the previous week: the muted ink at 85%. */
export const PREVIOUS_OPACITY = 0.85;

export type Driver = {
  readonly title: string;
  readonly detail: string;
  readonly value: number;
  /** The day the marker sits on. */
  readonly day: number;
  readonly tone: Tone;
};

const SUMMARY =
  'Booked visits rose on last week, mostly because fewer patients missed their slot. Two changes did most of the work, and one closure held the gain back.';

export const DRIVERS: ReadonlyArray<Driver> = [
  {
    title: 'Reminder texts went out a day earlier',
    detail: 'Fewer missed slots from Tuesday',
    value: 64,
    day: 1,
    tone: 'blue',
  },
  {
    title: 'Mill Lane opened evening slots',
    detail: 'Three new slots on Thursday',
    value: 59,
    day: 3,
    tone: 'green',
  },
  {
    title: 'Northgate room 2 closed for repairs',
    detail: 'Visits moved to next week',
    value: -23,
    day: 5,
    tone: 'orange',
  },
];

export const FOLLOW_UPS: ReadonlyArray<{ readonly q: string; readonly a: string }> = [
  {
    q: 'Will it last?',
    a: 'Probably. Earlier reminders now run every day, and Mill Lane has booked its evening slots two weeks ahead.',
  },
  {
    q: 'Which clinic grew most?',
    a: 'Mill Lane grew most, up 11 percent on last week, nearly all of it from the new evening slots.',
  },
  {
    q: 'When does Northgate reopen?',
    a: 'Room 2 reopens on Monday, so next week should win back most of the 23 visits that moved.',
  },
];

/** Every streamed piece, in the order it arrives: the summary, then each driver's title and detail. */
export const SEGMENTS: ReadonlyArray<ReadonlyArray<string>> = [
  AgentKit.tokenize(SUMMARY),
  ...DRIVERS.flatMap((d) => [AgentKit.tokenize(d.title), AgentKit.tokenize(d.detail)]),
];
export const MAIN_TOTAL = SEGMENTS.reduce((sum, s) => sum + s.length, 0);
export const FOLLOW_TOKENS = FOLLOW_UPS.map((f) => AgentKit.tokenize(f.a));

/** The words of segment `i` shown after `tick` words have streamed. */
export const wordsOf = (tick: number, i: number) => {
  let before = 0;
  for (let j = 0; j < i; j++) {
    before += SEGMENTS[j]?.length ?? 0;
  }
  return Math.max(0, Math.min(SEGMENTS[i]?.length ?? 0, tick - before));
};
export const shown = (tick: number, i: number) =>
  (SEGMENTS[i] ?? []).slice(0, wordsOf(tick, i)).join('');
export const complete = (tick: number, i: number) =>
  wordsOf(tick, i) === (SEGMENTS[i]?.length ?? 0);

/** The driver's number as it reads: `+64` or `-23`. */
export const signed = (value: number) => `${value > 0 ? '+' : '-'}${Math.abs(value)}`;

/** The widest bar is the biggest move, in either direction. */
export const WIDEST = Math.max(...DRIVERS.map((d) => Math.abs(d.value)));

export const driverColor = (driver: Driver) => AgentKit.toneColors[driver.tone].solid;

export type Plot = {
  /** Where day `i` sits across the plot, in the plot's own units. */
  readonly x: (i: number) => number;
  /** Where a value sits down the plot. */
  readonly y: (value: number) => number;
  readonly thisLine: string;
  readonly lastLine: string;
  readonly area: string;
};

const line = (points: ReadonlyArray<readonly [number, number]>) =>
  points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x},${y}`).join(' ');

/** The two lines and the area under this week's, in a plot `width` wide and `height` high. */
export function insightPlot(width: number, height: number): Plot {
  const x = (i: number) => (i / (DAYS.length - 1)) * width;
  const y = (value: number) => height - (fit(value) / 100) * height;
  const mine = THIS_WEEK.map((v, i) => [x(i), y(v)] as const);
  const last = LAST_WEEK.map((v, i) => [x(i), y(v)] as const);
  return {
    x,
    y,
    thisLine: line(mine),
    lastLine: line(last),
    area: `${line(mine)} L ${width},${height} L 0,${height} Z`,
  };
}

/** What a screen reader hears as a day takes the chart's focus. */
export const dayAnnouncement = (index: number) =>
  `${DAYS[index]}: ${THIS_WEEK[index]} visits, last week ${LAST_WEEK[index]}`;

export const PLOT_LABEL =
  'Booked visits by day, this week against last week. Arrow keys read each day.';
