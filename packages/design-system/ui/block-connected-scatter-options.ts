import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** One period of a channel: what it spent, won and earns back. */
export type ScatterPoint = {
  /** The period as an ISO month, such as `2026-10`. */
  readonly period: string;
  readonly spend: number;
  /** Customers won in the period. */
  readonly won: number;
  /** What a customer earns a month, gross. */
  readonly gross: number;
  /** Months for a customer to earn back what winning them cost. */
  readonly months: number;
};

/** A channel and its periods, oldest first. Every channel has the same periods. */
export type ScatterChannel = {
  readonly id: string;
  /** In the picker: `Search ads`. */
  readonly label: string;
  /** In a sentence: `search ads`. */
  readonly name: string;
  readonly points: ReadonlyArray<ScatterPoint>;
};

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export type BlockConnectedScatterLabels = BlockStatusLabels & {
  readonly channel: string;
  readonly cost: string;
  readonly months: string;
  readonly won: string;
  readonly spend: string;
  readonly inTarget: string;
  readonly outOfTarget: string;
  readonly targetZone: string;
  readonly start: string;
  readonly latest: string;
  readonly play: string;
  readonly pause: string;
  readonly period: string;
  readonly target: string;
  readonly chart: string;
  readonly summary: string;
  readonly caption: string;
};

export const connectedScatterLabels: BlockConnectedScatterLabels = {
  ...BlockAnalytics.blockStatusLabels,
  channel: 'Channel',
  cost: 'Cost per customer',
  months: 'Months to earn back',
  won: 'Customers won',
  spend: 'Spend',
  inTarget: 'In target',
  outOfTarget: 'Out of target',
  targetZone: 'Target zone',
  start: 'Start',
  latest: 'Latest',
  play: 'Play',
  pause: 'Pause',
  period: 'Month',
  target: 'Target',
  chart:
    '{cost} against {months}, month by month, for {channel}. The axes start at {costLo} and {monthsLo} months.',
  summary:
    '{period}, {channel}: {cost} to win a customer, earned back in {months} months at {gross} a month.',
  caption: 'Each month for {channel}',
};

/**
 * The options of `BlockConnectedScatter`: each channel's cost to win a
 * customer against the months to earn it back, period by period, with a
 * target zone. Play steps through the periods; the scrubber picks one. The
 * caller owns the figures. Web and native take the same shape.
 */
export type BlockConnectedScatterOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  /** Such as the target: `Target: under $1,500, back in 12 months`. */
  readonly subtitle?: string | undefined;
  readonly channels: ReadonlyArray<ScatterChannel>;
  /** Under `cost` a customer and back within `months` is in target. */
  readonly target: { readonly cost: number; readonly months: number };
  /** An ISO 4217 code, such as `USD`. */
  readonly currency: string;
  readonly defaultChannel?: string | undefined;
  readonly onChannelChange?: ((channel: string) => M | undefined) | undefined;
  readonly labels?: Partial<BlockConnectedScatterLabels> | undefined;
};
