import type { CopyButtonOptions } from '@repo/design-system/ui/clipboard-options';
import * as CopyState from '@repo/design-system/ui/copy-state';
import { copy } from '@repo/design-system/ui/styles/copy.stylex';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { copyPlain } from '@repo/design-system/ui/web/internal/copy-plain.stylex';
import { inputCopy } from '@repo/design-system/ui/web/internal/input-copy.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, Copy } from 'lucide';

const variantStyles = {
  bordered: copy.button,
  inline: inputCopy.button,
  plain: copyPlain.button,
} as const;
const writeWebClipboard = (value: string) => navigator.clipboard.writeText(value);
const CopyEvents = UiSchema.TaggedEnum({ Clicked: {} });
const Control = Html.component({
  name: 'CopyButton',
  props: Schema.Struct({
    value: Schema.String,
    timeout: Schema.Number,
    disabled: Schema.Boolean,
    label: Schema.String,
    copiedLabel: Schema.String,
    variant: Schema.Literals(['bordered', 'inline', 'plain']),
    writeText: CopyState.ClipboardWriter,
    className: Schema.optional(Schema.String),
    attrs: Schema.Record(Schema.String, Schema.String),
  }),
  model: CopyState.CopyModel,
  message: CopyState.CopyMessage,
  events: CopyEvents,
}).make({
  init: () => ({ copied: false, generation: 0 }),
  update: {
    Pressed: ($) =>
      $.props.disabled
        ? $.model
        : $.emit(CopyEvents.Clicked()).run(
            CopyState.writeClipboard.make({ value: $.props.value, writeText: $.props.writeText }),
          ),
    Copied: ($) => $.evolve({ copied: true, generation: $.model.generation + 1 }),
    Failed: ($) => $.model,
    Reset: ($, { generation }) =>
      generation === $.model.generation ? $.evolve({ copied: false }) : $.model,
  },
  subscriptions: ({ model, props }) => CopyState.copySubscriptions(model, props.timeout),
  view: (h, model) => {
    let button = h.button
      .disabled(h.props.disabled)
      .attr('type', 'button')
      .attr('aria-label', model.copied ? h.props.copiedLabel : h.props.label)
      .class(stylex.props(variantStyles[h.props.variant]).className, h.props.className)
      .on('click', CopyState.CopyMessage.Pressed());
    for (const [name, value] of Object.entries(h.props.attrs)) {
      button = button.attr(name, value);
    }
    const icon = uiIcon(h, { icon: model.copied ? Check : Copy, size: 14 });
    return h.props.variant === 'inline'
      ? button.children(icon)
      : button.children(
          icon,
          h.span
            .class(stylex.props(a11y.hidden).className)
            .children(model.copied ? h.props.copiedLabel : h.props.label),
        );
  },
});
export const copyButton = <M>(h: Html.H<M>, options: CopyButtonOptions<M>) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value,
      timeout: options.timeout ?? 2000,
      disabled: options.disabled ?? false,
      label: options.label ?? 'Copy to clipboard',
      copiedLabel: options.labels?.copied ?? 'Copied',
      variant: options.variant ?? 'bordered',
      writeText: options.writeText ?? writeWebClipboard,
      attrs: options.attrs ?? {},
      ...(options.className ? { className: options.className } : {}),
    },
    onEmit: { Clicked: () => options.onClick?.() },
  });
