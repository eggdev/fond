import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as MultiSelectState from '@repo/design-system/ui/multi-select-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { selectInput } from '@repo/design-system/ui/native/styles/select-input';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { MultiSelectOptions } from '@repo/design-system/ui/select-options';
import { Check, ChevronDown, X } from 'lucide';

const Control = Native.component({
  ...MultiSelectState.multiSelectSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...MultiSelectState.multiSelectState,
  view: (h, model) => {
    const { options, value, placeholder, disabled } = h.props;
    const s = selectInput(h.reads.theme);
    const selected = options.filter((o) => value.includes(o.value));
    const chips = selected.length
      ? selected.map((o) =>
          h.view
            .key(o.value)
            .style(s.chip.view)
            .children(
              h.text.style(s.chip.text).children(o.label),
              !disabled &&
                Pressable(h, {
                  onPress: MultiSelectState.multiSelectMessage.Remove({ value: o.value }),
                  props: { hitSlop: 5 },
                })
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', `Remove ${o.label}`)
                  .children(icon(h, { icon: X, size: 12, color: h.reads.theme.accentText })),
            ),
        )
      : h.text.style(s.trigger.text).children(placeholder);
    const list = options.map((o) => {
      const checked = value.includes(o.value);
      return Pressable(h, {
        onPress: MultiSelectState.multiSelectMessage.Toggle({ value: o.value }),
        props: { disabled: disabled || !!o.disabled },
      })
        .key(o.value)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', o.label)
        .prop('accessibilityState', { selected: checked, disabled: disabled || !!o.disabled })
        .style({ ...s.item.view, paddingLeft: 12 })
        .children(
          h.view
            .style({ ...s.markBox.view, ...(checked && s.marked.view) })
            .children(checked && icon(h, { icon: Check, size: 12, color: h.reads.theme.onAccent })),
          h.text.style(s.item.text).children(o.label),
        );
    });
    return h.view.children(
      Pressable(h, {
        onPress: MultiSelectState.multiSelectMessage[model.open ? 'Close' : 'Open'](),
        props: { disabled },
      })
        .prop('accessible', true)
        .prop('accessibilityRole', 'combobox')
        .prop('accessibilityLabel', placeholder)
        .prop('accessibilityState', { disabled, expanded: model.open })
        .style({
          ...s.trigger.view,
          ...s.multi.view,
          ...(model.open && s.multiOpen.view),
          ...(disabled ? s.nativeDisabled.view : {}),
        })
        .children(
          h.view.style(s.chipList.view).children(chips),
          icon(h, { icon: ChevronDown, size: 16, color: h.reads.theme.fgMuted }),
        ),
      model.open &&
        h.view
          .forward((node) =>
            Modal(h, {
              onRequestClose: MultiSelectState.multiSelectMessage.Close(),
              animationType: 'fade',
              transparent: true,
            }).children(node),
          )
          .style(s.modalBackdrop.view)
          .children(
            Pressable(h, {
              onPress: MultiSelectState.multiSelectMessage.Close(),
            })
              .prop('accessible', false)
              .style(s.backdrop.view),
            h.view.style(s.popup.view).children(h.scroll.style(s.list.view).children(list)),
          ),
    );
  },
});

export function multiSelect<M>(h: ThemedH<M>, options: MultiSelectOptions<M>) {
  return Control(h, MultiSelectState.multiSelectBindings(options));
}
