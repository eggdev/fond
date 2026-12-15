import * as BlockColors from '@repo/design-system/ui/block-colors';
import { formatHex8, interpolate } from 'culori';

export const DETAIL_TITLE = 'Willow treatment stool';
export const DETAIL_RATING = 4.6;
export const DETAIL_MAX_QTY = 10;
export const DETAIL_FLASH_MS = 2000;

export const DETAIL_FINISHES = [
  { id: 'sage', name: 'Sage', css: 'oklch(0.7 0.08 150)' },
  { id: 'sand', name: 'Sand', css: 'oklch(0.84 0.05 75)' },
  { id: 'graphite', name: 'Graphite', css: 'oklch(0.42 0.012 260)' },
] as const;

export const DETAIL_SIZES = [
  { id: 'standard', name: 'Standard', span: '46 to 60 cm seat', price: 240 },
  { id: 'tall', name: 'Tall', span: '56 to 76 cm seat', price: 290 },
] as const;

export const DETAIL_REVIEWS = [
  { stars: 5, count: 160, color: BlockColors.hueColors.green.fill },
  { stars: 4, count: 32, color: BlockColors.hueColors.sky.fill },
  { stars: 3, count: 11, color: BlockColors.hueColors.violet.fill },
  { stars: 2, count: 5, color: BlockColors.hueColors.pink.fill },
  { stars: 1, count: 4, color: BlockColors.hueColors.orange.fill },
] as const;

export const DETAIL_REVIEW_TOTAL = DETAIL_REVIEWS.reduce((sum, r) => sum + r.count, 0);

export const STOOL_VIEWS = [
  'The stool from the front',
  'The stool from the side, seat lowered',
  'A close look at the seat and the gas lift',
  'The stool beside a treatment couch',
] as const;

export const DETAIL_ACCORDION_ITEMS = [
  {
    value: 'care',
    title: 'Materials and care',
    body: 'Seamless vinyl seat over high-density foam, wipe clean with any clinical disinfectant. Powder-coated steel base on five soft castors.',
  },
  {
    value: 'size',
    title: 'Size and weight',
    body: 'Seat 38 cm across. The gas lift holds up to 135 kg. The stool weighs 7.2 kg and ships fully assembled.',
  },
  {
    value: 'delivery',
    title: 'Delivery and returns',
    body: 'Free delivery to any clinic in 3 to 5 working days. Return it unused within 30 days and we collect it for free.',
  },
] as const;

export const detailFinishOf = (id: string) =>
  DETAIL_FINISHES.find((f) => f.id === id) ?? DETAIL_FINISHES[0];

export const detailSizeOf = (id: string) =>
  DETAIL_SIZES.find((s) => s.id === id) ?? DETAIL_SIZES[0];

export const detailUsd0 = (n: number) => `$${Math.round(n)}`;
export const detailPlural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

export type StoolPart =
  | readonly [
      'ellipse',
      {
        readonly cx: string;
        readonly cy: string;
        readonly rx: string;
        readonly ry: string;
        readonly fill: string;
      },
    ]
  | readonly [
      'rect',
      {
        readonly x: string;
        readonly y: string;
        readonly width: string;
        readonly height: string;
        readonly fill: string;
      },
    ]
  | readonly [
      'path',
      {
        readonly d: string;
        readonly fill: string;
        readonly strokeWidth: string;
        readonly stroke: string;
      },
    ]
  | readonly [
      'circle',
      { readonly cx: string; readonly cy: string; readonly r: string; readonly fill: string },
    ];

export function stoolParts(seatRy: number): ReadonlyArray<StoolPart> {
  const castor = formatHex8('oklch(0.3 0.01 260)') ?? '#303238ff';
  return [
    [
      'ellipse',
      {
        cx: '50',
        cy: seatRy === 9 ? '42' : '46',
        rx: '28',
        ry: String(seatRy),
        fill: 'C',
      },
    ],
    ['rect', { x: '47', y: '50', width: '6', height: '32', fill: 'D' }],
    [
      'path',
      {
        d: 'M50 82 L28 96 M50 82 L72 96 M50 82 L50 100',
        fill: 'none',
        strokeWidth: '3',
        stroke: 'D',
      },
    ],
    ['circle', { cx: '28', cy: '97', r: '3', fill: castor }],
    ['circle', { cx: '72', cy: '97', r: '3', fill: castor }],
    ['circle', { cx: '50', cy: '101', r: '3', fill: castor }],
  ];
}

function mixHex(a: string, b: string, w: number) {
  return formatHex8(interpolate([a, b], 'oklch')(w));
}

export function stoolPalette(tone: string) {
  return {
    base: formatHex8(tone) ?? tone,
    darker: mixHex(tone, 'oklch(0.2 0 0)', 0.22),
    tile: mixHex('oklch(0.97 0.006 80)', tone, 0.14),
    roomFloor: mixHex('oklch(0.86 0.01 80)', tone, 0.22),
    window: 'rgba(255, 255, 255, 0.7)',
    floor: 'rgba(0, 0, 0, 0.08)',
    outline: 'rgba(54, 58, 66, 0.35)',
  };
}
