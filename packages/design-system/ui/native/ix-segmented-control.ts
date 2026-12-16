import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxSegmentedControlOptions } from '@repo/design-system/ui/ix-segmented-control-options';
import * as IxSegmentedControlState from '@repo/design-system/ui/ix-segmented-control-state';
import { ixSegmentedControl as ixSegmentedControlStyles } from '@repo/design-system/ui/native/styles/ix-segmented-control';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxSegmentedControlView = Native.component({
  ...IxSegmentedControlState.ixSegmentedControlSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ({
    internal: IxSegmentedControlState.initialIxSegmentedValue($.props),
    focusSeq: 0,
    focusIndex: 0,
  }),
  update: {
    Clicked: ($, { index }) => {
      const result = IxSegmentedControlState.selectIxSegmentedValue($.props, $.model, index);
      if (result === undefined) {
        return $.model;
      }
      const next = $.props.value === undefined ? $.evolve({ internal: result.value }) : $;
      const step = result.changed
        ? next.emit(
            IxSegmentedControlState.ixSegmentedControlEvents.ValueChanged({ value: result.value }),
          )
        : next;
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    PressedKey: ($) => $.model,
  },
  parts: (p, model) => {
    const index = IxSegmentedControlState.currentIxSegmentedIndex(p.props, model);
    return {
      index,
      button: p.part(
        'view',
        (view, i: number, label: string, checked: boolean, disabled: boolean) =>
          Pressable(
            { view },
            {
              props: { disabled },
              onPress: disabled
                ? undefined
                : IxSegmentedControlState.ixSegmentedControlMessage.Clicked({ index: i }),
            },
          )
            .prop('accessible', true)
            .prop('accessibilityRole', 'radio')
            .prop('accessibilityLabel', label)
            .prop('accessibilityState', { checked, disabled }),
      ),
    };
  },
});

export function ixSegmentedControl<M>(h: ThemedH<M>, options: IxSegmentedControlOptions<M>) {
  const styles = ixSegmentedControlStyles(h.reads.theme);

  return IxSegmentedControlView(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      options: options.options.map((option) => ({
        value: option.value,
        label: option.label,
        ...(option.disabled === undefined ? {} : { disabled: option.disabled }),
      })),
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
    },
    onEmit: {
      ValueChanged: ({ value }) => options.onValueChange?.(value),
    },
    view: (parts) =>
      h.view
        .prop('accessibilityRole', 'radiogroup')
        .prop('accessibilityLabel', options.label)
        .style(styles.root.view)
        .children(
          h.view.style(styles.track.view).children(
            options.options.map((option, i) => {
              const selected = i === parts.index;
              const disabled = option.disabled === true;
              return parts
                .button(h.view, i, option.label, selected, disabled)
                .key(option.value)
                .style({
                  ...styles.segment.view,
                  ...(selected && styles.segmentActiveNative.view),
                  ...(disabled && styles.segmentDisabled.view),
                })
                .children(
                  h.text
                    .style({
                      ...styles.segment.text,
                      ...(selected && styles.segmentActive.text),
                    })
                    .children(option.label),
                );
            }),
          ),
        ),
  });
}
