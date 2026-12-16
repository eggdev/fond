import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as CopyState from '@repo/design-system/ui/copy-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { copy } from '@repo/design-system/ui/native/styles/copy.stylex';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Check, CircleAlert, Copy } from 'lucide';

const CopyEvents = UiSchema.TaggedEnum({ Clicked: {} });
export const NativeCopyControl = Native.component({
  name: 'CopyControl',
  props: Schema.Struct({
    value: Schema.String,
    timeout: Schema.Number,
    disabled: Schema.Boolean,
    label: Schema.String,
    copyLabel: Schema.String,
    copiedLabel: Schema.String,
    failedLabel: Schema.optional(Schema.String),
    mode: Schema.Literals(['button', 'input']),
    id: Schema.String,
    writeText: Schema.optional(CopyState.ClipboardWriter),
    attrs: Schema.Record(Schema.String, Schema.String),
    className: Schema.optional(Schema.String),
  }),
  model: CopyState.CopyModel,
  message: CopyState.CopyMessage,
  events: CopyEvents,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ copied: false, failed: false, generation: 0 }),
  update: {
    Pressed: ($) =>
      $.props.disabled
        ? $.model
        : $.emit(CopyEvents.Clicked()).run(
            CopyState.writeClipboard.make({
              value: $.props.value,
              writeText: $.props.writeText,
            }),
          ),
    Copied: ($) => $.evolve({ copied: true, failed: false, generation: $.model.generation + 1 }),
    Failed: ($) => $.evolve({ copied: false, failed: true, generation: $.model.generation + 1 }),
    Reset: ($, { generation }) =>
      generation === $.model.generation ? $.evolve({ copied: false, failed: false }) : $.model,
  },
  subscriptions: ({ model, props }) => CopyState.copySubscriptions(model, props.timeout),
  view: (h, model) => {
    const styles = copy(h.reads.theme);
    const { copiedLabel, copyLabel: inputCopyLabel } = h.props;
    const failedLabel = h.props.failedLabel ?? 'Copy failed';
    let copyLabel = h.props.label;
    let glyph = Copy;
    let glyphColor = h.reads.theme.fgMuted;
    if (model.copied) {
      copyLabel = copiedLabel;
      glyph = Check;
    } else if (model.failed) {
      copyLabel = failedLabel;
      glyph = CircleAlert;
      glyphColor = h.reads.theme.errorFg;
    } else if (h.props.mode === 'input') {
      copyLabel = inputCopyLabel;
    }
    let trigger = Pressable(h, {
      onPress: CopyState.CopyMessage.Pressed(),
      props: { disabled: h.props.disabled },
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', copyLabel)
      .prop('accessibilityLiveRegion', model.copied || model.failed ? 'polite' : undefined)
      .prop('accessibilityState', { disabled: h.props.disabled })
      .prop('hitSlop', { top: 6, right: 6, bottom: 6, left: 6 })
      .style(styles.button.view)
      .children(icon(h, { icon: glyph, size: 14, color: glyphColor }));
    if (h.props.className !== undefined && h.props.mode === 'button') {
      trigger = trigger.prop('className', h.props.className);
    }
    if (h.props.mode === 'button') {
      for (const [name, value] of Object.entries(h.props.attrs)) {
        trigger = trigger.prop(name === 'aria-label' ? 'accessibilityLabel' : name, value);
      }
    }
    if (h.props.mode === 'button') {
      return trigger;
    }
    let input = h.input
      .prop('nativeID', h.props.id)
      .prop('value', h.props.value)
      .prop('editable', false)
      .prop('selectTextOnFocus', true)
      .prop('accessibilityLabel', h.props.label)
      .style({ ...styles.input.view, ...styles.input.text });
    for (const [name, value] of Object.entries(h.props.attrs)) {
      input = input.prop(name === 'aria-label' ? 'accessibilityLabel' : name, value);
    }
    let root = h.view.style(styles.root.view);
    if (h.props.className !== undefined) {
      root = root.prop('className', h.props.className);
    }
    return root.children(
      h.props.label !== 'Copy to clipboard' &&
        h.text.style(styles.label.text).children(h.props.label),
      h.view
        .style(styles.field.view)
        .children(input, trigger.style({ position: 'absolute', right: 4 })),
    );
  },
});
