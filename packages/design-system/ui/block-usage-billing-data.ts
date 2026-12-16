import type { IconShape } from '@repo/design-system/ui/options';
import { Mail, MessageSquare, MessageSquareText } from 'lucide';

export const BILLING_DAY = 11;
export const BILLING_DAYS = 30;
export const BILLING_BUDGET = 600;
const BILLING_SPEND: ReadonlyArray<number> = [12, 45, 78, 98, 128, 156, 165, 176, 205, 236, 261];
export const BILLING_SPENT = BILLING_SPEND[BILLING_DAY - 1] ?? 261;
export const BILLING_RATE = BILLING_SPENT / BILLING_DAY;
export const BILLING_PROJECTED = Math.floor(BILLING_RATE * BILLING_DAYS);
export const MAX_ALERTS = 5;

export const BILLING_BLUE = 'oklch(0.707 0.165 254.6)';
export const BILLING_BUDGET_COLOR = 'oklch(0.718 0.202 349.8)';
export const BILLING_ORANGE = 'oklch(0.75 0.183 55.9)';
const BILLING_GREEN = 'oklch(0.792 0.209 151.7)';
export const BILLING_ALERT_COLORS = ['oklch(0.75 0.183 55.9)', 'oklch(0.702 0.183 293.5)'] as const;

export type BillingChannel = {
  readonly id: 'email' | 'chat' | 'text';
  readonly label: string;
  readonly icon: ReadonlyArray<IconShape>;
};

export const BILLING_CHANNELS: ReadonlyArray<BillingChannel> = [
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'chat', label: 'Team chat', icon: MessageSquare },
  { id: 'text', label: 'Text', icon: MessageSquareText },
];

export type BillingPlanId = 'practice' | 'network';

export type BillingPlanDef = {
  readonly id: BillingPlanId;
  readonly name: string;
  readonly price: number;
  readonly texts: number;
  readonly minutes: number;
  readonly gb: number;
  readonly over: { readonly texts: number; readonly minutes: number; readonly gb: number };
};

export const BILLING_PLANS: Readonly<globalThis.Record<BillingPlanId, BillingPlanDef>> = {
  practice: {
    id: 'practice',
    name: 'Practice',
    price: 199,
    texts: 2000,
    minutes: 500,
    gb: 100,
    over: { texts: 0.04, minutes: 0.1, gb: 0.25 },
  },
  network: {
    id: 'network',
    name: 'Network',
    price: 399,
    texts: 10_000,
    minutes: 2500,
    gb: 500,
    over: { texts: 0.03, minutes: 0.08, gb: 0.2 },
  },
};

const BILLING_USAGE = { texts: 1840, minutes: 512, gb: 61 } as const;

export type InvoiceRow = {
  readonly date: string;
  readonly amount: number;
};

export const BILLING_INVOICES: ReadonlyArray<InvoiceRow> = [
  { date: 'Oct 31, 2026', amount: 571 },
  { date: 'Sep 30, 2026', amount: 534 },
  { date: 'Aug 31, 2026', amount: 488 },
];

type MeterTone = 'ok' | 'near' | 'over';

export type MeterItem = {
  readonly id: 'texts' | 'minutes' | 'gb';
  readonly label: string;
  readonly used: number;
  readonly limit: number;
  readonly unit: string;
  readonly overPrice: number;
  readonly per: string;
  readonly tone: MeterTone;
  readonly color: string;
};

export const fmtNum = (n: number) => n.toLocaleString('en-US');
export const fmtUsd0 = (n: number) => `$${fmtNum(Math.round(n))}`;
export const fmtUnitPrice = (n: number) => `$${n.toFixed(2)}`;

function meterTone(used: number, limit: number): MeterTone {
  if (used >= limit) {
    return 'over';
  }
  return used / limit >= 0.9 ? 'near' : 'ok';
}

export function billingMeters(plan: BillingPlanDef): ReadonlyArray<MeterItem> {
  return [
    {
      id: 'texts',
      label: 'Reminder texts',
      used: BILLING_USAGE.texts,
      limit: plan.texts,
      unit: 'texts',
      overPrice: plan.over.texts,
      per: 'text',
      tone: meterTone(BILLING_USAGE.texts, plan.texts),
      color: BILLING_GREEN,
    },
    {
      id: 'minutes',
      label: 'Video visit minutes',
      used: BILLING_USAGE.minutes,
      limit: plan.minutes,
      unit: 'min',
      overPrice: plan.over.minutes,
      per: 'minute',
      tone: meterTone(BILLING_USAGE.minutes, plan.minutes),
      color: BILLING_BUDGET_COLOR,
    },
    {
      id: 'gb',
      label: 'Patient files',
      used: BILLING_USAGE.gb,
      limit: plan.gb,
      unit: 'GB',
      overPrice: plan.over.gb,
      per: 'GB',
      tone: meterTone(BILLING_USAGE.gb, plan.gb),
      color: BILLING_ORANGE,
    },
  ];
}

/** The date a cumulative spend amount is reached at the current daily pace. */
export function reachedOn(amount: number): string {
  if (amount <= BILLING_SPENT) {
    return 'Already passed this period.';
  }
  const day = Math.ceil(amount / BILLING_RATE);
  return day > BILLING_DAYS
    ? 'Not reached this period at the current pace.'
    : `Reached around Nov ${day} at the current pace.`;
}

export type BillingThreshold = {
  readonly key: string;
  readonly value: number;
  readonly color: string;
};

/** Computes SVG paths and coordinates for the spend + projection chart. */
export function buildBillingGeometry(yMax: number, width: number, height: number) {
  const xAtDay = (day: number) => ((day - 1) / (BILLING_DAYS - 1)) * width;
  const yAtValue = (value: number) => (1 - value / yMax) * height;
  const spendPts = BILLING_SPEND.map(
    (v, i) => `${xAtDay(i + 1).toFixed(2)},${yAtValue(v).toFixed(2)}`,
  );
  const spendLine = spendPts.length > 0 ? `M ${spendPts.join(' L ')}` : '';
  const projLine = `M ${xAtDay(BILLING_DAY).toFixed(2)},${yAtValue(BILLING_SPENT).toFixed(2)} L ${xAtDay(BILLING_DAYS).toFixed(2)},${yAtValue(BILLING_RATE * BILLING_DAYS).toFixed(2)}`;
  return { spendLine, projLine, xAtDay, yAtValue };
}
