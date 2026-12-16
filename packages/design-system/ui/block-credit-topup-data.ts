export const CREDITS_PER_DAY = 84;
const CUSTOM_RATE = 0.018;
export const SLIDER_MIN = 500;
export const SLIDER_MAX = 20_000;

export type CreditPack = {
  readonly id: string;
  readonly credits: number;
  readonly bonus: number;
  readonly price: number;
};

export const PACKS: ReadonlyArray<CreditPack> = [
  { id: 'p1', credits: 1000, bonus: 0, price: 20 },
  { id: 'p5', credits: 5000, bonus: 500, price: 90 },
  { id: 'p12', credits: 12_000, bonus: 2000, price: 200 },
];

export const CARDS = ['Visa ending 4242', 'Mastercard ending 4444'] as const;

export const USAGE: ReadonlyArray<{ readonly height: number; readonly weekend: boolean }> = [
  { height: 38, weekend: true },
  { height: 88, weekend: false },
  { height: 92, weekend: false },
  { height: 98, weekend: false },
  { height: 94, weekend: false },
  { height: 100, weekend: false },
  { height: 40, weekend: true },
  { height: 36, weekend: true },
  { height: 94, weekend: false },
  { height: 100, weekend: false },
  { height: 90, weekend: false },
  { height: 98, weekend: false },
  { height: 93, weekend: false },
  { height: 46, weekend: true },
];

export const TOPUP_BLUE = 'oklch(0.71 0.14 252)';
export const TOPUP_GREEN = 'oklch(0.76 0.15 152 / 0.8)';

const usdFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const intFormat = new Intl.NumberFormat('en-US');

export const usd = (dollars: number): string => usdFormat.format(dollars);
const cents = (dollars: number): number => Math.round(dollars * 100) / 100;
export const int = (n: number): string => intFormat.format(n);

/** The order for a selected pack, or for a custom amount (`pack` is `custom`). */
export function quote(pack: string, custom: number) {
  const found = PACKS.find((x) => x.id === pack);
  if (found !== undefined) {
    return { credits: found.credits, bonus: found.bonus, total: found.price };
  }
  return { credits: custom, bonus: 0, total: cents(custom * CUSTOM_RATE) };
}
