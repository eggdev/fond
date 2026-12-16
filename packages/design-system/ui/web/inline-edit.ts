import type { InlineEditOptions } from '@repo/design-system/ui/inline-edit-options';
import * as InlineEditState from '@repo/design-system/ui/inline-edit-state';
import { inlineEdit as inlineEditStyles } from '@repo/design-system/ui/styles/inline-edit';
import { icon } from '@repo/design-system/ui/web/icon';
import { FocusOnMount } from '@repo/design-system/ui/web/internal/inline-edit-focus';
import {
  inlineEditMarker,
  inlineEditWeb,
} from '@repo/design-system/ui/web/internal/inline-edit.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, Pencil, X } from 'lucide';

type Content = View.Input<never, never>;
type Host = Html.H<never>;
/** `renderValue` builds the shown value with the component's own view helper. */
const shown = (render: unknown, h: unknown, value: string): Content =>
  typeof render === 'function' ? render(h, value) : value;

const Control = Html.component(InlineEditState.inlineEditSpec).make({
  ...InlineEditState.inlineEditState,
  view: (h, model) => {
    const { value, placeholder, disabled, className, inputClassName, renderValue } = h.props;
    if (model.editing) {
      return h.div.class(stylex.props(inlineEditStyles.editing).className, className).children(
        h.input
          .value(model.draft)
          .attr('placeholder', placeholder)
          .attr('aria-label', placeholder)
          .class(stylex.props(inlineEditStyles.input).className, inputClassName)
          .on('input', ({ value: next }) => InlineEditState.EditMessage.Typed({ value: next }))
          .on('keydown', ({ key }) => {
            if (key === 'Enter') {
              return InlineEditState.EditMessage.Confirmed();
            }
            return key === 'Escape' ? InlineEditState.EditMessage.Cancelled() : undefined;
          })
          .onMount(FocusOnMount({})),
        h.button
          .attr('type', 'button')
          .class(stylex.props(inlineEditStyles.action, inlineEditStyles.confirm).className)
          .on('click', InlineEditState.EditMessage.Confirmed())
          .children(
            icon(h, { icon: Check, size: 14 }),
            h.span.class(stylex.props(a11y.hidden).className).children(h.props.confirmLabel),
          ),
        h.button
          .attr('type', 'button')
          .class(stylex.props(inlineEditStyles.action, inlineEditStyles.cancel).className)
          .on('click', InlineEditState.EditMessage.Cancelled())
          .children(
            icon(h, { icon: X, size: 14 }),
            h.span.class(stylex.props(a11y.hidden).className).children(h.props.cancelLabel),
          ),
      );
    }
    return h.button
      .attr('type', 'button')
      .disabled(disabled)
      .class(
        stylex.props(
          inlineEditStyles.display,
          inlineEditMarker,
          disabled && inlineEditStyles.locked,
          !value && inlineEditStyles.empty,
        ).className,
        className,
      )
      .on('click', InlineEditState.EditMessage.Edited())
      .children(
        h.span
          .class(stylex.props(inlineEditStyles.value, inlineEditWeb.value).className)
          .children(renderValue ? shown(renderValue, h, value) : value || placeholder),
        !disabled &&
          h.span
            .class(stylex.props(inlineEditStyles.pencil, inlineEditWeb.pencil).className)
            .children(icon(h, { icon: Pencil, size: 14 })),
      );
  },
});

/**
 * Click-to-edit text with confirm and cancel actions. Enter confirms, Escape
 * cancels, and the field takes focus when editing starts.
 *
 * ```ts
 * InlineEdit(h, { key: 'title', value: model.title, onConfirm: (value) => Message.Renamed({ value }) })
 * ```
 */
export function inlineEdit<M>(h: Html.H<M>, options: InlineEditOptions<M, Host, Content>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value,
      placeholder: options.placeholder ?? 'Click to edit',
      confirmLabel: options.labels?.confirm ?? 'Confirm',
      cancelLabel: options.labels?.cancel ?? 'Cancel',
      disabled: options.disabled === true,
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.inputClassName === undefined ? {} : { inputClassName: options.inputClassName }),
      ...(options.renderValue === undefined ? {} : { renderValue: options.renderValue }),
    },
    onEmit: {
      Confirmed: ({ value }) => options.onConfirm(value),
      Cancelled: () => options.onCancel?.(),
    },
  });
}
