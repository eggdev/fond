export type WheelOption = {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean | undefined;
};

export type WheelColumn = {
  readonly id: string;
  /** The accessible name of the column, such as `Hour`. */
  readonly label: string;
  readonly options: ReadonlyArray<WheelOption>;
  /** Wraps around at the ends. */
  readonly infinite?: boolean | undefined;
  /** The option shown first. Defaults to the first enabled option. */
  readonly defaultValue?: string | undefined;
};

/** The options of `WheelPicker`. Web and native share this contract. */
export type WheelPickerOptions<M> = {
  /** Tells two pickers in one view apart. */
  readonly key?: string | undefined;
  readonly columns: ReadonlyArray<WheelColumn>;
  /** The accessible name of the whole picker, such as `Time`. */
  readonly label?: string | undefined;
  /** The chosen option's value per column id, after every change. */
  readonly onValueChange?:
    | ((values: Readonly<globalThis.Record<string, string>>) => M | undefined)
    | undefined;
  readonly className?: string | undefined;
};

/** Options `"00"` to `"59"` style numbers, zero padded to `pad` digits. */
export const numberOptions = (from: number, to: number, pad = 2): ReadonlyArray<WheelOption> =>
  globalThis.Array.from({ length: to - from + 1 }, (_, i) => {
    const text = String(from + i).padStart(pad, '0');
    return { value: text, label: text };
  });
