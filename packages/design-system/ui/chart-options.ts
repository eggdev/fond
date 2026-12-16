import type { PieChartName } from '@repo/design-system/ui/pie-chart';
import type { PieGeometryOptions } from '@repo/design-system/ui/pie-geometry';
import type {
  RadarChartName,
  RadarChartOptions as GeometryRadarChartOptions,
} from '@repo/design-system/ui/radar-chart';
import type {
  RadialChartName,
  RadialChartOptions as GeometryRadialChartOptions,
} from '@repo/design-system/ui/radial-chart';

export type PieChartOptions = { readonly name: PieChartName };
export type RadarChartOptions = GeometryRadarChartOptions & {
  readonly name: RadarChartName;
};

/** @public */
export type RadialChartOptions = GeometryRadialChartOptions & {
  readonly name: RadialChartName;
};

/**
 * What a donut hole says: a value and a label, stacked as in the source's two center layouts.
 * @public
 */
export type AdvancedPieCenterContent = {
  readonly value: string;
  readonly label?: string | undefined;
  /** `stat` puts a large bold value above its label. `stacked` puts the label above a smaller value. */
  readonly variant?: 'stat' | 'stacked';
  /** Bolds the value of a `stacked` center, as the source does while a slice is hovered. */
  readonly strong?: boolean;
};

/** @public */
export type AdvancedPieCenterOptions = AdvancedPieCenterContent & {
  /** Radius of the donut hole in px; the text box is two radii less 16px. */
  readonly innerRadius: number;
};

/** @public */
export type AdvancedPieChartOptions<Message = unknown> = PieGeometryOptions & {
  readonly size?: number;
  readonly hoveredIndex?: number | null;
  readonly onHoverChange?: (index: number | null) => Message;
  readonly center?: AdvancedPieCenterContent;
  readonly ariaLabel?: string;
  /** `translate` (default) moves the hovered slice outward, `grow` lengthens it. */
  readonly hoverEffect?: 'translate' | 'grow';
};
/** @public */
export type AdvancedDonutChartOptions = AdvancedPieChartOptions;

/** @public */
export type AdvancedPieLegendOptions<Message = unknown> = {
  readonly items: ReadonlyArray<{
    readonly label: string;
    readonly value: number;
    readonly color: string;
  }>;
  readonly hoveredIndex?: number | null;
  readonly onHoverChange?: (index: number | null) => Message;
};
