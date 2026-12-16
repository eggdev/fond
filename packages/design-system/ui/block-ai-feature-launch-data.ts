import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { Hue } from '@repo/design-system/ui/block-colors';
import type { IconShape } from '@repo/design-system/ui/options';
import { Calendar, Clock, UsersRound } from 'lucide';

export type Stage = { readonly title: string; readonly text: string };

export const STAGES: ReadonlyArray<Stage> = [
  { title: 'Spots the gap', text: 'A patient cancels and the slot shows up free on the calendar.' },
  {
    title: 'Asks the waitlist',
    text: 'Fernhill texts the patients who asked for an earlier visit.',
  },
  { title: 'Fills the slot', text: 'The first patient to reply gets it. Nobody rings round.' },
];

export const ROOMS = ['Room 1', 'Room 2', 'Room 3'] as const;
export const TIMES = ['9:00', '10:00', '11:00'] as const;
/** b: booked, e: nothing booked, f: the freed slot. One string per time, one letter per room. */
export const GRID = ['bbe', 'bfb', 'ebb'] as const;

export type Waiter = { readonly name: string; readonly initial: string; readonly hue: Hue };

export const WAITLIST: ReadonlyArray<Waiter> = [
  { name: 'Jun Park', initial: 'J', hue: 'sky' },
  { name: 'Ida Moreau', initial: 'I', hue: 'violet' },
  { name: 'Ravi Shah', initial: 'R', hue: 'pink' },
];

/** The theme's accessible dark-surface success ink (matching --success-fg). */
const SUCCESS = 'oklch(82% 0.14 155)';

/** Tailwind's blue 500 and blue 300, which the hue table has no entry for. */
const blue = { fill: 'oklch(62.3% 0.214 259.815)', ink: 'oklch(80.9% 0.105 251.813)' };

export type Benefit = {
  readonly icon: ReadonlyArray<IconShape>;
  readonly text: string;
  /** The tile's wash at 20% and its ink. */
  readonly wash: string;
  readonly ink: string;
};

export const BENEFITS: ReadonlyArray<Benefit> = [
  {
    icon: Calendar,
    text: 'Rooms stay booked after late cancellations',
    wash: BlockColors.withAlpha(blue.fill, 0.2),
    ink: blue.ink,
  },
  {
    icon: UsersRound,
    text: 'Patients on the waitlist are seen sooner',
    wash: BlockColors.withAlpha(BlockColors.hueColors.emerald.fill, 0.2),
    ink: BlockColors.hueColors.emerald.ink,
  },
  {
    icon: Clock,
    text: 'The front desk keeps its morning',
    wash: BlockColors.withAlpha(BlockColors.hueColors.violet.fill, 0.2),
    ink: BlockColors.hueColors.violet.ink,
  },
];

/** The tour beats every 100 ms; each step lasts this many beats. */
export const STEP_BEATS = 36;

/** The colors of the schedule's cells, which have no token. */
export const CELL = {
  booked: BlockColors.withAlpha(BlockColors.hueColors.sky.fill, 0.15),
  free: BlockColors.withAlpha(BlockColors.hueColors.orange.fill, 0.15),
  freeInk: 'oklch(90.1% 0.076 70.697)',
  freeLine: BlockColors.withAlpha('oklch(75% 0.183 55.934)', 0.7),
  filled: BlockColors.withAlpha(SUCCESS, 0.2),
  filledInk: SUCCESS,
  /** The card color at 40%, for a room with nothing booked. */
  empty: '#0d0e1166',
  /** The card color at 60%, for a patient on the waitlist. */
  waiter: '#0d0e1199',
};
