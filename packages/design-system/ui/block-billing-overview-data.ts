import * as BlockColors from '@repo/design-system/ui/block-colors';

/** The plans an account can switch between. */
export const PLANS = [
  { id: 'solo', name: 'Solo', price: 29, practitioners: 1, texts: 500, gb: 10 },
  { id: 'clinic', name: 'Clinic', price: 89, practitioners: 6, texts: 1500, gb: 50 },
  { id: 'group', name: 'Group', price: 189, practitioners: 20, texts: 5000, gb: 200 },
] as const;

export type Plan = (typeof PLANS)[number];

/** What the account has used this period. */
const USAGE = { practitioners: 5, texts: 1312, gb: 18.4 } as const;

export const INVOICES = [
  { id: 'nov', date: 'Nov 1, 2026', plan: 'Clinic', amount: 89 },
  { id: 'oct', date: 'Oct 1, 2026', plan: 'Clinic', amount: 89 },
  { id: 'sep', date: 'Sep 1, 2026', plan: 'Clinic, part month', amount: 71 },
  { id: 'aug', date: 'Aug 1, 2026', plan: 'Solo', amount: 29 },
] as const;

export type Invoice = (typeof INVOICES)[number];

const usdWhole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const grouped = new Intl.NumberFormat('en-US');

/** `$1,382` for a whole-dollar price. */
export const usd0 = (dollars: number): string => usdWhole.format(dollars);
/** `1,500` for a count. */
export const int = (n: number): string => grouped.format(n);

export const planById = (id: string): Plan => PLANS.find((p) => p.id === id) ?? PLANS[1];

/** The plan above this one, or this one when it is the top plan. */
export const nextPlan = (plan: Plan): Plan =>
  PLANS[Math.min(PLANS.length - 1, PLANS.indexOf(plan) + 1)] ?? plan;

export type UsageState = 'ok' | 'near' | 'over';

/** Share of the allowance used, and the state the bar shows. */
export function usageState(used: number, limit: number): { pct: number; state: UsageState } {
  const pct = limit === 0 ? 100 : (used / limit) * 100;
  let state: UsageState = 'ok';
  if (pct > 100) {
    state = 'over';
  } else if (pct >= 80) {
    state = 'near';
  }
  return { pct: Math.min(100, pct), state };
}

/** `MM/YY` that is a real month. Returns null when it is not. */
export function parseExpiry(raw: string): string | null {
  const m = /^(\d{2})\s*\/?\s*(\d{2})$/u.exec(raw.trim());
  if (m === null) {
    return null;
  }
  const [, mm = '', yy = ''] = m;
  const month = Number(mm);
  return month >= 1 && month <= 12 ? `${mm}/${yy}` : null;
}

/** The card number as digits only. */
export const cardDigits = (raw: string): string => raw.replaceAll(/\D/gu, '');

/** A meter of the usage block: what it counts and how it reads. */
export type Meter = {
  readonly id: 'practitioners' | 'texts' | 'files';
  readonly label: string;
  readonly used: number;
  readonly limit: number;
  readonly usedText: string;
  readonly limitText: string;
};

export function metersFor(plan: Plan): ReadonlyArray<Meter> {
  return [
    {
      id: 'practitioners',
      label: 'Practitioners',
      used: USAGE.practitioners,
      limit: plan.practitioners,
      usedText: `${USAGE.practitioners} seats`,
      limitText: `${plan.practitioners} seats`,
    },
    {
      id: 'texts',
      label: 'Reminder texts',
      used: USAGE.texts,
      limit: plan.texts,
      usedText: `${int(USAGE.texts)} texts`,
      limitText: `${int(plan.texts)} texts`,
    },
    {
      id: 'files',
      label: 'Patient files',
      used: USAGE.gb,
      limit: plan.gb,
      usedText: `${USAGE.gb} GB`,
      limitText: `${plan.gb} GB`,
    },
  ];
}

/** The fill of each meter: blue, green at 80% and orange. */
export const METER_FILL = {
  practitioners: 'oklch(70.7% 0.165 254.624)',
  texts: 'oklch(79.2% 0.209 151.711 / 0.8)',
  files: 'oklch(75% 0.183 55.934)',
} as const;

/** The "Near the limit" pill: yellow ink on a 15% yellow wash. */
export const LIMIT_PILL = {
  bg: 'oklch(85.2% 0.199 91.936 / 0.15)',
  ink: 'oklch(90.5% 0.182 98.111)',
} as const;

/** The card art: blue to teal to violet, corner to corner, with white type. */
export const CARD_ART = {
  stops: [
    ['oklch(70.7% 0.165 254.624)', 0, 1],
    ['oklch(85.5% 0.138 181.071)', 0.5, 0.8],
    ['oklch(70.2% 0.183 293.541)', 1, 1],
  ],
  ink: 'oklch(100% 0 0)',
  shadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
} as const;

/** The web gradient of the card art: corner to corner, mixed in OKLab as the source does. */
export const cardGradientCss = (): string => {
  const stops = CARD_ART.stops
    .map(([c, at, alpha]) => `${alpha === 1 ? c : BlockColors.withAlpha(c, alpha)} ${at * 100}%`)
    .join(', ');
  return `linear-gradient(to bottom right in oklab, ${stops})`;
};
