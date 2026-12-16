export type IxSegmentedOption = {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean | undefined;
};

export type IxSegmentedControlOptions<M> = {
  readonly key?: string | undefined;
  readonly options: ReadonlyArray<IxSegmentedOption>;
  readonly label: string;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onValueChange?: ((value: string) => M | undefined) | undefined;
  readonly className?: string | undefined;
};
