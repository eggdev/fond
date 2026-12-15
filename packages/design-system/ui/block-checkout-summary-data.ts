const usdFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** `$1,382.40`. Work in cents upstream and pass dollars here. */
export const usd = (dollars: number): string => usdFormat.format(dollars);

/** Round to cents so sums of prices stay exact. */
const cents = (dollars: number): number => Math.round(dollars * 100) / 100;

export const SUBTOTAL = 1382.4;
const TAX_RATE = 0.08875;

export type Promo = {
  readonly label: string;
  readonly discount: (subtotal: number) => number;
};

export const PROMOS: Readonly<globalThis.Record<string, Promo>> = {
  SPRING15: { label: '15% off', discount: (s) => cents(s * 0.15) },
  NEWCLINIC: { label: '$100 off', discount: (s) => Math.min(100, s) },
};

export type SavedCard = {
  readonly id: string;
  readonly name: string;
  readonly note: string;
  readonly expired: boolean;
};

export const CARDS: ReadonlyArray<SavedCard> = [
  { id: 'visa-4242', name: 'Visa ending 4242', note: 'Expires 08/28', expired: false },
  { id: 'card-0019', name: 'Card ending 0019', note: 'Expired 03/26', expired: true },
];

/** The order's amounts for an applied promo code (or none). */
export const totals = (code: string | null) => {
  const promo = code === null ? undefined : PROMOS[code];
  const discount = promo === undefined ? 0 : promo.discount(SUBTOTAL);
  const taxable = cents(SUBTOTAL - discount);
  const tax = cents(taxable * TAX_RATE);
  return { subtotal: SUBTOTAL, discount, tax, total: cents(taxable + tax) };
};
