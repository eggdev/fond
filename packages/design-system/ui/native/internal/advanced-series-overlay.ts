import type {
  AdvancedSeriesHover,
  AdvancedSeriesScene,
} from '@repo/design-system/ui/advanced-cartesian/scene';
import * as Scene from '@repo/design-system/ui/advanced-cartesian/scene';
import { advancedSeries } from '@repo/design-system/ui/native/styles/advanced-series';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const margin = Scene.advancedSeriesMargin;
/** A date label is centred in a box this wide, so a long label never wraps. */
const labelBox = 100;
const pillBox = 160;
const labelBleed = 12;

/** The date labels under the plot, hidden near the date pill, and the value labels left of it. */
export function axisViews<M>(
  h: ThemedH<M>,
  scene: AdvancedSeriesScene,
  hover: AdvancedSeriesHover | null,
) {
  const s = advancedSeries(h.reads.theme);
  return [
    ...scene.xTicks.map((tick, i) =>
      h.view
        .key(`x-${tick.label}`)
        .style({
          position: 'absolute',
          bottom: s.xTick.view.bottom,
          left: tick.container - labelBox / 2,
          width: labelBox,
          alignItems: 'center',
          opacity: hover?.tickOpacity[i] ?? 1,
        })
        .prop('accessibilityElementsHidden', true)
        .children(h.text.style(s.tickText.text).children(tick.label)),
    ),
    h.view
      .key('y-axis')
      .style(s.yClip.view)
      .prop('accessibilityElementsHidden', true)
      .children(
        scene.yTicks.map((tick) =>
          h.view
            .key(String(tick.value))
            .style({ ...s.yTick.view, top: tick.y + margin + labelBleed })
            .children(h.text.style(s.tickText.text).children(tick.label)),
        ),
      ),
  ];
}

/** The tooltip beside the crosshair and the date pill under it. */
export function hoverViews<M>(
  h: ThemedH<M>,
  scene: AdvancedSeriesScene,
  hover: AdvancedSeriesHover,
) {
  const s = advancedSeries(h.reads.theme);
  const { left, right } = hover.box;
  const side = left === undefined ? { right } : { left };
  return [
    h.view
      .key(hover.box.flipped ? 'box-left' : 'box-right')
      .style({ ...s.box.view, top: hover.box.top, ...side })
      .prop('pointerEvents', 'none')
      .children(
        h.view.style(s.panel.view).children(
          h.view.style(s.header.view).children(h.text.style(s.header.text).children(hover.title)),
          h.view.style(s.body.view).children(
            hover.rows.map((row) =>
              h.view
                .key(row.key)
                .style(s.row.view)
                .children(
                  h.view
                    .style(s.rowName.view)
                    .children(
                      h.view.style({ ...s.rowDot.view, backgroundColor: row.color }),
                      h.text.style(s.rowLabel.text).prop('numberOfLines', 1).children(row.key),
                    ),
                  h.text.style(s.rowValue.text).children(row.value),
                ),
            ),
          ),
        ),
      ),
    h.view
      .key('pill')
      .style({
        position: 'absolute',
        bottom: s.pillAnchor.view.bottom,
        left: hover.container - pillBox / 2,
        width: pillBox,
        alignItems: 'center',
      })
      .prop('pointerEvents', 'none')
      .children(
        h.view
          .style(s.pill.view)
          .children(
            h.view
              .style(s.pillLanes.view)
              .children(
                h.text.style(s.pillText.text).children(scene.months[hover.month]?.value ?? ''),
                h.text.style(s.pillText.text).children(scene.days[hover.day]?.value ?? ''),
              ),
          ),
      ),
  ];
}

/** The source reveal's `cubic-bezier(0.85, 0, 0.15, 1)`, solved for x by bisection. */
const bezier = (s: number, a: number, b: number) =>
  3 * (1 - s) ** 2 * s * a + 3 * (1 - s) * s ** 2 * b + s ** 3;
export function sweep(t: number) {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 20; i++) {
    const mid = (low + high) / 2;
    if (bezier(mid, 0.85, 0.15) < t) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return bezier((low + high) / 2, 0, 1);
}
