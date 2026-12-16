import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';

export type SankeyNodeDatum = {
  readonly name: string;
  readonly category?: 'source' | 'landing' | 'outcome';
  readonly color?: string;
};
/** A flow of `value` from the node at index `source` to the node at index `target`. */
export type SankeyLinkDatum = {
  readonly source: number;
  readonly target: number;
  readonly value: number;
};
export type SankeyData = {
  readonly nodes: ReadonlyArray<SankeyNodeDatum>;
  readonly links: ReadonlyArray<SankeyLinkDatum>;
};
/** The inspected mark: a node or a link, by index into the data. */
export type SankeyHighlight = { readonly kind: 'node' | 'link'; readonly index: number };

/** @public */
export type SankeyChartOptions<Message = unknown> = {
  readonly data?: SankeyData;
  readonly width?: number;
  readonly height?: number;
  readonly nodeWidth?: number;
  /** The vertical space between two nodes of a column. */
  readonly nodePadding?: number;
  /** The inspected node or link; the flows and nodes it does not touch fade. */
  readonly highlight?: SankeyHighlight | null;
  readonly onHighlightChange?: (highlight: SankeyHighlight | null) => Message;
  readonly ariaLabel?: string;
};

const [indigo = '', cyan = '', , green = '', red = ''] = SpecialtyChartShared.specialtyPalette;

export const sankeyNodes: ReadonlyArray<SankeyNodeDatum> = [
  { name: 'Organic', category: 'source', color: indigo },
  { name: 'Paid', category: 'source', color: indigo },
  { name: 'Referral', category: 'source', color: indigo },
  { name: 'Direct', category: 'source', color: indigo },
  { name: 'Home', category: 'landing', color: cyan },
  { name: 'Pricing', category: 'landing', color: cyan },
  { name: 'Blog', category: 'landing', color: cyan },
  { name: 'Signed up', category: 'outcome', color: green },
  { name: 'Bounced', category: 'outcome', color: red },
];

/** The 14 flows of the source's gallery, each scaled by its own factor. */
const flows = [
  [0, 4, 4200],
  [0, 6, 2600],
  [1, 4, 1800],
  [1, 5, 2400],
  [2, 5, 900],
  [2, 6, 700],
  [3, 4, 1500],
  [3, 5, 600],
  [4, 7, 3100],
  [4, 8, 4400],
  [5, 7, 2500],
  [5, 8, 1400],
  [6, 7, 700],
  [6, 8, 2600],
] as const;

const scaled = (scale: ReadonlyArray<number>): SankeyData => ({
  nodes: sankeyNodes,
  links: flows.map(([source, target, value], index) => ({
    source,
    target,
    value: Math.round(value * (scale[index] ?? 1)),
  })),
});

export const sankeyData = scaled([]);
export const sankeyShuffleData = scaled([
  0.6, 1.4, 1.2, 0.8, 1.5, 0.7, 1.1, 0.9, 1.3, 0.8, 0.7, 1.2, 1.6, 0.9,
]);
