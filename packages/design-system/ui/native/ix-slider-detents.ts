import type { SliderDetentsOptions } from '@repo/design-system/ui/choice-options';
import { slider } from '@repo/design-system/ui/native/slider';
import { range } from '@repo/design-system/ui/native/styles/range';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as RangeState from '@repo/design-system/ui/range-state';

export function sliderDetents<M>(h: ThemedH<M>, o: SliderDetentsOptions<M>) {
  const details = RangeState.detentDetails(o);
  const styles = range(h.reads.theme);
  return h.view.style(styles.detents.view).children(
    h.view
      .style(styles.header.view)
      .children(
        h.text.style(styles.caption.text).children(o.label ?? 'Value'),
        h.text
          .style(styles.counter.text)
          .children(details.formatted, details.suffix && ` · ${details.suffix}`),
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
