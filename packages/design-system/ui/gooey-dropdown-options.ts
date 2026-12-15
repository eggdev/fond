export type GooeyOption = {
  readonly value: string;
  readonly label: string;
};

/** The options of `GooeyDropdown`. Web and native share this contract. */
export type GooeyDropdownOptions<M> = {
  /** Tells two dropdowns in one view apart. */
  readonly key?: string | undefined;
  readonly options?: ReadonlyArray<GooeyOption> | undefined;
  /** The chosen value when the parent owns it. */
  readonly value?: string | undefined;
  /** The value chosen at first. Defaults to the first option. */
  readonly defaultValue?: string | undefined;
  /** The accessible name of the trigger and the menu. */
  readonly label?: string | undefined;
  readonly onValueChange?: ((value: string) => M | undefined) | undefined;
  readonly className?: string | undefined;
};

/** Illustrative options for the gallery and the defaults. */
export const sampleGooeyOptions: ReadonlyArray<GooeyOption> = [
  { value: 'unlimited', label: 'Unlimited' },
  { value: '30-day', label: '30-day pass' },
  { value: '10-class', label: '10-class pack' },
  { value: 'drop-in', label: 'Drop-in' },
];
