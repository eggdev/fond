import { comparisonTableLabels } from '@repo/design-system/ui/comparison-table-options';
import type { ComparisonTableOptions } from '@repo/design-system/ui/comparison-table-options';
import { comparisonTable as s } from '@repo/design-system/ui/styles/comparison-table';
import { comparisonTableWeb as web } from '@repo/design-system/ui/web/internal/comparison-table.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

/**
 * A feature grid: a header row of tiers, then a row per feature with a check
 * or a cross per tier. Each mark is spoken as "Included" or "Not included",
 * and a wide grid scrolls sideways on a phone.
 */
export const comparisonTable = <M>(h: Html.H<M>, options: ComparisonTableOptions) => {
  const labels = { ...comparisonTableLabels, ...options.labels };
  return h.div.class(cls(web.scroll), options.className).children(
    h.table
      .attr('aria-label', options.label)
      .class(cls(s.root, web.table))
      .children(
        h.thead.children(
          h.tr.children(
            h.th
              .attr('scope', 'col')
              .class(cls(s.cell, s.head, web.divided))
              .children(labels.feature),
            options.tiers.map((tier) =>
              h.th
                .key(tier)
                .attr('scope', 'col')
                .class(cls(s.cell, s.head, s.mark, web.divided))
                .children(tier),
            ),
          ),
        ),
        h.tbody.children(
          options.features.map((feature, row) => {
            const divided = row < options.features.length - 1 && web.divided;
            return h.tr.key(feature.label).children(
              h.th
                .attr('scope', 'row')
                .class(cls(s.cell, s.label, divided))
                .children(feature.label),
              options.tiers.map((tier, index) => {
                const yes = feature.values[index] ?? false;
                return h.td
                  .key(tier)
                  .class(cls(s.cell, s.mark, yes ? s.yes : s.no, divided))
                  .children(
                    h.span.attr('aria-hidden', 'true').children(yes ? '✓' : '×'),
                    h.span
                      .class(cls(a11y.hidden))
                      .children(yes ? labels.included : labels.excluded),
                  );
              }),
            );
          }),
        ),
      ),
  );
};
