import type { Plan, PlanId } from '@repo/design-system/ui/block-usage-pricing-data';
import * as BlockUsagePricingData from '@repo/design-system/ui/block-usage-pricing-data';

/** Team sizes the slider steps through. */
export const SEAT_STOPS = [1, 2, 3, 5, 8, 12, 18, 25, 40, 60, 100] as const;

/** Tick labels under the slider, as stop indexes. */
export const SEAT_TICKS: ReadonlyArray<number> = [0, 2, 5, 7, 10];

export type PlanCopy = {
  readonly tagline: string;
  readonly features: ReadonlyArray<string>;
  readonly more: ReadonlyArray<{ readonly from: number; readonly text: string }>;
};

export const PLAN_COPY: Readonly<globalThis.Record<PlanId, PlanCopy>> = {
  solo: {
    tagline: 'One room, a few practitioners',
    features: ['Online booking page', 'Text and email reminders', 'One room calendar'],
    more: [],
  },
  practice: {
    tagline: 'A busy clinic with a front desk',
    features: ['Everything in Solo', 'Up to 8 room calendars', 'Front desk check-in'],
    more: [
      { from: 8, text: 'Shared waiting list across rooms' },
      { from: 18, text: 'Rota planning for part-time staff' },
    ],
  },
  group: {
    tagline: 'Several clinics under one roof',
    features: [
      'Everything in Practice',
      'Unlimited rooms and clinics',
      'Reports across every clinic',
    ],
    more: [
      { from: 25, text: 'Single sign-on for staff' },
      { from: 40, text: 'A named account manager' },
    ],
  },
};

export const fits = (plan: Plan, seats: number): boolean => seats <= plan.cap;

const fallbackPlan: Plan = {
  id: 'group',
  name: 'Group',
  cap: Number.POSITIVE_INFINITY,
  monthlyCents: 3800,
};

export const recommendedPlan = (seats: number): Plan =>
  BlockUsagePricingData.PLANS.find((p) => fits(p, seats)) ?? fallbackPlan;

export const seatCents = (plan: Plan, yearly: boolean): number =>
  Math.round(plan.monthlyCents * (yearly ? 1 - BlockUsagePricingData.YEARLY_DISCOUNT : 1));
