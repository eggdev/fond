export type IxFloatingLabelInputType = 'text' | 'email' | 'password' | 'search' | 'tel' | 'url';

export type IxFloatingLabelOptions<M> = {
  readonly key?: string | undefined;
  readonly label: string;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => M | undefined) | undefined;
  readonly onFocus?: (() => M | undefined) | undefined;
  readonly onBlur?: (() => M | undefined) | undefined;
  readonly hint?: string | undefined;
  readonly invalid?: boolean | undefined;
  readonly id?: string | undefined;
  readonly name?: string | undefined;
  readonly type?: IxFloatingLabelInputType | undefined;
  readonly autoComplete?: string | undefined;
  readonly inputMode?: string | undefined;
  readonly maxLength?: number | undefined;
  readonly required?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly className?: string | undefined;
};
