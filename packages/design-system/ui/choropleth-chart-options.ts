/** A point of a region's outline, as [longitude, latitude] in degrees. */
export type GeoPoint = readonly [number, number];

/** One region of the map: its outline and the two data sets the gallery swaps between. */
export type ChoroplethRegion = {
  readonly id: string;
  readonly name: string;
  readonly value: number;
  readonly next: number;
  /** A closed outline: the first point is the last. */
  readonly ring: ReadonlyArray<GeoPoint>;
};

/** A region as the chart draws it: its outline and the value that colors it. */
export type ChoroplethDatum = {
  readonly id: string;
  readonly name: string;
  readonly value: number;
  readonly ring: ReadonlyArray<GeoPoint>;
};

/** @public */
export type ChoroplethChartOptions<Message = unknown> = {
  readonly data?: ReadonlyArray<ChoroplethDatum>;
  readonly width?: number;
  readonly height?: number;
  /** Colors from low to high; a region's value picks one by `bucketSize`. */
  readonly colors?: ReadonlyArray<string>;
  /** How much value one color step spans. */
  readonly bucketSize?: number;
  readonly valueLabel?: string;
  readonly showGraticule?: boolean;
  /** The inspected region, by index into the data, or null when none is. */
  readonly hoveredIndex?: number | null;
  readonly onHoverChange?: (index: number | null) => Message;
  /** The region the map is zoomed to; null shows the whole map. */
  readonly selectedId?: string | null;
  readonly onSelectChange?: (id: string | null) => Message;
  readonly ariaLabel?: string;
};

/** A sequential indigo ramp; every step keeps 3:1 against the dark page. */
export const choroplethColors = [
  'var(--data-scale-2)',
  'var(--data-scale-3)',
  'var(--data-scale-4)',
  'var(--data-scale-5)',
] as const;

/**
 * A small hand-drawn world map: 14 coarse regions, local so the gallery loads no map from the
 * network. `value` and `next` are the two data sets the gallery swaps between.
 */
export const worldRegions: ReadonlyArray<ChoroplethRegion> = [
  {
    id: 'na',
    name: 'North America',
    value: 420,
    next: 310,
    ring: [
      [-168, 66],
      [-141, 70],
      [-110, 72],
      [-82, 70],
      [-62, 60],
      [-55, 50],
      [-66, 44],
      [-76, 35],
      [-81, 25],
      [-90, 29],
      [-97, 26],
      [-117, 32],
      [-124, 40],
      [-125, 49],
      [-140, 59],
      [-168, 66],
    ],
  },
  {
    id: 'ca',
    name: 'Central America',
    value: 90,
    next: 150,
    ring: [
      [-117, 32],
      [-97, 26],
      [-92, 18],
      [-83, 15],
      [-77, 8],
      [-80, 7],
      [-86, 10],
      [-92, 14],
      [-105, 20],
      [-112, 26],
      [-117, 32],
    ],
  },
  {
    id: 'sa',
    name: 'South America',
    value: 260,
    next: 340,
    ring: [
      [-77, 8],
      [-60, 10],
      [-50, 0],
      [-35, -6],
      [-40, -22],
      [-50, -30],
      [-58, -38],
      [-66, -48],
      [-70, -55],
      [-74, -50],
      [-72, -35],
      [-70, -18],
      [-81, -6],
      [-80, 2],
      [-77, 8],
    ],
  },
  {
    id: 'gl',
    name: 'Greenland',
    value: 30,
    next: 20,
    ring: [
      [-73, 78],
      [-50, 83],
      [-20, 82],
      [-20, 70],
      [-43, 60],
      [-52, 66],
      [-60, 76],
      [-73, 78],
    ],
  },
  {
    id: 'eu',
    name: 'Europe',
    value: 340,
    next: 380,
    ring: [
      [-10, 36],
      [-9, 43],
      [-5, 48],
      [2, 51],
      [8, 56],
      [12, 57],
      [20, 60],
      [28, 70],
      [40, 68],
      [40, 56],
      [30, 45],
      [28, 40],
      [20, 38],
      [12, 38],
      [3, 43],
      [-10, 36],
    ],
  },
  {
    id: 'uk',
    name: 'Britain',
    value: 65,
    next: 70,
    ring: [
      [-6, 50],
      [-5, 58],
      [-2, 59],
      [2, 52],
      [1, 51],
      [-6, 50],
    ],
  },
  {
    id: 'ru',
    name: 'Russia',
    value: 280,
    next: 240,
    ring: [
      [40, 68],
      [60, 77],
      [100, 78],
      [140, 73],
      [178, 66],
      [160, 58],
      [140, 50],
      [120, 53],
      [90, 50],
      [60, 50],
      [40, 56],
      [40, 68],
    ],
  },
  {
    id: 'me',
    name: 'Middle East',
    value: 180,
    next: 220,
    ring: [
      [30, 45],
      [40, 56],
      [60, 50],
      [75, 45],
      [75, 35],
      [62, 25],
      [57, 24],
      [56, 17],
      [43, 12],
      [35, 28],
      [34, 31],
      [36, 36],
      [28, 40],
      [30, 45],
    ],
  },
  {
    id: 'af',
    name: 'Africa',
    value: 310,
    next: 170,
    ring: [
      [-6, 36],
      [10, 37],
      [32, 31],
      [35, 28],
      [43, 12],
      [51, 12],
      [40, -3],
      [40, -15],
      [35, -25],
      [20, -35],
      [18, -34],
      [12, -17],
      [9, -1],
      [8, 4],
      [-8, 4],
      [-17, 14],
      [-17, 21],
      [-6, 36],
    ],
  },
  {
    id: 'sas',
    name: 'South Asia',
    value: 140,
    next: 410,
    ring: [
      [75, 35],
      [88, 28],
      [92, 22],
      [88, 22],
      [80, 10],
      [77, 8],
      [73, 18],
      [68, 23],
      [62, 25],
      [75, 35],
    ],
  },
  {
    id: 'eas',
    name: 'East Asia',
    value: 230,
    next: 90,
    ring: [
      [60, 50],
      [90, 50],
      [120, 53],
      [140, 50],
      [142, 40],
      [130, 33],
      [122, 28],
      [121, 22],
      [108, 21],
      [92, 22],
      [88, 28],
      [75, 35],
      [75, 45],
      [60, 50],
    ],
  },
  {
    id: 'sea',
    name: 'Southeast Asia',
    value: 120,
    next: 260,
    ring: [
      [92, 22],
      [108, 21],
      [110, 12],
      [105, 8],
      [104, 1],
      [100, 5],
      [98, 14],
      [94, 16],
      [92, 22],
    ],
  },
  {
    id: 'au',
    name: 'Australia',
    value: 80,
    next: 120,
    ring: [
      [114, -22],
      [130, -12],
      [142, -11],
      [153, -26],
      [148, -38],
      [135, -35],
      [115, -34],
      [114, -22],
    ],
  },
  {
    id: 'nz',
    name: 'New Zealand',
    value: 12,
    next: 30,
    ring: [
      [172, -35],
      [178, -38],
      [175, -41],
      [167, -46],
      [171, -42],
      [174, -39],
      [172, -35],
    ],
  },
];

/** The map with one of its two data sets as the value. */
export const choroplethDataset = (set: 'value' | 'next'): ReadonlyArray<ChoroplethDatum> =>
  worldRegions.map(({ id, name, ring, ...rest }) => ({ id, name, ring, value: rest[set] }));
