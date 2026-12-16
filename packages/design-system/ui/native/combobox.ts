import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as ComboboxState from '@repo/design-system/ui/combobox-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { combobox as command } from '@repo/design-system/ui/native/styles/combobox';
import { field } from '@repo/design-system/ui/native/styles/field';
import { selectInput as comboboxStyles } from '@repo/design-system/ui/native/styles/select-input';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ComboboxOptions } from '@repo/design-system/ui/select-options';
import { CircleAlert } from 'lucide';

const Control = Native.component({
  ...ComboboxState.comboboxSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...ComboboxState.comboboxState,
  view: (h, model) => {
    const { options, placeholder, searchPlaceholder, emptyText, label, error } = h.props;
    const disabled = h.props.disabled === true;
    const f = field(h.reads.theme);
    const current = ComboboxState.comboboxValue(h.props, model);
    const s = comboboxStyles(h.reads.theme);
    const popup = command(h.reads.theme);
    const selected = options.find((o) => o.value === current)?.label;
    const filtered = options.filter((o) =>
      o.label.toLowerCase().includes(model.query.toLowerCase()),
    );
    return h.view.style(f.item.view).children(
      // The visible name; the trigger speaks it with the pick.
      h.text
        .prop('accessible', false)
        .style({ ...f.label.text, ...(error !== undefined && f.error.text) })
        .children(label),
      Pressable(h, {
        onPress: disabled
          ? undefined
          : ComboboxState.comboboxMessage[model.open ? 'Close' : 'Open'](),
        props: { disabled },
      })
        .prop('accessible', true)
        .prop('accessibilityRole', 'combobox')
        .prop('accessibilityLabel', `${label}: ${selected ?? placeholder}`)
        .prop('accessibilityHint', error)
        .prop('accessibilityState', { expanded: model.open, disabled })
        .style({
          ...s.trigger.view,
          ...s.combo.view,
          ...(error !== undefined && s.error.view),
          ...(disabled && popup.disabled.view),
        })
        .children(
          h.text
            .style({
              ...s.trigger.text,
              ...(selected ? {} : s.muted.text),
              ...(disabled && popup.disabled.text),
            })
            .children(selected ?? placeholder),
          h.text.style(s.chevron.view).children('⌄'),
        ),
      error !== undefined &&
        h.view.style(f.errorRow.view).children(
          icon(h, { icon: CircleAlert, size: 12, color: h.reads.theme.errorFg }),
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style({ ...f.note.text, ...f.error.text })
            .children(error),
        ),
      model.open &&
        h.view
          .forward((node) =>
            Modal(h, {
              onRequestClose: ComboboxState.comboboxMessage.Close(),
              animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
              transparent: true,
            }).children(node),
          )
          .prop('accessibilityViewIsModal', true)
          .style(s.modalBackdrop.view)
          .children(
            Pressable(h, { onPress: ComboboxState.comboboxMessage.Close() })
              .prop('accessible', false)
              .style(s.backdrop.view),
            h.view.style(s.popup.view).children(
              h.input
                .prop('placeholder', searchPlaceholder)
                .prop('placeholderTextColor', h.reads.theme.fgMuted)
                .prop('accessibilityLabel', searchPlaceholder)
                .style({ ...s.search.view, ...popup.search.text })
                .value(model.query)
                .on('input', ({ value }: { value: string }) =>
                  ComboboxState.comboboxMessage.Query({ value }),
                ),
              h.scroll.style(s.list.view).children(
                filtered.length
                  ? filtered.map((o) =>
                      Pressable(h, {
                        onPress: ComboboxState.comboboxMessage.Pick({ value: o.value }),
                      })
                        .key(o.value)
                        .prop('accessible', true)
                        .prop('accessibilityRole', 'button')
                        .prop('accessibilityLabel', o.label)
                        .prop('accessibilityState', { selected: o.value === current })
                        .style(s.item.view)
                        .children(
                          h.text
                            .style(s.item.text)
                            .children(o.value === current ? `✓  ${o.label}` : o.label),
                        ),
                    )
                  : h.text.style(s.empty.text).children(emptyText),
              ),
              Pressable(h, { onPress: ComboboxState.comboboxMessage.Close() })
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', h.props.cancelLabel)
                .style(s.cancel.view)
                .children(h.text.style(s.cancel.text).children(h.props.cancelLabel)),
            ),
          ),
    );
  },
});
export function combobox<M>(h: ThemedH<M>, options: ComboboxOptions<M>) {
  return Control(h, ComboboxState.comboboxBindings(options));
}
