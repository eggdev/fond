import type { RadioGroupOptions } from '@repo/design-system/ui/choice-options';
import * as ChoiceState from '@repo/design-system/ui/choice-state';
import { ChoiceControl } from '@repo/design-system/ui/native/internal/choice-control';
import type { ChoiceView } from '@repo/design-system/ui/native/internal/choice-control';
import { groupCaption } from '@repo/design-system/ui/native/internal/group-caption';
import { checks } from '@repo/design-system/ui/native/styles/checkbox';
import { choice } from '@repo/design-system/ui/native/styles/choice-group';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

export function radioGroup<M, R = never>(
  h: ThemedH<M>,
  options: RadioGroupOptions<
    M,
    ChoiceView<M>,
    ChoiceView<M>,
    Exclude<View.Content<M, R>, View.Text>
  >,
) {
  const styles = choice(h.reads.theme);
  const { row } = checks(h.reads.theme);
  const caption = groupCaption(h, options.key, options);
  const group = ChoiceControl(h, {
    key: options.key,
    props: ChoiceState.radioProps(options),
    onEmit: {
      Changed: ({ values }) =>
        values[0] === undefined ? undefined : options.onValueChange?.(values[0]),
    },
    view: (p) =>
      options.view({
        value: p.values[0] ?? null,
        root: () =>
          h.view
            .prop('accessibilityRole', 'radiogroup')
            .prop('accessibilityLabel', options.label ?? options.attrs?.['aria-label'])
            .prop('accessibilityHint', options.description)
            .style(styles.radios.view),
        item: (value, opt = {}) => {
          const checked = p.values.includes(value);
          const disabled = opt.disabled === true || options.disabled === true;
          const press = p
            .button(h.view, value, disabled)
            .prop('accessibilityRole', 'radio')
            .prop('nativeID', opt.id)
            .prop('accessibilityLabel', opt.attrs?.['aria-label'] ?? opt.label)
            .prop('accessibilityHint', opt.attrs?.['aria-description'] ?? opt.description)
            .prop('accessibilityState', { checked, disabled })
            .prop('hitSlop', { top: 6, bottom: 6, left: 6, right: 6 });
          const dot = h.view.style({ ...styles.dot.view, ...(checked && styles.checked.view) });
          const circle = { ...styles.radio.view, ...(disabled && styles.disabled.view) };
          if (options.variant === 'card') {
            return press
              .style({
                ...styles.card.view,
                ...(checked && styles.cardOn.view),
                ...(disabled && styles.disabled.view),
              })
              .children(
                h.view.style(circle).children(dot),
                h.view.style(styles.cardCopy.view).children(
                  h.text
                    .style({ ...styles.cardTitle.text, ...(disabled && styles.disabled.text) })
                    .children(opt.label ?? ''),
                  opt.description !== undefined &&
                    h.text
                      .style({
                        ...styles.cardDescription.text,
                        ...(disabled && styles.disabledText.text),
                      })
                      .children(opt.description),
                ),
              );
          }
          return opt.label === undefined
            ? press.style(circle).children(dot)
            : press
                .style(row.view)
                .children(
                  h.view.style(circle).children(dot),
                  h.text
                    .style({ ...row.text, ...(disabled && styles.disabled.text) })
                    .children(opt.label),
                );
        },
      }),
  });
  return caption.wrap(group);
}
