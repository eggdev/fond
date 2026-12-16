import { rng } from '@repo/design-system/fixtures/random';
import { Schema } from 'effect';

/** What a key may do, and how the form words each scope. */
export const SCOPES = [
  { id: 'bookings:read', note: 'See bookings and open slots' },
  { id: 'bookings:write', note: 'Create, move and cancel bookings' },
  { id: 'patients:read', note: 'See patient names and contact details' },
  { id: 'messages:send', note: 'Send reminders by text and email' },
  { id: 'reports:read', note: 'Export visit and revenue reports' },
] as const;

/** A key nobody has used for this many days is flagged as a candidate to revoke. */
export const UNUSED_DAYS = 90;

export const KeyEnv = Schema.Literals(['live', 'test']);
export type KeyEnv = typeof KeyEnv.Type;

export const ApiKey = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  env: KeyEnv,
  /** The last four characters of the secret: all that is kept once it is hidden. */
  suffix: Schema.String,
  scopes: Schema.Array(Schema.String),
  /** When the key was last used, or `null` if never. */
  used: Schema.NullOr(Schema.Number),
  created: Schema.Number,
  creator: Schema.String,
  calls: Schema.Number,
});
export type ApiKey = typeof ApiKey.Type;

// The samples all live on one clock, so "Used today" and "4 hours ago" mean the
// same on every run: 11 Nov 2026, 14:40 UTC.
const SAMPLE_NOW = Date.UTC(2026, 10, 11, 14, 40, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const ago = (parts: { readonly days?: number; readonly minutes?: number }): number =>
  SAMPLE_NOW - (parts.days ?? 0) * DAY - (parts.minutes ?? 0) * MINUTE;

/** The key a new secret creates is dated now, on the sample clock. */
export const NOW = ago({});

export const INITIAL_KEYS: ReadonlyArray<ApiKey> = [
  {
    id: 'k1',
    name: 'Booking page widget',
    env: 'live',
    suffix: '3f9a',
    scopes: ['bookings:read', 'bookings:write'],
    used: ago({ minutes: 12 }),
    created: Date.UTC(2026, 7, 4),
    creator: 'Priya Natarajan',
    calls: 18_420,
  },
  {
    id: 'k2',
    name: 'Reminder sender',
    env: 'live',
    suffix: 'b21e',
    scopes: ['patients:read', 'messages:send'],
    used: ago({ days: 1 }),
    created: Date.UTC(2026, 4, 12),
    creator: 'Tom Okafor',
    calls: 6310,
  },
  {
    id: 'k3',
    name: 'Monthly report export',
    env: 'live',
    suffix: '70cd',
    scopes: ['reports:read'],
    used: ago({ days: 143 }),
    created: Date.UTC(2026, 0, 2),
    creator: 'Ana Ruiz',
    calls: 0,
  },
  {
    id: 'k4',
    name: 'Staging checks',
    env: 'test',
    suffix: 'a71c',
    scopes: ['bookings:read', 'bookings:write', 'patients:read'],
    used: ago({ days: 3 }),
    created: Date.UTC(2026, 8, 20),
    creator: 'Priya Natarajan',
    calls: 912,
  },
];

/** Whole days between a past instant and the sample clock. */
export const daysSince = (then: number): number =>
  Math.max(0, Math.floor((SAMPLE_NOW - then) / DAY));

/** `today`, `yesterday`, `3 days ago`: the tail of "Used today". */
export const dayWord = (days: number): string => {
  if (days === 0) {
    return 'today';
  }
  return days === 1 ? 'yesterday' : `${days} days ago`;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `4 Aug 2026`, in UTC so the sample reads the same everywhere. */
export const formatDay = (ms: number): string => {
  const date = new Date(ms);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()] ?? ''} ${date.getUTCFullYear()}`;
};

const TOKEN_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

/**
 * `length` characters from a 32-letter alphabet. Client code may not draw
 * random numbers, so the secret of the Nth key is a seeded draw: the same key
 * always gets the same sample secret.
 */
export const sampleToken = (seed: number, length: number): string => {
  const next = rng(seed * 7919 + 13);
  return globalThis.Array.from(
    { length },
    () => TOKEN_ALPHABET[Math.floor(next() * TOKEN_ALPHABET.length)] ?? 'a',
  ).join('');
};

/** The masked secret of a key: its prefix and the last four characters. */
export const maskedSecret = (key: Pick<ApiKey, 'env' | 'suffix'>): string =>
  `fh_${key.env}_••••${key.suffix}`;

/** The data colors of the status pills and the status words beside an icon. */
export type PillTone = 'success' | 'warning' | 'info';

/**
 * The theme's success and warning tokens are dark enough to sit behind white
 * text, so a pill on a dark card tints with the token and writes in the token
 * mixed toward white.
 */
export const PILL: Readonly<
  globalThis.Record<PillTone, { readonly bg: string; readonly ink: string }>
> = {
  success: { bg: 'oklch(0.45 0.1 150 / 0.25)', ink: 'oklch(0.791 0.038 150)' },
  warning: { bg: 'oklch(0.576 0.1 75 / 0.2)', ink: 'oklch(0.754 0.058 75)' },
  info: { bg: 'oklch(74.6% 0.16 232.661 / 0.15)', ink: 'oklch(82.8% 0.111 230.318)' },
};

/** The ink of an error line. */
export const DANGER_INK = 'oklch(0.795 0.045 25.72)';
/** The ink of the key icon in the header. */
export const KEY_ICON = 'oklch(74.6% 0.16 232.661)';
/** The wash behind a freshly made secret. */
export const REVEAL_WASH = 'oklch(0.45 0.1 150 / 0.1)';
