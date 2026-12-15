import type { RatingOptions } from '@repo/design-system/ui/choice-options';
import * as Rating from '@repo/design-system/ui/rating';
import { range } from '@repo/design-system/ui/styles/range';
import { icon } from '@repo/design-system/ui/web/icon';
import * as ChoiceControl from '@repo/design-system/ui/web/internal/choice-control';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const Stars = Html.component(Rating.ratingSpec).make({
  init: () => ({ hover: null }),
  update: {
    Hover: ($, { value }) => ($.props.readonly ? $.model : $.evolve({ hover: value })),
    Pick: ($, { value }) =>
      $.props.readonly ? $.model : $.emit(Rating.RatingEvent.Changed({ value })),
  },
  view: (h, m) =>
    h.div
      .class(stylex.props(range.rating).className, h.props.className)
      .attrs({ role: 'radiogroup', 'aria-label': 'Rating', 'data-choice-group': '' })
      .onMount(ChoiceControl.choiceNavigation({ mode: 'radio' }))
      .children(
        globalThis.Array.from({ length: h.props.count }, (_, i) => {
          const value = i + 1;
          const filled = value <= (m.hover ?? h.props.value);
          return h.button
            .key(String(value))
            .class(
              stylex.props(range.star, filled && range.filled, h.props.readonly && range.readOnly)
                .className,
            )
            .attrs({
              type: 'button',
              role: 'radio',
              'data-choice-item': '',
              'aria-label': `${value} star${i ? 's' : ''}`,
              'aria-checked': value === h.props.value ? 'true' : 'false',
            })
            .disabled(h.props.readonly)
            .on('pointerenter', Rating.RatingMessage.Hover({ value }))
            .on('pointerleave', Rating.RatingMessage.Hover({ value: null }))
            .on('click', Rating.RatingMessage.Pick({ value }))
            .children(icon(h, { size: h.props.size, icon: Rating.starIcon(filled) }));
        }),
      ),
});
export function rating<M>(h: Html.H<M>, options: RatingOptions<M> = {}) {
  return Stars(h, Rating.ratingProps(options));
}
