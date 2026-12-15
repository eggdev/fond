import { Animation } from '@effect/ui-native/kit';
import type { IxProgressBarOptions } from '@repo/design-system/ui/ix-progress-bar-options';
import { deriveIxProgressBar } from '@repo/design-system/ui/ix-progress-bar-state';
import { ixProgressBar as ixProgressBarStyles } from '@repo/design-system/ui/native/styles/ix-progress-bar';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const sweepFrames = [
  { at: 0, value: { opacity: 0.35 } },
  { at: 0.5, value: { opacity: 1 } },
  { at: 1, value: { opacity: 0.35 } },
];

export function ixProgressBar<M>(h: ThemedH<M>, options: IxProgressBarOptions) {
  const { indeterminate, max, percent, now, label, readout } = deriveIxProgressBar(options);
  const styles = ixProgressBarStyles(h.reads.theme);
  const reduced = h.reads.theme.reducedMotion === true;

  const sweepView = h.view.key('sweep').style({
    ...styles.sweep.view,
    left: '30%',
  });

  let barChild = h.view.key('fill').style({
    ...styles.fill.view,
    width: `${percent}%`,
  });
  if (indeterminate) {
    barChild = reduced
      ? sweepView
      : sweepView.pipe(
          Animation.style(
            { opacity: 1 },
            { config: { type: 'frames', frames: sweepFrames, duration: 1250, iterations: -1 } },
            { opacity: 0.35 },
          ),
        );
  }

  const root = h.view.style(styles.root.view);
  return (
    options.className === undefined ? root : root.prop('className', options.className)
  ).children(
    h.view.style(styles.header.view).children(
      h.text
        .prop('numberOfLines', 1)
        .style({ ...styles.label.view, ...styles.label.text })
        .children(label),
      h.text
        .style(
          indeterminate
            ? styles.status.text
            : { ...styles.percent.text, fontVariant: ['tabular-nums'] },
        )
        .children(readout),
    ),
    h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'progressbar')
      .prop('accessibilityLabel', label)
      .prop('accessibilityValue', indeterminate ? { min: 0, max } : { min: 0, max, now })
      .prop('accessibilityState', { busy: indeterminate })
      .style(styles.track.view)
      .children(h.view.style(styles.rail.view).children(barChild)),
  );
}
