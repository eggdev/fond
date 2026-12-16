import type { TextAreaOptions } from '@repo/design-system/ui/options';
import * as UiTextAreaOptions from '@repo/design-system/ui/text-area-options';
import { field } from '@repo/design-system/ui/web/field';
import { textarea } from '@repo/design-system/ui/web/textarea';
import type { Html } from 'effect/ui/html';

/**
 * A multi-line text field inside `Field`: a visible label, the box, and the
 * description or the error under it, with a count when it has a limit.
 *
 * ```ts
 * TextArea(h, {
 *   label: 'Notes',
 *   value: model.body,
 *   maxLength: 280,
 *   error: model.bodyError ?? undefined,
 *   onUpdate: (value) => Message.SetBody({ value }),
 * });
 * ```
 */
export function textArea<M>(h: Html.H<M>, options: TextAreaOptions<M>) {
  const { maxLength, onSubmit, submitShortcut } = options;
  const disabled = options.disabled === true;
  const box = textarea(h, { disabled, mono: options.mono })
    .value(options.value)
    .attrs({
      placeholder: options.placeholder,
      rows: String(options.rows ?? 4),
      maxlength: maxLength === undefined ? undefined : String(maxLength),
      autofocus: options.autoFocus === true ? '' : undefined,
      'aria-label': options.hideLabel === true ? options.label : undefined,
      'aria-keyshortcuts':
        onSubmit === undefined || submitShortcut === undefined
          ? undefined
          : UiTextAreaOptions.textAreaKeyShortcuts(submitShortcut),
    });
  const live = disabled
    ? box
    : box
        .on('input', ({ value }) => options.onUpdate(value))
        .on('keydown', (key) =>
          onSubmit !== undefined &&
          submitShortcut !== undefined &&
          UiTextAreaOptions.isTextAreaShortcut(submitShortcut, key)
            ? onSubmit
            : undefined,
        );
  return field(h, {
    htmlFor: options.id ?? h.id('text-area', options.label),
    label: options.hideLabel === true ? undefined : options.label,
    description: options.description,
    error: options.error,
    required: options.required,
    optional: options.optional,
    disabled,
    count:
      maxLength !== undefined && options.showCount !== false
        ? UiTextAreaOptions.textAreaCount(options.value, maxLength, options.locale)
        : undefined,
    children: live,
  });
}
