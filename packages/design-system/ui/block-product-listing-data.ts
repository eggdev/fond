import { formatHex8, interpolate } from 'culori';
import { Match } from 'effect';

export type ToneId = 'sage' | 'navy' | 'plum' | 'teal' | 'sand' | 'graphite';

export const TONES: Readonly<
  globalThis.Record<ToneId, { readonly name: string; readonly css: string }>
> = {
  sage: { name: 'Sage', css: 'oklch(0.72 0.08 150)' },
  navy: { name: 'Navy', css: 'oklch(0.42 0.1 260)' },
  plum: { name: 'Plum', css: 'oklch(0.5 0.13 340)' },
  teal: { name: 'Teal', css: 'oklch(0.62 0.1 200)' },
  sand: { name: 'Sand', css: 'oklch(0.86 0.045 80)' },
  graphite: { name: 'Graphite', css: 'oklch(0.4 0.012 260)' },
};

export const TONE_ORDER: ReadonlyArray<ToneId> = [
  'sage',
  'navy',
  'plum',
  'teal',
  'sand',
  'graphite',
];

export const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL'] as const;

export type GarmentKind = 'top' | 'trousers' | 'coat' | 'clog' | 'cap' | 'socks';

export type Product = {
  readonly id: string;
  readonly name: string;
  readonly fabric: string;
  readonly price: number;
  readonly kind: GarmentKind;
  readonly tones: ReadonlyArray<ToneId>;
  readonly sizes: ReadonlyArray<string>;
  readonly inStock: boolean;
  /** 1 is the newest. */
  readonly newest: number;
};

export const PRODUCTS: ReadonlyArray<Product> = [
  {
    id: 'scrub-top',
    name: 'Everyday scrub top',
    fabric: 'Stretch cotton blend',
    price: 38,
    kind: 'top',
    tones: ['sage', 'navy', 'plum'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    inStock: true,
    newest: 4,
  },
  {
    id: 'scrub-trousers',
    name: 'Tapered scrub trousers',
    fabric: 'Recycled poly twill',
    price: 42,
    kind: 'trousers',
    tones: ['navy', 'graphite', 'sage'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    inStock: true,
    newest: 6,
  },
  {
    id: 'short-coat',
    name: 'Short consulting coat',
    fabric: 'Brushed cotton drill',
    price: 64,
    kind: 'coat',
    tones: ['sand', 'teal'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    inStock: true,
    newest: 2,
  },
  {
    id: 'ward-clog',
    name: 'Ward clog',
    fabric: 'Washable foam',
    price: 72,
    kind: 'clog',
    tones: ['teal', 'graphite', 'plum'],
    sizes: ['S', 'M', 'L', 'XL'],
    inStock: false,
    newest: 9,
  },
  {
    id: 'theatre-cap',
    name: 'Tie-back theatre cap',
    fabric: 'Cotton poplin',
    price: 14,
    kind: 'cap',
    tones: ['plum', 'teal', 'sage', 'navy'],
    sizes: ['S', 'M', 'L'],
    inStock: true,
    newest: 1,
  },
  {
    id: 'support-socks',
    name: 'Long-shift support socks',
    fabric: 'Merino and nylon',
    price: 18,
    kind: 'socks',
    tones: ['navy', 'sand'],
    sizes: ['S', 'M', 'L'],
    inStock: true,
    newest: 7,
  },
  {
    id: 'warm-up-jacket',
    name: 'Warm-up scrub jacket',
    fabric: 'Brushed jersey',
    price: 56,
    kind: 'top',
    tones: ['graphite', 'navy'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    inStock: false,
    newest: 3,
  },
  {
    id: 'jogger-trousers',
    name: 'Jogger scrub trousers',
    fabric: 'Stretch cotton blend',
    price: 46,
    kind: 'trousers',
    tones: ['plum', 'teal'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    inStock: true,
    newest: 5,
  },
  {
    id: 'clinic-coat',
    name: 'Long clinic coat',
    fabric: 'Organic cotton drill',
    price: 78,
    kind: 'coat',
    tones: ['sand', 'sage'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    inStock: true,
    newest: 8,
  },
];

export const PRODUCT_SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price, low to high' },
  { value: 'price-desc', label: 'Price, high to low' },
  { value: 'newest', label: 'Newest' },
] as const;

export const PRICE_MIN = 0;
export const PRICE_MAX = 80;
export const MIN_GAP = 10;
export const FLASH_MS = 1800;

export const usd0 = (n: number) => `$${Math.round(n)}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export type ProductFilters = {
  readonly lo: number;
  readonly hi: number;
  readonly tones: ReadonlyArray<string>;
  readonly sizes: ReadonlyArray<string>;
  readonly inStock: boolean;
};

export function visibleProducts(filters: ProductFilters, sort: string): ReadonlyArray<Product> {
  const kept = PRODUCTS.filter(
    (p) =>
      p.price >= filters.lo &&
      p.price <= filters.hi &&
      (filters.tones.length === 0 || p.tones.some((t) => filters.tones.includes(t))) &&
      (filters.sizes.length === 0 || p.sizes.some((s) => filters.sizes.includes(s))) &&
      (!filters.inStock || p.inStock),
  );
  return Match.value(sort).pipe(
    Match.when('price-asc', () => kept.toSorted((a, b) => a.price - b.price)),
    Match.when('price-desc', () => kept.toSorted((a, b) => b.price - a.price)),
    Match.when('newest', () => kept.toSorted((a, b) => a.newest - b.newest)),
    Match.orElse(() => kept),
  );
}

export type GarmentPart =
  | readonly ['path', { readonly d: string; readonly fill: string; readonly strokeWidth?: string }]
  | readonly [
      'rect',
      {
        readonly x: string;
        readonly y: string;
        readonly width: string;
        readonly height: string;
        readonly rx?: string;
        readonly fill: string;
      },
    ]
  | readonly [
      'circle',
      { readonly cx: string; readonly cy: string; readonly r: string; readonly fill: string },
    ];

const TOP_BODY =
  'M30 30 L42 25 Q50 34 58 25 L70 30 L84 50 L74 57 L68 50 L68 98 L32 98 L32 50 L26 57 L16 50 Z';
const COAT_BODY =
  'M32 24 L44 20 L50 30 L56 20 L68 24 L82 46 L74 52 L70 46 L72 108 L28 108 L30 46 L26 52 L18 46 Z';
const TROUSERS = 'M33 22 H67 L72 104 H54 L50 52 L46 104 H28 Z';
const SOCK_A = 'M34 20 H52 V78 Q52 92 38 96 L24 98 Q16 98 16 90 Q16 82 26 80 L34 76 Z';

export const GARMENTS: Readonly<
  globalThis.Record<GarmentKind, readonly [ReadonlyArray<GarmentPart>, ReadonlyArray<GarmentPart>]>
> = {
  top: [
    [
      ['path', { d: TOP_BODY, fill: 'C' }],
      ['path', { d: 'M42 25 L50 40 L58 25', fill: 'D' }],
      ['rect', { x: '36', y: '58', width: '12', height: '11', rx: '1.5', fill: 'D' }],
    ],
    [
      ['path', { d: TOP_BODY, fill: 'C' }],
      ['path', { d: 'M42 25 Q50 30 58 25', fill: 'none' }],
    ],
  ],
  trousers: [
    [
      ['path', { d: TROUSERS, fill: 'C' }],
      ['rect', { x: '33', y: '22', width: '34', height: '7', fill: 'D' }],
      ['path', { d: 'M50 29 V44', fill: 'none' }],
    ],
    [
      ['path', { d: TROUSERS, fill: 'C' }],
      ['rect', { x: '33', y: '22', width: '34', height: '7', fill: 'D' }],
      ['rect', { x: '56', y: '36', width: '9', height: '10', rx: '1.5', fill: 'D' }],
    ],
  ],
  coat: [
    [
      ['path', { d: COAT_BODY, fill: 'L' }],
      ['path', { d: 'M44 20 L50 52 L56 20', fill: 'C' }],
      ['path', { d: 'M50 52 V108', fill: 'none' }],
      ['circle', { cx: '53', cy: '62', r: '1.4', fill: 'D' }],
      ['circle', { cx: '53', cy: '76', r: '1.4', fill: 'D' }],
      ['rect', { x: '34', y: '80', width: '11', height: '9', rx: '1.5', fill: 'C' }],
    ],
    [
      ['path', { d: COAT_BODY, fill: 'L' }],
      ['path', { d: 'M40 70 H60', fill: 'none' }],
    ],
  ],
  clog: [
    [
      ['path', { d: 'M16 84 Q18 60 42 58 L72 56 Q86 58 84 84 Z', fill: 'C' }],
      ['rect', { x: '16', y: '82', width: '68', height: '8', rx: '3', fill: 'D' }],
      ['circle', { cx: '32', cy: '68', r: '2.2', fill: 'D' }],
      ['circle', { cx: '42', cy: '68', r: '2.2', fill: 'D' }],
      ['circle', { cx: '52', cy: '68', r: '2.2', fill: 'D' }],
    ],
    [
      ['path', { d: 'M22 82 Q22 56 46 54 L66 52 Q82 54 80 82 Z', fill: 'C' }],
      ['rect', { x: '22', y: '82', width: '58', height: '8', rx: '3', fill: 'D' }],
    ],
  ],
  cap: [
    [
      ['path', { d: 'M22 70 Q22 38 50 38 Q78 38 78 70 Z', fill: 'C' }],
      ['rect', { x: '20', y: '66', width: '60', height: '9', rx: '4', fill: 'D' }],
      ['circle', { cx: '50', cy: '52', r: '5', fill: 'L' }],
    ],
    [
      ['path', { d: 'M22 70 Q22 38 50 38 Q78 38 78 70 Z', fill: 'C' }],
      ['rect', { x: '20', y: '66', width: '60', height: '9', rx: '4', fill: 'D' }],
      ['path', { d: 'M70 72 L84 82', fill: 'none', strokeWidth: '2.5' }],
    ],
  ],
  socks: [
    [
      ['path', { d: SOCK_A, fill: 'C' }],
      ['path', { d: 'M56 26 H72 V80 Q72 92 60 95 L50 96', fill: 'L' }],
      ['rect', { x: '34', y: '20', width: '18', height: '8', fill: 'D' }],
    ],
    [
      ['path', { d: SOCK_A, fill: 'C' }],
      ['rect', { x: '34', y: '20', width: '18', height: '8', fill: 'D' }],
    ],
  ],
};

function mixHex(a: string, b: string, weightB: number): string {
  return formatHex8(interpolate([a, b], 'oklch')(weightB));
}

export function garmentPalette(tone: string) {
  return {
    base: formatHex8(tone) ?? tone,
    darker: mixHex(tone, 'oklch(0.2 0 0)', 0.22),
    paler: mixHex(tone, 'oklch(1 0 0)', 0.4),
    tile: mixHex('oklch(0.97 0.006 80)', tone, 0.14),
    floor: 'rgba(0, 0, 0, 0.08)',
    outline: 'rgba(54, 58, 66, 0.35)',
  };
}

export function paintGarmentColor(palette: ReturnType<typeof garmentPalette>, f: string): string {
  if (f === 'C') {
    return palette.base;
  }
  if (f === 'D') {
    return palette.darker;
  }
  if (f === 'L') {
    return palette.paler;
  }
  return f;
}
