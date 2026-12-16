import type { IxProgressBarOptions } from '@repo/design-system/ui/ix-progress-bar-options';
import { deriveIxProgressBar } from '@repo/design-system/ui/ix-progress-bar-state';
import { ixProgressBar as ixProgressBarStyles } from '@repo/design-system/ui/styles/ix-progress-bar';
import { ixProgressWeb } from '@repo/design-system/ui/web/internal/ix-progress.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function ixProgressBar<M>(h: Html.H<M>, options: IxProgressBarOptions) {
  const { indeterminate, max, fraction, percent, now, label, pendingLabel, liveText, state } =
    deriveIxProgressBar(options);
  const labelId = h.id('ix-progress-label', options.key);

  const track = h.div
    .attrs({
      role: 'progressbar',
      'aria-labelledby': labelId,
      'aria-valuemin': '0',
      'aria-valuemax': String(max),
      'aria-valuenow': indeterminate ? undefined : String(now),
      'aria-valuetext': indeterminate ? undefined : `${percent}%`,
      'data-state': state,
    })
    .class(stylex.props(ixProgressBarStyles.track).className);

  return h.div.class(stylex.props(ixProgressBarStyles.root).className, options.className).children(
    h.div.class(stylex.props(ixProgressBarStyles.header).className).children(
      h.span
        .id(labelId)
        .class(stylex.props(ixProgressBarStyles.label, ixProgressWeb.truncate).className)
        .children(label),
      h.span
        .attr('aria-hidden', 'true')
        .class(stylex.props(ixProgressWeb.stack).className)
        .children(
          h.span
            .class(
              stylex.props(
                ixProgressBarStyles.status,
                ixProgressWeb.stackSlot,
                indeterminate ? ixProgressWeb.stackSlotVisible : ixProgressWeb.stackSlotHidden,
              ).className,
            )
            .children(pendingLabel),
          h.span
            .class(
              stylex.props(
                ixProgressBarStyles.percent,
                ixProgressWeb.tabular,
                ixProgressWeb.stackSlot,
                indeterminate ? ixProgressWeb.stackSlotHidden : ixProgressWeb.stackSlotVisible,
              ).className,
            )
            .children(`${percent}%`),
        ),
    ),
    track.children(
      h.div.class(stylex.props(ixProgressBarStyles.rail).className).children(
        h.span
          .attr('aria-hidden', 'true')
          .class(stylex.props(ixProgressBarStyles.fill, ixProgressWeb.fillScale).className)
          .style({ transform: `scaleX(${indeterminate ? 0 : fraction})` }),
        indeterminate &&
          h.span
            .key('sweep')
            .attr('aria-hidden', 'true')
            .class(stylex.props(ixProgressBarStyles.sweep, ixProgressWeb.sweepMotion).className),
      ),
    ),
    h.span
      .attr('aria-live', 'polite')
      .class(stylex.props(ixProgressWeb.srOnly).className)
      .children(liveText),
  );
}
