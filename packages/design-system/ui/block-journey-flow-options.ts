import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** One source of people: how many reached each step, in step order. */
export type JourneyChannel = {
  readonly id: string;
  readonly name: string;
  readonly counts: ReadonlyArray<number>;
};

/** One step of the funnel. Every step after the first names the drop before it. */
export type JourneyStep = {
  readonly id: string;
  /** Such as `Picked a time`. */
  readonly name: string;
  /** In a sentence, such as `picked a time`. */
  readonly verb: string;
  readonly drop?:
    | {
        readonly id: string;
        /** The drop node, such as `No time picked`. */
        readonly name: string;
        /** A drop sentence's start, such as `Left before picking a time`. */
        readonly lead: string;
        /** Where people drop, such as `picking a time`. */
        readonly place: string;
      }
    | undefined;
};

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export type BlockJourneyFlowLabels = BlockStatusLabels & {
  readonly channel: string;
  readonly all: string;
  /** The last KPI: the share of the first step who reached the last. */
  readonly conversion: string;
  readonly biggestDrop: string;
  readonly channelSummary: string;
  readonly channelOption: string;
  readonly firstStep: string;
  readonly stepOption: string;
  readonly dropSentence: string;
  readonly wentOn: string;
  readonly keysHelp: string;
};

export const journeyFlowLabels: BlockJourneyFlowLabels = {
  ...BlockAnalytics.blockStatusLabels,
  channel: 'Channel',
  all: 'All',
  conversion: 'Conversion',
  biggestDrop: 'The biggest drop is at {place}.',
  channelSummary:
    '{name}: {first} {firstVerb}, {last} {lastVerb}, {pct}. The biggest drop is at {place}.',
  channelOption: '{name}: {first} {firstVerb}, {share} of all. {last} {lastVerb}.',
  firstStep: '{name}: {count} people from all channels.',
  stepOption: '{name}: {count} people, {share} of everyone.',
  dropSentence: '{lead}: {lost} people, {share} of the {count} who {verb}.',
  wentOn: '{count} of the {prev} who {verb} also {next}, {pct}.',
  keysHelp:
    'Use the arrow keys to trace a channel or a step, Enter to keep the trace, Escape to clear it.',
};

/**
 * The options of `BlockJourneyFlow`: people from each channel through the
 * steps of a funnel, with the drop before each step, as a flow diagram. The
 * caller owns the counts. Web and native take the same shape.
 */
export type BlockJourneyFlowOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly channels: ReadonlyArray<JourneyChannel>;
  readonly steps: ReadonlyArray<JourneyStep>;
  /** What the diagram is, for a screen reader. */
  readonly diagramLabel: string;
  /** The channel picked at first, or `all`. */
  readonly defaultChannel?: string | undefined;
  readonly onChannelChange?: ((channel: string) => M | undefined) | undefined;
  readonly labels?: Partial<BlockJourneyFlowLabels> | undefined;
};
