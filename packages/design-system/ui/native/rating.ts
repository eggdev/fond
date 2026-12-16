import { Pressable } from '@effect/ui-native/kit';
import type { RatingOptions } from '@repo/design-system/ui/choice-options';
import { icon } from '@repo/design-system/ui/native/icon';
import { range } from '@repo/design-system/ui/native/styles/range';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Rating from '@repo/design-system/ui/rating';

export function rating<M>(h: ThemedH<M>, o: RatingOptions<M> = {}) {
  const { props } = Rating.ratingProps(o);
  const styles = range(h.reads.theme);
  return h.view
    .prop('accessibilityRole', 'radiogroup')
    .prop('accessibilityLabel', 'Rating')
    .style(styles.rating.view)
    .children(
      globalThis.Array.from({ length: props.count }, (_, i) => {
        const value = i + 1;
        const filled = value <= props.value;
        return Pressable(h, {
          props: { disabled: props.readonly, pressedStyle: { opacity: 0.8 } },
          onPress: () => o.onChange?.(value),
        })
          .key(String(value))
          .prop('accessible', true)
          .prop('accessibilityRole', 'radio')
          .prop('accessibilityLabel', `${value} star${i ? 's' : ''}`)
          .prop('accessibilityState', { checked: value === props.value, disabled: props.readonly })
          .style(styles.star.view)
          .children(
            icon(h, {
              size: props.size,
              icon: Rating.starIcon(filled),
              color: filled ? h.reads.theme.ratingStar : h.reads.theme.line,
            }),
          );
      }),
    );
}
