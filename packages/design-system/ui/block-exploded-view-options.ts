import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** The screen the block takes apart: a total with its period switch, a bar per day, recent items and a notice. */
export type ExplodedScreen = {
  /** The status bar: a time and a place. */
  readonly clock: string;
  readonly place: string;
  /** The period switch, the picked one first: `['Week', 'Month']`. */
  readonly periods: readonly [string, string];
  readonly totalLabel: string;
  readonly total: number;
  /** A bar each, in order; heights scale to the largest. */
  readonly bars: ReadonlyArray<{ readonly label: string; readonly value: number }>;
  readonly items: ReadonlyArray<{
    readonly id: string;
    readonly who: string;
    readonly what: string;
    readonly amount: number;
  }>;
  readonly notice: string;
};

/** One of the seven steps of the story, from the whole screen to the layers apart and back. */
export type ExplodedStep = { readonly label: string; readonly text: string };

/** One of the five layers, bottom first: surface, total, chart, items, notice. */
export type ExplodedLayer = { readonly name: string; readonly blurb: string };

/** The words of the block's affordances, with English defaults. */
export type BlockExplodedViewLabels = BlockStatusLabels & {
  readonly frame: string;
  readonly jump: string;
};

export const explodedViewLabels: BlockExplodedViewLabels = {
  ...BlockAnalytics.blockStatusLabels,
  frame: 'Exploded view. Scroll to move through the story.',
  jump: 'Jump to a step',
};

/**
 * The options of `BlockExplodedView`: a screen taken apart layer by layer as
 * the frame scrolls, with a caption per step. The caller owns the screen, the
 * seven steps and the five layers' words. Web and native take the same shape.
 */
export type BlockExplodedViewOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly screen: ExplodedScreen;
  /** An ISO 4217 code, such as `USD`, for the total and the items. */
  readonly currency: string;
  /** Seven steps, in story order. */
  readonly steps: ReadonlyArray<ExplodedStep>;
  /** Five layers, bottom first. */
  readonly layers: ReadonlyArray<ExplodedLayer>;
  /** A step was picked, from the step bar. */
  readonly onStepChange?: ((step: number) => M | undefined) | undefined;
  readonly labels?: Partial<BlockExplodedViewLabels> | undefined;
};
