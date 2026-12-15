import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** A moment worth stopping at: the playback pauses on it. */
export type ReplayMoment = {
  /** The index of its point in the series. */
  readonly at: number;
  readonly title: string;
  readonly text: string;
};

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export type BlockLineReplayLabels = BlockStatusLabels & {
  readonly today: string;
  readonly typical: string;
  readonly time: string;
  readonly now: string;
  readonly against: string;
  readonly peak: string;
  readonly peakAt: string;
  readonly play: string;
  readonly pause: string;
  readonly speed: string;
  /** A speed button, for a screen reader: `2x speed`. */
  readonly speedOption: string;
  readonly scrub: string;
  readonly moments: string;
  readonly playing: string;
  readonly status: string;
  readonly stoppedAt: string;
};

export const lineReplayLabels: BlockLineReplayLabels = {
  ...BlockAnalytics.blockStatusLabels,
  today: 'Today',
  typical: 'Typical',
  time: 'Time',
  now: 'Now',
  against: 'Against typical',
  peak: 'Peak so far',
  peakAt: 'at {time}',
  play: 'Play',
  pause: 'Pause',
  speed: 'Speed',
  speedOption: '{speed} speed',
  scrub: 'Time of day, {time}',
  moments: 'Key moments',
  playing: 'Playing',
  status: '{time}, {now} against {base} on a typical day.',
  stoppedAt: 'Stopped at {time}, {moment}. {now} against {base} on a typical day.',
};

/**
 * The options of `BlockLineReplay`: a day's series against a typical day,
 * replayed point by point with its key moments. The caller owns the series;
 * playback, speed and the playhead stay inside. Web and native take the
 * same shape.
 */
export type BlockLineReplayOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  /** What the chart is, for a screen reader. */
  readonly chartLabel: string;
  /** The time of the first point, as ISO: `2026-10-29T00:00`. */
  readonly start: string;
  /** Minutes between points. */
  readonly stepMinutes: number;
  /** One value per point, oldest first. */
  readonly today: ReadonlyArray<number>;
  /** The typical value at each point, as long as `today`. */
  readonly typical: ReadonlyArray<number>;
  readonly moments: ReadonlyArray<ReplayMoment>;
  readonly labels?: Partial<BlockLineReplayLabels> | undefined;
};
