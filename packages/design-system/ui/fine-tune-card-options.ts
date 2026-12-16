export type FineTuneLayout = 'row' | 'col' | 'grid';

export type FineTuneFieldName = 'width' | 'height' | 'radius' | 'opacity';

export type FineTuneFieldSpec = {
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly start: number;
  readonly suffix: string;
};

/** Parameter ranges and defaults for `FineTuneCard`. */
export const fineTuneFields: globalThis.Record<FineTuneFieldName, FineTuneFieldSpec> = {
  width: { label: 'W', min: 40, max: 999, start: 324, suffix: '' },
  height: { label: 'H', min: 24, max: 999, start: 96, suffix: '' },
  radius: { label: 'Radius', min: 0, max: 64, start: 28, suffix: '' },
  opacity: { label: 'Opacity', min: 0, max: 100, start: 100, suffix: '%' },
};

export const fineTuneLayouts: ReadonlyArray<FineTuneLayout> = ['row', 'col', 'grid'];

export const defaultFineTuneTarget = 'Flavor card';

export const defaultFineTuneType = 'Select type';

export const defaultFineTuneTypeOptions: ReadonlyArray<string> = ['Seasonal', 'Classic', 'Limited'];

/** Snapshot emitted when the user applies adjusted parameters. */
export type FineTuneSnapshot = {
  readonly layout: FineTuneLayout;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  readonly opacity: number;
  readonly typeValue: string;
};

/** The options of `FineTuneCard`. Web and native take the same shape. */
export type FineTuneCardOptions<M> = {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly target?: string | undefined;
  readonly typeOptions?: ReadonlyArray<string> | undefined;
  readonly className?: string | undefined;
  /** Runs when "Apply" confirms the adjusted parameters. */
  readonly onApply?: ((values: FineTuneSnapshot) => M | undefined) | undefined;
  /** Runs when "Reset" restores the initial parameters. */
  readonly onReset?: (() => M | undefined) | undefined;
};
