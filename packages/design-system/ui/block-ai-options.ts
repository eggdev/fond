import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { DataSlot } from '@repo/design-system/ui/block-colors';

/**
 * What the AI and agent blocks share: the models a person picks from and the
 * reasoning efforts they run at. Sample models live in fixtures/ai-models.ts.
 */

/** A model a person can pick, compare or run a prompt on. */
export type AiModel = {
  readonly id: string;
  /** Such as `Juniper 3`. */
  readonly name: string;
  /** Who makes it, such as `Kestrel`. The model picker groups by it. */
  readonly maker: string;
  /** One line on what it is good at. */
  readonly blurb: string;
};

/** How hard a model thinks before it answers. */
export type AiEffort = {
  readonly id: string;
  /** Such as `High`. */
  readonly label: string;
  /** Such as `Thorough`. */
  readonly note: string;
};

/**
 * The categorical slot of a model: its place in the list the caller gives, so
 * one model keeps one color wherever the same list is passed.
 */
export const modelSlot = (models: ReadonlyArray<AiModel>, id: string): DataSlot =>
  BlockAnalytics.slotAt(
    Math.max(
      0,
      models.findIndex((m) => m.id === id),
    ),
  );
