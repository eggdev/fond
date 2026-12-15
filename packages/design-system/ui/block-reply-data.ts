import * as BlockColors from '@repo/design-system/ui/block-colors';
import { Match } from 'effect';

/**
 * What the chat and the prompt box share: the sample models, a small rich-text
 * model for canned replies that streams unit by unit, and the source cards. There
 * is no model behind any of it: a reply is data, and the block that shows it
 * decides how many units have arrived.
 */

// ----- Models ------------------------------------------------------------------------

type EffortId = 'low' | 'medium' | 'high';

export type Effort = { readonly id: EffortId; readonly label: string; readonly note: string };

export const EFFORTS: ReadonlyArray<Effort> = [
  { id: 'low', label: 'Low', note: 'Fastest' },
  { id: 'medium', label: 'Medium', note: 'Balanced' },
  { id: 'high', label: 'High', note: 'Thorough' },
];

export const effortOf = (id: string): Effort =>
  EFFORTS.find((e) => e.id === id) ?? { id: 'medium', label: 'Medium', note: 'Balanced' };

export type ReplyModel = {
  readonly id: string;
  readonly name: string;
  readonly maker: string;
  readonly blurb: string;
  /** The color of its dot, a data color with no token. */
  readonly dot: string;
};

const dotOf = {
  blue: 'oklch(70.7% 0.165 254.624)',
  green: 'oklch(79.2% 0.209 151.711)',
  orange: 'oklch(75% 0.183 55.934)',
  violet: BlockColors.hueColors.violet.ink,
  pink: 'oklch(71.8% 0.202 349.761)',
  amber: BlockColors.hueColors.amber.ink,
};

export const MODELS: ReadonlyArray<ReplyModel> = [
  {
    id: 'juniper-3',
    name: 'Juniper 3',
    maker: 'Kestrel',
    blurb: 'Careful with long clinic records and policy questions.',
    dot: dotOf.blue,
  },
  {
    id: 'larch-flash',
    name: 'Larch Flash',
    maker: 'Brightwater',
    blurb: 'Fast replies for front desk questions.',
    dot: dotOf.green,
  },
  {
    id: 'moss-2',
    name: 'Moss 2',
    maker: 'Tamarind',
    blurb: 'Strong at tables, sums and booking data.',
    dot: dotOf.orange,
  },
  {
    id: 'juniper-3-mini',
    name: 'Juniper 3 Mini',
    maker: 'Kestrel',
    blurb: 'A lighter Juniper for short drafts.',
    dot: dotOf.violet,
  },
  {
    id: 'larch-pro',
    name: 'Larch Pro',
    maker: 'Brightwater',
    blurb: 'Writes warm patient letters.',
    dot: dotOf.pink,
  },
  {
    id: 'moss-2-lite',
    name: 'Moss 2 Lite',
    maker: 'Tamarind',
    blurb: 'Cheap batch work, such as tagging notes.',
    dot: dotOf.amber,
  },
];

export const modelOf = (id: string): ReplyModel =>
  MODELS.find((m) => m.id === id) ??
  MODELS[0] ?? { id, name: id, maker: '', blurb: '', dot: dotOf.blue };

// ----- Rich replies -----------------------------------------------------------------

/** A piece of running text: plain words, a citation number, or inline code. */
export type Run = string | { readonly cite: number } | { readonly code: string };

export type Block =
  | { readonly kind: 'p'; readonly runs: ReadonlyArray<Run> }
  | { readonly kind: 'ol'; readonly items: ReadonlyArray<ReadonlyArray<Run>> }
  | { readonly kind: 'code'; readonly label: string; readonly lines: ReadonlyArray<string> };

/** The words of a string, each with the space around it. */
export const words = (text: string): ReadonlyArray<string> => text.match(/\s*\S+\s*/gu) ?? [];

export const runUnits = (runs: ReadonlyArray<Run>): number =>
  runs.reduce((sum, run) => sum + (typeof run === 'string' ? words(run).length : 1), 0);

/** How many units a block streams as: a word, a citation or a code line each. */
export const blockUnits = (block: Block): number =>
  Match.value(block).pipe(
    Match.discriminatorsExhaustive('kind')({
      p: (b) => runUnits(b.runs),
      ol: (b) => b.items.reduce((sum, item) => sum + runUnits(item), 0),
      code: (b) => b.lines.length,
    }),
  );

export const totalUnits = (blocks: ReadonlyArray<Block>): number =>
  blocks.reduce((sum, b) => sum + blockUnits(b), 0);

const runText = (runs: ReadonlyArray<Run>) =>
  runs
    .map((r) => {
      if (typeof r === 'string') {
        return r;
      }
      return 'cite' in r ? '' : r.code;
    })
    .join(' ')
    .replaceAll(/\s+([.,:;])/gu, '$1')
    .replaceAll(/\s+/gu, ' ')
    .trim();

/** The blocks as plain text, for Copy. */
const blockText = (b: Block): string => {
  if (b.kind === 'p') {
    return runText(b.runs);
  }
  if (b.kind === 'ol') {
    return b.items.map((item, i) => `${i + 1}. ${runText(item)}`).join('\n');
  }
  return b.lines.join('\n');
};

export const plainText = (blocks: ReadonlyArray<Block>): string =>
  blocks.map((b) => blockText(b)).join('\n\n');

// ----- Sources -----------------------------------------------------------------------

export type SourceTone = 'blue' | 'green' | 'orange';

/** The colors of a source: its tile wash and ink, and its dot. Data colors with no token. */
export const SOURCE_COLORS: Readonly<
  globalThis.Record<
    SourceTone,
    { readonly wash: string; readonly ink: string; readonly dot: string }
  >
> = {
  blue: {
    wash: BlockColors.withAlpha('oklch(62.3% 0.214 259.815)', 0.25),
    ink: 'oklch(80.9% 0.105 251.813)',
    dot: dotOf.blue,
  },
  green: {
    wash: BlockColors.withAlpha(BlockColors.hueColors.emerald.fill, 0.25),
    ink: BlockColors.hueColors.emerald.ink,
    dot: dotOf.green,
  },
  orange: {
    wash: BlockColors.withAlpha(BlockColors.hueColors.orange.fill, 0.25),
    ink: BlockColors.hueColors.orange.ink,
    dot: dotOf.orange,
  },
};

export type Source = {
  readonly n: number;
  /** The line over the title: a site, or a place in the workspace. */
  readonly where: string;
  readonly title: string;
  /** A letter for the stacked mark. */
  readonly initial: string;
  readonly tone: SourceTone;
};

export const source = (
  n: number,
  title: string,
  where: string,
  tone: SourceTone,
  initial: string,
): Source => ({
  n,
  title,
  where,
  initial,
  tone,
});

export const formatBytes = (n: number): string => {
  if (n < 1024) {
    return `${n} B`;
  }
  if (n < 1024 * 1024) {
    return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`;
  }
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

/** Accessible dark-surface success ink (matching --success-fg). */
export const SUCCESS = 'oklch(82% 0.14 155)';
