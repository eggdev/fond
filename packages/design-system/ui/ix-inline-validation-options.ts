export type IxValidationStatus = 'idle' | 'pending' | 'valid' | 'invalid';

export type IxValidator = (value: string) => string | null;

export type IxInlineValidationInputType = 'text' | 'email' | 'password' | 'tel' | 'url' | 'search';

export type IxInlineValidationOptions<M> = {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => M | undefined;
  readonly validate: IxValidator;
  readonly hint?: string | undefined;
  readonly id?: string | undefined;
  readonly name?: string | undefined;
  readonly type?: IxInlineValidationInputType | undefined;
  readonly placeholder?: string | undefined;
  readonly autoComplete?: string | undefined;
  readonly inputMode?: string | undefined;
  readonly debounce?: number | undefined;
  readonly reserveLines?: number | undefined;
  readonly disabled?: boolean | undefined;
  readonly required?: boolean | undefined;
  readonly className?: string | undefined;
};
