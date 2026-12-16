import type { InputAttributes } from '@repo/design-system/ui/field-options';

/** What one slot of a one-time code field draws. */
export type InputOTPSlotState = {
  readonly char: string | null;
  readonly placeholderChar: string | null;
  readonly isActive: boolean;
  readonly hasFakeCaret: boolean;
};

/** Whether the code was checked: `error` and `success` color the slots and show their message. */
export type InputOTPStatus = 'idle' | 'error' | 'success';

/** Which characters the field takes: digits, or letters and digits. */
export type InputOTPMode = 'numeric' | 'alphanumeric';

/** What the field gives its slots: `OTPInputContext` in the `input-otp` library. */
export type InputOTPContext = {
  readonly slots: ReadonlyArray<InputOTPSlotState>;
  /** The field's status, so each slot draws the error or success border. */
  readonly status?: InputOTPStatus | undefined;
  /** The slots share the width of the field. */
  readonly fill?: boolean | undefined;
};

export type InputOTPGroupOptions = {
  readonly className?: string | undefined;
  /** The group takes its share of a `fill` field's width. */
  readonly fill?: boolean | undefined;
};
export type InputOTPSlotOptions = { readonly className?: string | undefined };

/**
 * The options of `InputOTP`. Web and native take the same shape. `Content` is
 * what each host accepts as a child: the slots, groups and separators of `view`.
 *
 * Left out, `view` draws `maxLength` slots, in groups of `groupEvery` with a
 * separator between. A custom `view` draws the slots from the context:
 * `view: (otp) => [InputOTPGroup(h).children(InputOTPSlot(h, otp, 0), ...)]`.
 */
export type InputOTPOptions<M, Content> = {
  /** Tells two fields in one view apart. */
  readonly key?: string | undefined;
  readonly maxLength: number;
  /** Controlled value. */
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => M | undefined) | undefined;
  readonly onComplete?: ((value: string) => M | undefined) | undefined;
  /**
   * A visible label above the slots, which also names the field for a screen
   * reader. Leave it out only when a heading right above names the code.
   */
  readonly label?: string | undefined;
  /** A note under the slots, such as where the code was sent. A status message takes its place. */
  readonly hint?: string | undefined;
  /** Default `idle`. `error` and `success` color the slots and show their message. */
  readonly status?: InputOTPStatus | undefined;
  /** Shown under the slots, with an icon, while `status` is `error`. Default: `labels.error`. */
  readonly errorMessage?: string | undefined;
  /**
   * The code is being checked, as between `onComplete` and the server's
   * answer: the field takes no edit, says it is busy, and the note reads
   * `labels.pending`.
   */
  readonly pending?: boolean | undefined;
  /** The generic words the field shows, in English by default: `error` when no `errorMessage` says why, and `pending` while the code is checked. */
  readonly labels?:
    | { readonly error?: string | undefined; readonly pending?: string | undefined }
    | undefined;
  /** Shown under the slots while `status` is `success`. */
  readonly successMessage?: string | undefined;
  /**
   * `numeric` takes digits and asks for a number pad; `alphanumeric` takes
   * letters and digits and asks for a text keyboard. Left out, the field
   * takes any character and asks for a number pad. `pattern` and `inputMode`
   * override it.
   */
  readonly mode?: InputOTPMode | undefined;
  /** Without a `view`, the slots split into groups of this many, with a separator between. */
  readonly groupEvery?: number | undefined;
  /** Focus the field when it mounts, as on a screen that asks only for the code. */
  readonly autoFocus?: boolean | undefined;
  /** Default `true`: focus the field when `status` turns to `error`, so the user can type the code again. */
  readonly focusOnError?: boolean | undefined;
  /** The slots share the width of the field instead of keeping their own width. */
  readonly fill?: boolean | undefined;
  /** A regular expression source such as `"^[0-9]+$"`. Default: the one `mode` names. */
  readonly pattern?: string | RegExp | undefined;
  readonly placeholder?: string | undefined;
  /** The keyboard to ask for. Default: `"numeric"` (a number pad on native), or `"text"` in `alphanumeric` mode. */
  readonly inputMode?: string | undefined;
  readonly textAlign?: 'left' | 'center' | 'right' | undefined;
  /** Turns pasted text into the text to insert, such as `(text) => text.replace(/\D/g, '')`. */
  readonly pasteTransformer?: ((content: string) => string) | undefined;
  /** Default `"increase-width"`: web makes room for a password manager's badge. `"none"` turns that off. */
  readonly pushPasswordManagerStrategy?: 'increase-width' | 'none' | undefined;
  /** Web only: the `<noscript>` style before the container. `null` draws none; the default is the library's. */
  readonly noScriptCSSFallback?: string | null | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
  readonly containerClassName?: string | undefined;
  /** Attributes of the hidden input, such as `aria-label` and `name`. */
  readonly attrs?: InputAttributes | undefined;
  readonly view?: ((otp: InputOTPContext) => Content) | undefined;
};
