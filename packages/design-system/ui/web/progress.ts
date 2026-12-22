import type { ProgressOptions } from '@repo/design-system/ui/choice-options';
import * as RangeState from '@repo/design-system/ui/range-state';
import { range } from '@repo/design-system/ui/styles/range';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const sizes = { sm: range.progressSm, md: range.progressMd, lg: range.progressLg } as const;

export function progress<M>(h: Html.H<M>, o: ProgressOptions = {}) {
  const { value, max, state, percent } = RangeState.progressValue(o);
  const attrs = {
    'data-state': state,
    'data-max': String(max),
    'data-value': value === undefined ? undefined : String(value),
  };
  return h.div
    .class(stylex.props(range.progress, o.size && sizes[o.size]).className, o.className)
    .attrs({
      ...attrs,
      role: 'progressbar',
      'aria-label': o.label ?? 'Progress',
      'aria-valuemin': '0',
      'aria-valuemax': String(max),
      'aria-valuenow': attrs['data-value'],
    })
    .children(
      h.div
        .class(stylex.props(range.progressFill).className)
        .attrs(attrs)
        .style({ transformOrigin: 'left center', transform: `scaleX(${percent / 100})` }),
    );
}
