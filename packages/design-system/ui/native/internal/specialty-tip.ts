import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { chartsSpecialty } from '@repo/design-system/ui/native/styles/charts-specialty';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { PlacedTip, Size } from '@repo/design-system/ui/specialty-chart-shared';

/** The inspection card of a specialty chart, placed in percent of the plot so it follows the plot's scale. */
export function specialtyTipView<M>(h: ThemedH<M>, tip: PlacedTip, box: Size) {
  const s = chartsSpecialty(h.reads.theme);
  return h.view
    .style({
      ...s.tip.view,
      left: `${(tip.x / box.width) * 100}%`,
      top: `${(tip.y / box.height) * 100}%`,
    })
    .prop('pointerEvents', 'none')
    .prop('accessibilityRole', 'text')
    .children(
      tip.title !== undefined && h.text.style(s.tipTitle.text).children(tip.title),
      tip.rows.map((row) =>
        h.view
          .key(row.label)
          .style(s.tipRow.view)
          .children(
            row.color !== undefined &&
              h.view.style({ ...s.swatch.view, backgroundColor: row.color }),
            h.text.style(s.tipLabel.text).children(row.label),
            h.text.style(s.tipValue.text).children(row.value),
          ),
      ),
    );
}

/** The line under a chart that says what is inspected, or how to inspect. */
export function specialtyHintView<M>(h: ThemedH<M>, text: string) {
  const s = chartsSpecialty(h.reads.theme);
  return h.text.style({ ...s.hint.text, marginTop: 8 }).children(text);
}

export type SpecialtyTouchOptions<M> = {
  readonly label: string;
  /** What a screen reader says as the value: the inspected mark, or a summary of all. */
  readonly value: string;
  /** A touch or a pointer at a point of the plot, in the plot's own units. */
  readonly onPoint: (x: number, y: number) => M | undefined;
  /** A touch down, when it does more than a move: a second touch on a mark drills into it. */
  readonly onPress?: (x: number, y: number) => M | undefined;
  readonly onLeave: () => M | undefined;
  /** A screen reader's increment or decrement of the adjustable chart. */
  readonly onStep: (step: 'increment' | 'decrement') => M | undefined;
  /** A screen reader's double-tap, which drills into the inspected mark where the chart can. */
  readonly onActivate?: () => M | undefined;
};

/** The transparent layer over a plot that takes touches, pointer moves and screen-reader steps. */
export function specialtyTouch<M>(h: ThemedH<M>, options: SpecialtyTouchOptions<M>) {
  return h.view
    .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
    .prop('accessible', true)
    .prop('accessibilityRole', 'adjustable')
    .prop('accessibilityLabel', options.label)
    .prop('accessibilityValue', { text: options.value })
    .prop('accessibilityActions', [
      { name: 'increment' },
      { name: 'decrement' },
      ...(options.onActivate ? [{ name: 'activate' }] : []),
    ])
    .on('pointerDown', ({ offsetX, offsetY }) =>
      (options.onPress ?? options.onPoint)(offsetX, offsetY),
    )
    .on('pointerMove', ({ offsetX, offsetY }) => options.onPoint(offsetX, offsetY))
    .on('pointerLeave', () => options.onLeave())
    .on('accessibilityAction', ({ actionName }) => {
      if (actionName === 'activate') {
        return options.onActivate?.();
      }
      return options.onStep(actionName === 'decrement' ? 'decrement' : 'increment');
    });
}

/** A row of color steps with their ranges, so a map's colors can be read without touching it. */
export function specialtyLegendView<M>(
  h: ThemedH<M>,
  items: ReadonlyArray<{ readonly color: string; readonly label: string }>,
) {
  const s = chartsSpecialty(h.reads.theme);
  return h.view.style({ ...s.crumbs.view, marginTop: 8, gap: 12 }).children(
    items.map((item) =>
      h.view
        .key(item.label)
        .style(s.tipRow.view)
        .children(
          h.view.style({
            ...s.swatch.view,
            backgroundColor: ChartSvg.themePaint(h.reads.theme, item.color),
          }),
          h.text.style(s.tipLabel.text).children(item.label),
        ),
    ),
  );
}
