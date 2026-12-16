import { Match } from 'effect';

const usdFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usdWhole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export const usd = (dollars: number): string => usdFormat.format(dollars);
export const usd0 = (dollars: number): string => usdWhole.format(dollars);
export const cents = (dollars: number): number => Math.round(dollars * 100) / 100;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export type KitKind = 'stand' | 'clock' | 'cards' | 'signs';

export type Supply = {
  readonly id: string;
  readonly name: string;
  readonly note: string;
  readonly price: number;
  readonly kind: KitKind;
};

export const SUPPLIES: ReadonlyArray<Supply> = [
  {
    id: 'stand',
    name: 'Check-in tablet stand',
    note: 'Swivel base, fits 11 inch tablets',
    price: 89,
    kind: 'stand',
  },
  {
    id: 'clock',
    name: 'Queue clock',
    note: 'Wall clock that shows the next patient',
    price: 64,
    kind: 'clock',
  },
  {
    id: 'cards',
    name: 'Appointment cards',
    note: '500 cards printed with your clinic',
    price: 24,
    kind: 'cards',
  },
  {
    id: 'signs',
    name: 'Room sign set',
    note: 'Six door signs with booking codes',
    price: 38,
    kind: 'signs',
  },
];

export const FREE_DELIVERY_FROM = 120;
const DELIVERY_FEE = 9;
export const MAX_QTY = 20;
export const ORDER_ID = 'FH-5521';

export const PROMOS: Readonly<
  globalThis.Record<string, { readonly label: string; readonly rate: number }>
> = {
  FERN10: { label: 'Front desk week, 10% off', rate: 0.1 },
};

export type CartLine = {
  readonly id: string;
  readonly qty: number;
};

export const supplyOf = (id: string) => SUPPLIES.find((s) => s.id === id);

export const totalsOf = (lines: ReadonlyArray<CartLine>, code: string) => {
  const subtotal = cents(lines.reduce((sum, l) => sum + (supplyOf(l.id)?.price ?? 0) * l.qty, 0));
  const promo = PROMOS[code];
  const discount = promo === undefined ? 0 : cents(subtotal * promo.rate);
  const delivery = subtotal === 0 || subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
  return { subtotal, discount, delivery, total: cents(subtotal - discount + delivery) };
};

export const GREEN_COLOR = 'oklch(0.72 0.15 150)';
export const GREEN_SOFT = 'oklch(0.72 0.15 150 / 0.15)';
export const SKY_COLOR = 'oklch(0.746 0.16 232.661)';
export const SKY_SOFT = 'oklch(0.746 0.16 232.661 / 0.15)';

const rRect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 -${r},${r}h-${w - 2 * r}a${r},${r} 0 0 1 -${r},-${r}v-${h - 2 * r}a${r},${r} 0 0 1 ${r},-${r}z`;

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r},${cy}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 -${2 * r},0`;

const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx},${cy}a${rx},${ry} 0 1,0 ${2 * rx},0a${rx},${ry} 0 1,0 -${2 * rx},0`;

export type KitShape = {
  readonly d: string;
  readonly fill?: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
  readonly round?: boolean;
  readonly fillOpacity?: number;
  readonly transform?: string;
};

const BLUE = 'oklch(0.707 0.165 254.624)';
const BLUE_SOFT = 'oklch(0.707 0.165 254.624 / 0.4)';
const VIOLET = 'oklch(0.811 0.111 293.571)';
const VIOLET_SOFT = 'oklch(0.811 0.111 293.571 / 0.4)';
const ORANGE = 'oklch(0.72 0.15 35)';
const ORANGE_40 = 'oklch(0.72 0.15 35 / 0.4)';
const ORANGE_70 = 'oklch(0.72 0.15 35 / 0.7)';
const PINK = 'oklch(0.718 0.202 349.761)';

export function kitShapes(
  kind: KitKind,
  surfaceColor: string,
  mutedColor: string,
): ReadonlyArray<KitShape> {
  const tilt = 'rotate(-8 60 31)';
  return Match.value(kind).pipe(
    Match.when('stand', (): ReadonlyArray<KitShape> => [
      { d: ellipse(60, 74, 26, 6), fill: BLUE_SOFT },
      { d: rRect(56, 44, 8, 30, 3), fill: BLUE },
      { d: rRect(36, 14, 48, 34, 5), fill: BLUE, transform: tilt },
      { d: rRect(41, 19, 38, 24, 2), fill: surfaceColor, transform: tilt },
      { d: rRect(47, 25, 16, 3, 1.5), fill: GREEN_COLOR, transform: tilt },
      { d: rRect(47, 31, 24, 3, 1.5), fill: BLUE_SOFT, transform: tilt },
    ]),
    Match.when('clock', (): ReadonlyArray<KitShape> => [
      { d: circle(60, 38, 26), fill: VIOLET },
      { d: circle(60, 38, 20), fill: surfaceColor },
      { d: 'M60 38V24M60 38l9 6', fill: 'none', stroke: VIOLET, strokeWidth: 3.5, round: true },
      { d: rRect(38, 68, 44, 12, 6), fill: VIOLET_SOFT },
      { d: rRect(45, 72, 30, 4, 2), fill: VIOLET },
    ]),
    Match.when('cards', (): ReadonlyArray<KitShape> => [
      { d: rRect(30, 24, 56, 36, 4), fill: ORANGE_40, transform: 'rotate(-12 58 42)' },
      { d: rRect(32, 26, 56, 36, 4), fill: ORANGE_70, transform: 'rotate(-4 60 44)' },
      { d: rRect(34, 30, 56, 36, 4), fill: ORANGE, transform: 'rotate(5 62 48)' },
      { d: rRect(41, 38, 22, 4, 2), fill: surfaceColor, transform: 'rotate(5 62 48)' },
      {
        d: rRect(41, 46, 34, 3, 1.5),
        fill: surfaceColor,
        fillOpacity: 0.7,
        transform: 'rotate(5 62 48)',
      },
    ]),
    Match.when('signs', (): ReadonlyArray<KitShape> => [
      { d: rRect(18, 30, 26, 34, 4), fill: PINK },
      { d: rRect(47, 20, 26, 44, 4), fill: GREEN_COLOR },
      { d: rRect(76, 34, 26, 30, 4), fill: BLUE },
      { d: circle(31, 42, 5), fill: surfaceColor },
      { d: circle(60, 34, 5), fill: surfaceColor },
      { d: circle(89, 46, 5), fill: surfaceColor },
      { d: rRect(10, 68, 100, 4, 2), fill: mutedColor },
    ]),
    Match.exhaustive,
  );
}
