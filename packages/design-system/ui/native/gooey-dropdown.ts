import { Animation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { sampleGooeyOptions } from '@repo/design-system/ui/gooey-dropdown-options';
import type { GooeyDropdownOptions } from '@repo/design-system/ui/gooey-dropdown-options';
import * as GooeyDropdownState from '@repo/design-system/ui/gooey-dropdown-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { advancedPickers } from '@repo/design-system/ui/native/styles/advanced-pickers';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, ChevronDown } from 'lucide';

const pour = Animation.timing({ duration: 180 });

const Control = Native.component({
  ...GooeyDropdownState.gooeySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GooeyDropdownState.gooeyState,
  view: (h, model) => {
    const { theme } = h.reads;
    const s = advancedPickers(theme);
    const { options, label, className } = h.props;
    const selectedIndex = GooeyDropdownState.gooeySelectedIndex(h.props, model.internal);
    const selected = options[selectedIndex];
    const reduced = theme.reducedMotion === true;
    const menu = h.view
      .key('menu')
      .prop('accessibilityLabel', label)
      .style(s.gooMenu.view)
      .pipe(
        Animation.style(
          { opacity: 1, transform: [{ translateY: 0 }] },
          reduced ? Animation.immediate : pour,
          { opacity: 0, transform: [{ translateY: -6 }] },
        ),
      )
      .children(
        ...options.map((option, index) => {
          const checked = index === selectedIndex;
          return Pressable(h, {
            onPress: GooeyDropdownState.gooeyMessage.Picked({ index }),
            props: { pressedStyle: { backgroundColor: theme.hover } },
          })
            .key(option.value)
            .prop('accessible', true)
            .prop('accessibilityRole', 'menuitem')
            .prop('accessibilityLabel', option.label)
            .prop('accessibilityState', { checked })
            .style(s.gooOption.view)
            .children(
              h.text
                .style({
                  ...s.label.text,
                  ...(checked && s.gooOptionTextChecked.text),
                })
                .children(option.label),
              checked && icon(h, { icon: Check, size: 14, color: theme.accentText }),
            );
        }),
      );
    const root = h.view.style(s.gooRoot.view);
    return (className ? root.prop('className', className) : root).children(
      Pressable(h, {
        onPress: GooeyDropdownState.gooeyMessage.TriggerClicked(),
        props: { pressedStyle: { backgroundColor: theme.hover } },
      })
        .key('trigger')
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `${label}: ${selected?.label ?? ''}`)
        .prop('accessibilityState', { expanded: model.open })
        .style({ ...s.gooTrigger.view, ...(model.open && s.gooTriggerOpen.view) })
        .children(
          h.text.style(s.strong.text).children(selected?.label ?? ''),
          icon(h, { icon: ChevronDown, size: 14, color: theme.fgMuted }),
        ),
      model.open && menu,
    );
  },
});

/**
 * A select whose menu opens under the trigger with a short fade and drop.
 * Pressing an option picks it and closes the menu; pressing the trigger again
 * closes it too.
 */
export function gooeyDropdown<M>(h: ThemedH<M>, options: GooeyDropdownOptions<M> = {}) {
  const items = options.options ?? sampleGooeyOptions;
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      uid: options.key ?? 'gooey-dropdown',
      options: items.map((item) => ({ value: item.value, label: item.label })),
      ...(options.value === undefined ? {} : { value: options.value }),
      defaultValue: options.defaultValue ?? '',
      label: options.label ?? 'Pass',
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: { ValueChanged: ({ value }) => options.onValueChange?.(value) },
  });
}
