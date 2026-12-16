export type PlanId = 'solo' | 'practice' | 'group';

export type Plan = {
  readonly id: PlanId;
  readonly name: string;
  /** Most practitioners the plan holds, `Infinity` for no limit. */
  readonly cap: number;
  /** List price per seat per month, in cents. */
  readonly monthlyCents: number;
};

export type PlanSpec = {
  readonly bookings: number;
  readonly rooms: string;
  readonly reminders: string;
  readonly frontDesk: boolean;
  readonly reports: boolean;
};

export type Quote = {
  readonly plan: Plan;
  readonly seats: number;
  readonly seatsCents: number;
  readonly discountCents: number;
  readonly extra: number;
  readonly extraCents: number;
  readonly totalCents: number;
};

export const MAX_PRACTITIONERS = 60;

/** Monthly booking volumes the second slider steps through. */
export const BOOKING_STOPS = [
  250, 500, 1000, 2000, 3500, 5000, 7500, 10_000, 15_000, 20_000, 30_000, 50_000, 75_000,
] as const;

/** Price of a booking above the plan's allowance, in cents. */
const EXTRA_BOOKING_CENTS = 3;

export const YEARLY_DISCOUNT = 0.2;

export const PLANS: ReadonlyArray<Plan> = [
  { id: 'solo', name: 'Solo', cap: 3, monthlyCents: 1400 },
  { id: 'practice', name: 'Practice', cap: 25, monthlyCents: 2400 },
  { id: 'group', name: 'Group', cap: Number.POSITIVE_INFINITY, monthlyCents: 3800 },
];

export const PLAN_SPECS: Readonly<globalThis.Record<PlanId, PlanSpec>> = {
  solo: {
    bookings: 1000,
    rooms: '1',
    reminders: 'Text and email',
    frontDesk: false,
    reports: false,
  },
  practice: {
    bookings: 10_000,
    rooms: '8',
    reminders: 'Text and email',
    frontDesk: true,
    reports: false,
  },
  group: {
    bookings: 50_000,
    rooms: 'No limit',
    reminders: 'Text, email and voice',
    frontDesk: true,
    reports: true,
  },
};

export const SEGMENT_COLORS = [
  'oklch(0.765 0.177 163.223)',
  'oklch(0.707 0.165 254.624)',
  'accent',
] as const;

export const count = (n: number) => n.toLocaleString('en-US');

export const money = (cents: number, trim = false) => {
  const whole = trim && cents % 100 === 0;
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  })}`;
};

export const plural = (n: number, one: string, many: string) =>
  `${count(n)} ${n === 1 ? one : many}`;

const extraBookings = (plan: Plan, bookings: number) =>
  Math.max(0, bookings - PLAN_SPECS[plan.id].bookings);

const fallbackPlan: Plan = {
  id: 'group',
  name: 'Group',
  cap: Number.POSITIVE_INFINITY,
  monthlyCents: 3800,
};

/** The cheapest plan that holds `seats`, with its line items. Ties go to the smaller plan. */
export function quoteFor(seats: number, bookings: number, yearly: boolean): Quote {
  const eligible = PLANS.filter((p) => seats <= p.cap);
  const candidates = (eligible.length > 0 ? eligible : [fallbackPlan]).map((plan) => {
    const extra = extraBookings(plan, bookings);
    const seatsCents = plan.monthlyCents * seats;
    const discountCents = yearly ? Math.round(seatsCents * YEARLY_DISCOUNT) : 0;
    const extraCents = extra * EXTRA_BOOKING_CENTS;
    return {
      plan,
      seats,
      seatsCents,
      discountCents,
      extra,
      extraCents,
      totalCents: seatsCents - discountCents + extraCents,
    };
  });
  let best = candidates[0];
  if (best === undefined) {
    return {
      plan: fallbackPlan,
      seats,
      seatsCents: fallbackPlan.monthlyCents * seats,
      discountCents: 0,
      extra: 0,
      extraCents: 0,
      totalCents: fallbackPlan.monthlyCents * seats,
    };
  }
  for (const candidate of candidates) {
    if (candidate.totalCents < best.totalCents) {
      best = candidate;
    }
  }
  return best;
}

/** Why this plan: the sentence under the plan's name. */
export function quoteReason(q: Quote, bookings: number): string {
  const index = PLANS.findIndex((p) => p.id === q.plan.id);
  const below = index > 0 ? PLANS[index - 1] : undefined;
  if (below === undefined) {
    return q.extra === 0
      ? 'Solo covers your team and every booking.'
      : `Solo covers your team; ${count(q.extra)} extra bookings cost ${money(q.extraCents)}.`;
  }
  if (q.seats > below.cap) {
    return `${below.name} holds up to ${count(below.cap)} practitioners, so ${q.plan.name} is the smallest plan that fits.`;
  }
  return `${below.name} would need ${count(extraBookings(below, bookings))} extra bookings a month, so ${q.plan.name} costs less.`;
}
