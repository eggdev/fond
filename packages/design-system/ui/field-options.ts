import type { SurfacePartOptions } from '@repo/design-system/ui/options';

export type LabelOptions = SurfacePartOptions & {
  readonly htmlFor?: string | undefined;
  readonly disabled?: boolean | undefined;
};
export type FieldOptions<Control> = LabelOptions & {
  readonly label?: string | undefined;
  readonly description?: string | undefined;
  readonly error?: string | undefined;
  readonly required?: boolean | undefined;
  readonly optional?: boolean | undefined;
  readonly attrs?: Readonly<globalThis.Record<string, string | undefined>>;
  /** The generic words, in English by default: `(optional)` beside the label, and `Required` and `Optional` in the native hint. */
  readonly labels?:
    | {
        readonly optional?: string | undefined;
        readonly required?: string | undefined;
        readonly optionalHint?: string | undefined;
      }
    | undefined;
  /** A short count at the end of the note row, such as `12/280` for a text area with a limit. */
  readonly count?: string | undefined;
  readonly children: Control;
};
export type FormValues = Readonly<globalThis.Record<string, unknown>>;
export type FormErrors = Readonly<globalThis.Record<string, string | undefined>>;
export type FormOptions<M, V extends FormValues, Context, Content> = {
  readonly key?: string;
  readonly defaultValues: V;
  readonly resolver?: (values: V) => FormErrors;
  readonly onSubmit?: (values: V) => M | undefined;
  readonly onInvalid?: (errors: FormErrors) => M | undefined;
  /** True while a submit is in flight: the submit button is disabled and a second submit is ignored. */
  readonly submitting?: boolean;
  readonly view: (form: Context) => Content;
};

export type InputAttributes = Readonly<globalThis.Record<string, string | undefined>>;
export type PasswordInputOptions = SurfacePartOptions & {
  readonly key?: string;
  readonly attrs?: InputAttributes;
};
export type SearchInputOptions<M> = SurfacePartOptions & {
  readonly value?: string;
  readonly onInput?: (value: string) => M | undefined;
  readonly onClear?: () => M | undefined;
  readonly attrs?: InputAttributes;
};
export type NumberInputOptions<M> = SurfacePartOptions & {
  readonly value?: number;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly variant?: 'default' | 'pill';
  readonly disabled?: boolean;
  readonly decrementLabel?: string;
  readonly incrementLabel?: string;
  readonly attrs?: InputAttributes;
  readonly onChange?: (value: number) => M | undefined;
};
export type TagInputOptions<M> = PasswordInputOptions & {
  readonly value?: ReadonlyArray<string>;
  readonly onChange?: (tags: string[]) => M | undefined;
  readonly placeholder?: string;
  readonly maxTags?: number;
  readonly disabled?: boolean;
};
