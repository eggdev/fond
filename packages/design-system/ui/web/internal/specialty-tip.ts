import type { PlacedTip, Size } from '@repo/design-system/ui/specialty-chart-shared';
import { chartsSpecialty as s } from '@repo/design-system/ui/styles/charts-specialty';
import { specialtyWeb as web } from '@repo/design-system/ui/web/internal/charts-specialty.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** The inspection card of a specialty chart, placed in percent of the plot so it follows the plot's scale. */
export function specialtyTip<M>(h: Html.H<M>, tip: PlacedTip, box: Size) {
  return h.div
    .attr('role', 'tooltip')
    .class(stylex.props(s.tip, web.tip).className)
    .style({
      left: `${(tip.x / box.width) * 100}%`,
      top: `${(tip.y / box.height) * 100}%`,
    })
    .children(
      tip.title !== undefined &&
        h.div.class(stylex.props(s.tipTitle).className).children(tip.title),
      tip.rows.map((row) =>
        h.div
          .key(row.label)
          .class(stylex.props(s.tipRow).className)
          .children(
            row.color !== undefined &&
              h.span.class(stylex.props(s.swatch).className).style({ backgroundColor: row.color }),
            h.span.class(stylex.props(s.tipLabel).className).children(row.label),
            h.span.class(stylex.props(s.tipValue).className).children(row.value),
          ),
      ),
    );
}

/** The line under a chart that says what is inspected, or how to inspect. */
export function specialtyHint<M>(h: Html.H<M>, text: string) {
  return h.div.class(stylex.props(s.hint, web.hint).className).children(text);
}

/** A row of color steps with their ranges, so a map's colors can be read without hovering. */
export function specialtyLegend<M>(
  h: Html.H<M>,
  items: ReadonlyArray<{ readonly color: string; readonly label: string }>,
) {
  return h.div
    .class(stylex.props(s.crumbs, web.hint).className)
    .attrs({ role: 'list', 'aria-label': 'Legend' })
    .children(
      items.map((item) =>
        h.div
          .key(item.label)
          .class(stylex.props(s.tipRow).className)
          .attrs({ role: 'listitem' })
          .children(
            h.span.class(stylex.props(s.swatch).className).style({ backgroundColor: item.color }),
            h.span.class(stylex.props(s.tipLabel).className).children(item.label),
          ),
      ),
    );
}
