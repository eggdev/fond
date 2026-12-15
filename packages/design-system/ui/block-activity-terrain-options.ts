import type { OpenHours } from '@repo/design-system/ui/block-activity-terrain-data';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** One figure of the week, such as bookings: a count per day and hour. */
export type ActivityFigure = {
  readonly id: string;
  readonly label: string;
  /** Plural, as a sentence says it: `bookings`, `check-ins`. */
  readonly noun: string;
  /** Counts by day, Monday first, and hour, 0 to 23. */
  readonly counts: ReadonlyArray<ReadonlyArray<number>>;
  /** Change on the week before, in percent. */
  readonly change: number;
};

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export type BlockActivityTerrainLabels = BlockStatusLabels & {
  readonly view: string;
  readonly terrain: string;
  readonly heatmap: string;
  readonly figure: string;
  readonly fewer: string;
  readonly more: string;
  readonly grid: string;
  readonly keysHelp: string;
  readonly touchHelp: string;
  readonly hint: string;
  readonly touchHint: string;
  readonly zoomOut: string;
  readonly zoomIn: string;
  readonly fit: string;
  readonly wholeWeek: string;
  readonly cell: string;
  readonly caption: string;
  readonly day: string;
  readonly total: string;
  readonly busiestHour: string;
  readonly thisWeek: string;
  readonly peakHour: string;
  readonly peakRange: string;
  readonly busiestDay: string;
  readonly up: string;
  readonly down: string;
};

export const activityTerrainLabels: BlockActivityTerrainLabels = {
  ...BlockAnalytics.blockStatusLabels,
  view: 'View',
  terrain: 'Terrain',
  heatmap: 'Heatmap',
  figure: 'Figure',
  fewer: 'Fewer',
  more: 'More',
  grid: '{figure} by day and hour.',
  keysHelp:
    'Arrows move the highlighted hour, Shift and arrows turn, plus and minus zoom, Enter flies in, Escape shows the whole week.',
  touchHelp: 'Drag to turn, tap a column to fly in.',
  hint: 'Drag to turn, pinch to zoom, click a column to fly in.',
  touchHint: 'Drag to turn, tap a column to fly in.',
  zoomOut: 'Zoom out',
  zoomIn: 'Zoom in',
  fit: 'Show the whole week',
  wholeWeek: 'Showing the whole week of {noun}.',
  cell: '{day}, {hour}: {count} {noun}.',
  caption: '{figure} by day, {total} in total',
  day: 'Day',
  total: 'Total',
  busiestHour: 'Busiest hour',
  thisWeek: '{figure} this week',
  peakHour: 'Peak hour',
  peakRange: '{from} to {to}',
  busiestDay: 'Busiest day',
  up: 'Up',
  down: 'Down',
};

/**
 * The options of `BlockActivityTerrain`: a week of hourly counts for one or
 * more figures, as a 3D terrain that flattens into a heatmap. The caller owns
 * the counts; the figure picked, the view and the camera stay inside. Web and
 * native take the same shape.
 */
export type BlockActivityTerrainOptions<M> = BlockStatusOptions<M> & {
  /** Tells two terrains in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  /** Such as the week and the places: `Week of 26 October 2026, every clinic`. */
  readonly subtitle?: string | undefined;
  readonly figures: ReadonlyArray<ActivityFigure>;
  /** The first and last open hour of each day, Monday first. Left out, every hour is open. */
  readonly openHours?: OpenHours | undefined;
  readonly defaultFigure?: string | undefined;
  readonly onFigureChange?: ((figure: string) => M | undefined) | undefined;
  readonly defaultMode?: 'terrain' | 'heatmap' | undefined;
  readonly labels?: Partial<BlockActivityTerrainLabels> | undefined;
};
