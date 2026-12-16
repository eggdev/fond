import type { AdvancedPieCenterContent } from '@repo/design-system/ui/chart-options';
import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';

/** One ring: how far `value` has come toward `maxValue`. */
export type RingDatum = {
  readonly label: string;
  readonly value: number;
  readonly maxValue: number;
  readonly color?: string;
};

/** @public */
export type RingChartOptions<Message = unknown> = {
  /** The first item is the outermost ring. */
  readonly data?: ReadonlyArray<RingDatum>;
  /** The side of the square plot in px. */
  readonly size?: number;
  /** The radius of the hole inside the innermost ring. */
  readonly baseInnerRadius?: number;
  /** The thickness of each ring. */
  readonly strokeWidth?: number;
  /** The space between two rings. */
  readonly ringGap?: number;
  readonly lineCap?: 'round' | 'butt';
  /** Lights the inspected ring on web. Native keeps the plain ring. */
  readonly glow?: boolean;
  readonly hoveredIndex?: number | null;
  readonly onHoverChange?: (index: number | null) => Message;
  /** The text in the hole, as the donut's center. */
  readonly center?: AdvancedPieCenterContent;
  readonly ariaLabel?: string;
};

const [indigo = '', cyan = '', amber = ''] = SpecialtyChartShared.specialtyPalette;

export const ringData: ReadonlyArray<RingDatum> = [
  { label: 'Move', value: 420, maxValue: 600, color: indigo },
  { label: 'Exercise', value: 24, maxValue: 30, color: cyan },
  { label: 'Stand', value: 9, maxValue: 12, color: amber },
];

export const ringShuffleData: ReadonlyArray<RingDatum> = [
  { label: 'Move', value: 180, maxValue: 600, color: indigo },
  { label: 'Exercise', value: 12, maxValue: 30, color: cyan },
  { label: 'Stand', value: 11, maxValue: 12, color: amber },
];
