/**
 * The options of `InlineEdit`. Web and native take the same shape. `Host` is
 * the view helper each host hands to `renderValue` and `Content` what it
 * accepts back.
 */
export type InlineEditOptions<M, Host, Content> = {
  /** Tells two fields in one view apart. */
  readonly key?: string | undefined;
  readonly value: string;
  readonly onConfirm: (value: string) => M | undefined;
  readonly onCancel?: (() => M | undefined) | undefined;
  /** Default `"Click to edit"`. */
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
  readonly inputClassName?: string | undefined;
  /** The generic words, in English by default: `Confirm` and `Cancel`. */
  readonly labels?:
    | { readonly confirm?: string | undefined; readonly cancel?: string | undefined }
    | undefined;
  /** Builds the shown value with the component's own view helper. */
  readonly renderValue?: ((h: Host, value: string) => Content) | undefined;
};
