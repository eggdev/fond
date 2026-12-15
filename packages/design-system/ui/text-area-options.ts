import type { InputOptions } from '@repo/design-system/ui/options';
/** A key chord from the app's shortcut registry: `key` with `mod` (Cmd on Apple, Ctrl elsewhere) and `shift`. */
export type TextAreaShortcut = {
  readonly key: string;
  readonly mod?: boolean | undefined;
  readonly shift?: boolean | undefined;
  /** As the registry shows it, such as `Mod+Enter`. */
  readonly display: string;
};

/**
 * A multi-line text field: a visible label, the box, and a note under it for
 * the description or the error, with a character count when it has a limit.
 */
export type TextAreaFieldOptions<M> = {
  /** The visible label above the box, and the box's accessible name. */
  readonly label: string;
  readonly value: string;
  readonly onUpdate: (value: string) => M;
  /** The box's id, which a label elsewhere or a focus rule can name. Default: one from the label. */
  readonly id?: string | undefined;
  /** An example of the text to write. It never stands in for the label. */
  readonly placeholder?: string | undefined;
  /** A note under the box, such as what the text is for. An error takes its place. */
  readonly description?: string | undefined;
  /** The error under the box, with an icon; it marks the box invalid. */
  readonly error?: string | undefined;
  readonly required?: boolean | undefined;
  readonly optional?: boolean | undefined;
  /** The height in lines. Default 4. */
  readonly rows?: number | undefined;
  /** The most characters the box takes. With it, a count such as `12/280` shows under the box. */
  readonly maxLength?: number | undefined;
  /** Default `true` when `maxLength` is set: show the count of characters used. */
  readonly showCount?: boolean | undefined;
  /** The locale the count's numbers print in, such as `de-DE`. Default: the runtime's. */
  readonly locale?: string | undefined;
  readonly disabled?: boolean | undefined;
  /** Focus the box when it mounts, as on a screen that asks only for this text. */
  readonly autoFocus?: boolean | undefined;
  /** Sent by `submitShortcut` on web, and by the return key on native when `returnKeySends` is set. */
  readonly onSubmit?: M | undefined;
  /**
   * Web: the chord that sends, read from the app's shortcut registry, such as
   * `appShortcuts['reply.send']`. The text area defines no key of its own;
   * show the same chord on the send button with its `shortcut` option.
   */
  readonly submitShortcut?: TextAreaShortcut | undefined;
  /**
   * Native: the return key sends instead of adding a line, for a composer of
   * one paragraph. Default `false`: return adds a line and the caller's button sends.
   */
  readonly returnKeySends?: boolean | undefined;
  /**
   * Hide the label and keep it as the accessible name. Only for a composer
   * whose purpose the screen already shows, such as a reply box under its
   * conversation. A form field keeps the visible label (DESIGN.md rule 4).
   */
  readonly hideLabel?: boolean | undefined;
  /** Code, such as an .env file or a JSON payload: the mono face, with no spell check, autocorrect or capitals. */
  readonly mono?: boolean | undefined;
};

/** The count under a text area with a limit, such as `12/280`, in the given locale. */
export function textAreaCount(value: string, maxLength: number, locale?: string) {
  const format = new Intl.NumberFormat(locale);
  return `${format.format(value.length)}/${format.format(maxLength)}`;
}

/** Whether a key press is the chord, outside an IME composition. */
export function isTextAreaShortcut(
  shortcut: TextAreaShortcut,
  key: {
    readonly key: string;
    readonly meta: boolean;
    readonly ctrl: boolean;
    readonly shift: boolean;
    readonly composing: boolean;
  },
) {
  const mod = key.meta || key.ctrl;
  return (
    !key.composing &&
    key.key === shortcut.key &&
    mod === (shortcut.mod === true) &&
    key.shift === (shortcut.shift === true)
  );
}

/** The `aria-keyshortcuts` value of a chord: `Mod` names both Meta and Control. */
export function textAreaKeyShortcuts(shortcut: TextAreaShortcut) {
  const parts = shortcut.display.split('+');
  return parts.includes('Mod')
    ? ['Meta', 'Control']
        .map((mod) => parts.map((part) => (part === 'Mod' ? mod : part)).join('+'))
        .join(' ')
    : shortcut.display;
}

/** What the bare `Textarea` takes: the input options, `mono` for code, and `borderless` for composers. */
export type TextareaOptions = InputOptions & {
  /** Code, in the mono face, with no spell check, autocorrect or capitals. */
  readonly mono?: boolean | undefined;
  /** Frameless transparent composer input meant to sit inside an elevated container card. */
  readonly borderless?: boolean | undefined;
};
