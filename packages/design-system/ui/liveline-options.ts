export type LivelineThemeMode = 'light' | 'dark';
export type LivelineMomentum = 'up' | 'down' | 'flat';
export type LivelineBadgeVariant = 'default' | 'minimal';

export type LivelinePoint = {
  readonly time: number;
  readonly value: number;
};

export type LivelineSeries = {
  readonly id: string;
  readonly data: ReadonlyArray<LivelinePoint>;
  readonly value: number;
  readonly color?: string | undefined;
  readonly label?: string | undefined;
};

export type LivelineReferenceLine = {
  readonly value: number;
  readonly label?: string | undefined;
};

export type LivelinePadding = {
  readonly top?: number | undefined;
  readonly right?: number | undefined;
  readonly bottom?: number | undefined;
  readonly left?: number | undefined;
};

export type LivelineOptions<M = never> = {
  readonly key?: string | undefined;
  readonly data?: ReadonlyArray<LivelinePoint> | undefined;
  readonly value?: number | undefined;
  readonly series?: ReadonlyArray<LivelineSeries> | undefined;
  readonly theme?: LivelineThemeMode | undefined;
  readonly color?: string | undefined;
  readonly window?: number | undefined;
  readonly grid?: boolean | undefined;
  readonly badge?: boolean | undefined;
  readonly momentum?: boolean | LivelineMomentum | undefined;
  readonly fill?: boolean | undefined;
  readonly scrub?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly paused?: boolean | undefined;
  readonly emptyText?: string | undefined;
  readonly exaggerate?: boolean | undefined;
  readonly badgeTail?: boolean | undefined;
  readonly badgeVariant?: LivelineBadgeVariant | undefined;
  readonly showValue?: boolean | undefined;
  readonly valueMomentumColor?: boolean | undefined;
  readonly referenceLine?: LivelineReferenceLine | undefined;
  readonly formatValue?: ((v: number) => string) | undefined;
  readonly formatTime?: ((t: number) => string) | undefined;
  readonly padding?: LivelinePadding | undefined;
  readonly pulse?: boolean | undefined;
  readonly seriesToggleCompact?: boolean | undefined;
  readonly lineWidth?: number | undefined;
  readonly label?: string | undefined;
  readonly className?: string | undefined;
  readonly onSeriesToggle?: ((id: string, visible: boolean) => M | undefined) | undefined;
};
