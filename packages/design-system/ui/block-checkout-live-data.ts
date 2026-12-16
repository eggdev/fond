const usdFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** `$1,382.40`. Work in cents upstream and pass dollars here. */
export const usd = (dollars: number): string => usdFormat.format(dollars);

/** Round to cents so sums of prices stay exact. */
export const cents = (dollars: number): number => Math.round(dollars * 100) / 100;

export type PlanOption = {
  readonly id: string;
  readonly name: string;
  readonly monthly: number;
  readonly blurb: string;
  readonly maxSeats: number;
};

export const PLANS: ReadonlyArray<PlanOption> = [
  { id: 'solo', name: 'Solo', monthly: 14, blurb: 'Booking page and reminders', maxSeats: 5 },
  {
    id: 'practice',
    name: 'Practice',
    monthly: 24,
    blurb: 'Check-in and room calendars',
    maxSeats: 25,
  },
  { id: 'group', name: 'Group', monthly: 38, blurb: 'Every clinic in one account', maxSeats: 100 },
];

export type AddonOption = {
  readonly id: string;
  readonly name: string;
  readonly blurb: string;
  readonly monthly: number;
};

export const ADDONS: ReadonlyArray<AddonOption> = [
  { id: 'texts', name: 'Reminder text pack', blurb: '2,000 more texts a month', monthly: 29 },
  { id: 'rooms', name: 'Extra room calendars', blurb: 'Four more rooms to book', monthly: 15 },
  { id: 'support', name: 'Priority support', blurb: 'Answers within two hours', monthly: 49 },
];

export const YEARLY_DISCOUNT = 0.2;
const TAX_RATE = 0.08;
export const COUPONS: Readonly<globalThis.Record<string, number>> = { WELCOME10: 0.1 };

export type Period = 'monthly' | 'yearly';

/** Everything the order summary shows, from the picked options. */
export const computeOrder = (opts: {
  readonly period: Period;
  readonly plan: string;
  readonly seats: number;
  readonly addons: ReadonlyArray<string>;
  readonly coupon: string | null;
}) => {
  const plan = PLANS.find((p) => p.id === opts.plan) ?? {
    id: 'practice',
    name: 'Practice',
    monthly: 24,
    blurb: 'Check-in and room calendars',
    maxSeats: 25,
  };
  const months = opts.period === 'yearly' ? 12 : 1;
  const seatPrice = cents(
    opts.period === 'yearly' ? plan.monthly * (1 - YEARLY_DISCOUNT) : plan.monthly,
  );
  const planTotal = cents(seatPrice * opts.seats * months);
  const addons = ADDONS.filter((a) => opts.addons.includes(a.id)).map((a) => ({
    ...a,
    total: cents(a.monthly * months),
  }));
  const subtotal = cents(planTotal + addons.reduce((sum, a) => sum + a.total, 0));
  const rate = opts.coupon === null ? 0 : (COUPONS[opts.coupon] ?? 0);
  const discount = cents(subtotal * rate);
  const tax = cents((subtotal - discount) * TAX_RATE);
  return {
    plan,
    months,
    seatPrice,
    planTotal,
    addons,
    subtotal,
    discount,
    tax,
    total: cents(subtotal - discount + tax),
  };
};
