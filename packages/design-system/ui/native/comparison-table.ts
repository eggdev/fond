import { comparisonTableLabels } from '@repo/design-system/ui/comparison-table-options';
import type { ComparisonTableOptions } from '@repo/design-system/ui/comparison-table-options';
import { comparisonTable as comparisonTableStyles } from '@repo/design-system/ui/native/styles/comparison-table';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * A feature grid: a header row of tiers, then a row per feature with a check
 * or a cross per tier, each spoken as "Included" or "Not included".
 */
export const comparisonTable = <M>(h: ThemedH<M>, options: ComparisonTableOptions) => {
  const s = comparisonTableStyles(h.reads.theme);
  const labels = { ...comparisonTableLabels, ...options.labels };
  const text = (style: { readonly view: object; readonly text: object }) => ({
    ...s.cell.view,
    ...s.cell.text,
    ...style.view,
    ...style.text,
  });
  return h.view
    .prop('accessibilityLabel', options.label)
    .style({ ...s.root.view })
    .children(
      h.view.style({ ...s.row.view, ...s.head.view }).children(
        h.text.style(text(s.head)).children(labels.feature),
        options.tiers.map((tier) =>
          h.text
            .key(tier)
            .style({ ...text(s.head), ...s.mark.text })
            .children(tier),
        ),
      ),
      options.features.map((feature) =>
        h.view
          .key(feature.label)
          .style(s.row.view)
          .children(
            h.text.style(text(s.label)).children(feature.label),
            options.tiers.map((tier, index) => {
              const yes = feature.values[index] ?? false;
              return h.text
                .key(tier)
                .prop('accessibilityLabel', `${tier}: ${yes ? labels.included : labels.excluded}`)
                .style({ ...text(yes ? s.yes : s.no), ...s.mark.text })
                .children(yes ? '✓' : '×');
            }),
          ),
      ),
    );
};
