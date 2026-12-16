import type { SliderDetentsOptions } from '@repo/design-system/ui/choice-options';
import * as RangeState from '@repo/design-system/ui/range-state';
import { range } from '@repo/design-system/ui/styles/range';
import { rangeDetent } from '@repo/design-system/ui/web/internal/range-detent.stylex';
import { slider } from '@repo/design-system/ui/web/slider';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function sliderDetents<M>(h: Html.H<M>, o: SliderDetentsOptions<M>) {
  const details = RangeState.detentDetails(o);
  return h.div.class(stylex.props(range.detents).className, o.className).children(
    h.div.class(stylex.props(range.header).className).children(
      h.span.class(stylex.props(range.caption).className).children(o.label ?? 'Value'),
      h.span.class(stylex.props(rangeDetent.counter).className).children(
        h.span
          .attr('aria-hidden', 'true')
          .class(stylex.props(range.counter, rangeDetent.widest).className)
          .children(details.widest),
        h.span
          .attr('aria-hidden', 'true')
          .class(stylex.props(range.counter, rangeDetent.value).className)
          .children(details.formatted, details.suffix && ` · ${details.suffix}`),
      ),
    ),
    slider(
      h,
      {
        key: o.key ?? h.id('detent'),
        value: [o.value],
        min: o.min ?? 0,
        max: o.max ?? 100,
        step: o.step ?? 1,
        disabled: o.disabled ?? false,
        attrs: { 'aria-label': o.label ?? 'Value' },
        onValueChange: ([value]) => (value === undefined ? undefined : o.onValueChange(value)),
      },
      o,
    ),
  );
}
