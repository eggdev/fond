import { rng } from '@repo/design-system/fixtures/random';
import type { AccountSignal } from '@repo/design-system/ui/block-account-health-options';
import type { BlockRangeOption } from '@repo/design-system/ui/block-range-picker-options';
import { Bell, Calendar, Globe, MessageSquare, Users } from 'lucide';

/** Sample account for BlockAccountHealth, for the gallery, the tests and the journeys. */
export const accountHealthAccount = {
  title: 'Calder and Wren Physiotherapy',
  subtitle: 'Group plan, 5 clinics',
  score: 58,
  renewal: { date: '2026-12-12', daysLeft: 42, termDays: 365 },
  nextStep: 'Call Tomas Lindqvist by Nov 14 about staff sign-ins',
};

export const accountHealthPeriods: ReadonlyArray<BlockRangeOption> = [
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
];

/** The score's change over each period, in points. */
export const accountScoreChange = (period: string) => (period === '90' ? -9 : -4);

/** The summaries "Write again" cycles through. */
export const accountSummaries: ReadonlyArray<string> = [
  'Bookings fell 26.2% in 90 days and fewer staff sign in. Patients still book online.',
  'Staff sign-ins are down 26.3% and 6 support requests are open. Reminders still arrive.',
  'Bookings keep falling while support requests climb. Online booking is holding steady.',
];

type Sample = Omit<AccountSignal, 'change' | 'trend'> & {
  readonly change: Readonly<globalThis.Record<string, number>>;
  readonly seed: number;
};

const SAMPLES: ReadonlyArray<Sample> = [
  {
    id: 'bookings',
    label: 'Bookings made',
    icon: Calendar,
    value: '395 a week',
    status: 'risk',
    change: { '30': -12.6, '90': -26.2 },
    seed: 3,
  },
  {
    id: 'staff',
    label: 'Staff signing in',
    icon: Users,
    value: '14 a day',
    status: 'watch',
    change: { '30': -10.1, '90': -26.3 },
    seed: 7,
  },
  {
    id: 'support',
    label: 'Support requests',
    icon: MessageSquare,
    value: '6 open',
    status: 'watch',
    change: { '30': 27.3, '90': 200 },
    seed: 11,
  },
  {
    id: 'reminders',
    label: 'Reminders sent',
    icon: Bell,
    value: '98.5%',
    status: 'good',
    change: { '30': 0.1, '90': 0.4 },
    seed: 17,
  },
  {
    id: 'online',
    label: 'Booked online',
    icon: Globe,
    value: '62.5%',
    status: 'good',
    change: { '30': 3.6, '90': 15.1 },
    seed: 23,
  },
];

/** A noisy daily trend that ends in the direction of `change`; a large rise is capped to keep it on the page. */
const trendOf = (seed: number, days: number, change: number): ReadonlyArray<number> => {
  const next = rng(seed);
  const end = change >= 0 ? 1 + Math.min(change, 60) / 100 : 1 / (1 + Math.abs(change) / 100);
  return globalThis.Array.from(
    { length: days },
    (_, i) => 1 + ((end - 1) * i) / (days - 1) + (next() - 0.5) * 0.09,
  );
};

/** The five signals over a period, `30` or `90` days. */
export const accountSignalsFor = (period: string): ReadonlyArray<AccountSignal> =>
  SAMPLES.map(({ seed, change, ...s }) => {
    const pct = change[period] ?? 0;
    return { ...s, change: pct, trend: trendOf(seed, period === '90' ? 90 : 30, pct) };
  });
