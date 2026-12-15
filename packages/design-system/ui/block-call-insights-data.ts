import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { Hue } from '@repo/design-system/ui/block-colors';

/** A tinted chip: a wash of a hue behind ink of the same hue. */
export type Chip = { readonly wash: string; readonly ink: string };

export const chip = (hue: Hue): Chip => ({
  wash: BlockColors.withAlpha(BlockColors.hueColors[hue].fill, 0.2),
  ink: BlockColors.hueColors[hue].ink,
});

/** Tailwind's blue at 500 and 300; the block colors have sky but no blue. */
const blue: Chip = {
  wash: 'oklch(62.3% 0.214 259.815 / 0.2)',
  ink: 'oklch(80.9% 0.105 251.813)',
};

export type Person = {
  readonly name: string;
  readonly org: string;
  readonly hue: Hue;
  /** The dot and the share of the talk-time bar. */
  readonly dot: string;
  readonly share: number;
};

const HANNAH: Person = {
  name: 'Hannah Weber',
  org: 'Lakeside Physio',
  hue: 'sky',
  dot: AgentKit.toneColors.blue.solid,
  share: 44,
};

export const PEOPLE: ReadonlyArray<Person> = [
  HANNAH,
  {
    name: 'Priya Nair',
    org: 'Fernhill',
    hue: 'emerald',
    dot: AgentKit.toneColors.green.solid,
    share: 38,
  },
  {
    name: 'Owen Clarke',
    org: 'Lakeside Physio',
    hue: 'orange',
    dot: AgentKit.toneColors.violet.solid,
    share: 18,
  },
];

export const initialsFor = (name: string): string =>
  name
    .split(' ')
    .map((w) => w.charAt(0))
    .join('');

export type Topic = 'Pricing' | 'Competitor' | 'Objection' | 'Interest';

export const TOPIC_NAMES: ReadonlyArray<Topic> = ['Pricing', 'Competitor', 'Objection', 'Interest'];

export const TOPICS: Readonly<
  globalThis.Record<Topic, { readonly dot: string; readonly pill: Chip }>
> = {
  Pricing: { dot: AgentKit.toneColors.blue.solid, pill: blue },
  Competitor: { dot: AgentKit.toneColors.lilac.solid, pill: chip('violet') },
  Objection: { dot: AgentKit.toneColors.orange.solid, pill: chip('orange') },
  Interest: { dot: AgentKit.toneColors.green.solid, pill: chip('green') },
};

export type Moment = {
  readonly speaker: number;
  readonly topic: Topic;
  /** Seconds into the call. */
  readonly at: number;
  readonly quote: string;
};

export const CALL_SECONDS = 34 * 60 + 20;

const DEFAULT_MOMENT: Moment = {
  speaker: 2,
  topic: 'Pricing',
  at: 11 * 60 + 40,
  quote: 'Paying per practitioner gets expensive once we add our two part-timers.',
};

export const MOMENTS: ReadonlyArray<Moment> = [
  {
    speaker: 0,
    topic: 'Competitor',
    at: 4 * 60 + 12,
    quote:
      'We tried another booking tool last year, and its waitlist never filled a single slot for us.',
  },
  DEFAULT_MOMENT,
  {
    speaker: 2,
    topic: 'Objection',
    at: 19 * 60 + 5,
    quote: 'Moving every patient record across sounds like a month of evenings for us.',
  },
  {
    speaker: 0,
    topic: 'Interest',
    at: 26 * 60 + 30,
    quote: 'If the waitlist fills even three slots a week, it pays for itself.',
  },
  {
    speaker: 0,
    topic: 'Pricing',
    at: 31 * 60 + 15,
    quote: 'Could we start with one clinic and add the second in spring?',
  },
];

export const INITIAL_MOMENT = MOMENTS.indexOf(DEFAULT_MOMENT);

/** A moment by index. The index is always one the block made. */
export const momentAt = (index: number): Moment => MOMENTS.at(index) ?? DEFAULT_MOMENT;

export const personAt = (index: number): Person => PEOPLE.at(index) ?? HANNAH;

/** How long a quote plays, in seconds: about 0.7 s a word and 3 s of lead. */
export const lengthOf = (m: Moment): number =>
  Math.round(AgentKit.tokenize(m.quote).length * 0.7 + 3);

export const BARS = 44;

/** Small seeded generator: the same seed gives the same wave. */
const seeded = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d_2b_79_f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

/** The heights of the 44 bars of a quote's wave, in pixels. */
export const barsFor = (index: number): ReadonlyArray<number> => {
  const next = seeded(7 + index * 31);
  return globalThis.Array.from({ length: BARS }, (_, i) => {
    const swell = 0.45 + 0.55 * Math.abs(Math.sin(i / 5.2 + index));
    return Math.round(8 + next() * 10 + swell * 14);
  });
};

export const STEPS = [
  { text: 'Send pricing for part-time practitioners', owner: 'Priya Nair' },
  { text: 'Book a records import call with onboarding', owner: 'Priya Nair' },
  { text: 'Share the Northgate waitlist results', owner: 'Marcus Hale' },
] as const;

const LOW_RISK = { label: 'Low risk', pill: chip('green') };

const RISK: ReadonlyArray<{ readonly label: string; readonly pill: Chip }> = [
  LOW_RISK,
  { label: 'Medium risk', pill: chip('amber') },
  { label: 'High risk', pill: chip('orange') },
];

/** The risk shown for an index from `riskFor`. */
export const riskAt = (index: number) => RISK.at(index) ?? LOW_RISK;

/** Three open steps and two open steps read as high; one open step as medium; none as low. */
export const riskFor = (open: number): number => {
  if (open === 0) {
    return 0;
  }
  return open === 1 ? 1 : 2;
};

export const SUMMARY =
  'Lakeside runs four rooms and loses about six slots a week to late cancellations. Hannah wants the waitlist; Owen is worried about the price of part-timers and about moving records.';
export const SUMMARY_TOKENS = AgentKit.tokenize(SUMMARY);

/** `m:ss` */
export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** The quote card's wash: the page color at 40% over the card. */
export const CARD_WASH = '#08090a66';

/** The play button, wave bars and a done step's strike use these muted tones. */
export const WAVE_ON = AgentKit.toneColors.blue.solid;
