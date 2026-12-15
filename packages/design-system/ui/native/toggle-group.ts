import type { ToggleGroupOptions } from '@repo/design-system/ui/choice-options';
import * as ChoiceState from '@repo/design-system/ui/choice-state';
import { ChoiceControl } from '@repo/design-system/ui/native/internal/choice-control';
import type { ChoiceView, ChoiceText } from '@repo/design-system/ui/native/internal/choice-control';
import { choice } from '@repo/design-system/ui/native/styles/choice-group';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

export function toggleGroup<M, R = never>(
  h: ThemedH<M>,
  options: ToggleGroupOptions<
    M,
    ChoiceView<M>,
    ChoiceText<M>,
    Exclude<View.Content<M, R>, View.Text>
  >,
) {
  const props = ChoiceState.toggleProps(options);
  const single = props.mode === 'single';
  const toolbar = options.variant === 'toolbar';
  const pill = options.variant === 'pill';
  const styles = choice(h.reads.theme);
  return ChoiceControl(h, {
    key: options.key,
    props,
    onEmit: {
      Changed: ({ values }) => options.onValueChange?.(single ? (values[0] ?? '') : [...values]),
    },
    view: (p) =>
      options.view({
        value: p.values,
        root: () =>
          h.view
            .prop('accessibilityRole', single ? 'radiogroup' : 'toolbar')
            .prop('accessibilityLabel', options.attrs?.['aria-label'])
            .style({
              ...styles.toggles.view,
              ...(options.spacing === '0' && styles.together.view),
              ...(toolbar && styles.toolbarRoot.view),
              ...(pill && styles.pillRoot.view),
            }),
        item: (value, opt = {}) => {
          const checked = p.values.includes(value);
          const disabled = options.disabled === true || opt.disabled === true;
          return h.text
            .style({
              ...styles.toggle.text,
              ...(toolbar && styles.toolbarItem.text),
              ...(checked && styles.on.text),
              ...(toolbar && checked && styles.toolbarOn.text),
              ...(disabled && styles.disabled.text),
            })
            .forward((label) =>
              p
                .button(h.view, value, disabled)
                .prop('nativeID', opt.id)
                .prop('accessibilityRole', single ? 'radio' : 'togglebutton')
                .prop('accessibilityLabel', opt.attrs?.['aria-label'] ?? opt.label)
                .prop('accessibilityState', { checked, disabled })
                .style({
                  ...styles.toggle.view,
                  ...(toolbar && styles.toolbarItem.view),
                  ...(pill && styles.pillItem.view),
                  ...(disabled && styles.disabled.view),
                })
                .children(
                  h.view.prop('accessible', false).style({
                    ...styles.indicator.view,
                    ...(toolbar && styles.toolbarIndicator.view),
                    ...(pill && styles.pillIndicator.view),
                    ...(checked && styles.checked.view),
                  }),
                  label,
                ),
            );
        },
      }),
  });
}
