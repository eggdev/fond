import { icon } from '@repo/design-system/ui/native/icon';
import * as DataState from '@repo/design-system/ui/native/internal/data-state';
import { statCard as statCardStyles } from '@repo/design-system/ui/native/styles/stat-card';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as UiStatCardOptions from '@repo/design-system/ui/stat-card-options';
import type { StatCardOptions } from '@repo/design-system/ui/stat-card-options';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide';

const trendIcons = { up: ArrowUpRight, down: ArrowDownRight, neutral: Minus } as const;

/**
 * One metric: its label, its value, and an optional change with an arrow and
 * a spoken trend. A number prints in `locale`; `loading` holds the value's
 * place with a placeholder, and `error` says why the value is missing, with
 * Retry when `onRetry` is passed.
 */
export function statCard<M>(h: ThemedH<M>, options: StatCardOptions<M>) {
  const s = statCardStyles(h.reads.theme);
  const labels = { ...UiStatCardOptions.statCardLabels, ...options.labels };
  const loading = options.status === 'loading';
  const failed = options.status === 'error';
  const value = () => {
    if (loading) {
      return h.view
        .prop('accessible', true)
        .prop('accessibilityLabel', labels.loading)
        .style(s.valueSkeleton.view);
    }
    return failed
      ? DataState.dataError(h, {
          message: options.errorMessage ?? labels.error,
          retryLabel: labels.retry,
          onRetry: options.onRetry?.(),
        })
      : h.text
          .style({ ...s.value.text, fontVariant: ['tabular-nums'] })
          .children(UiStatCardOptions.statCardValue(options.value, options.locale));
  };
  const { change } = options;
  const trend = s[change?.trend ?? 'neutral'];
  let root = h.view.prop('accessibilityState', { busy: loading }).style(s.root.view);
  if (options.className) {
    root = root.prop('className', options.className);
  }
  return root.children(
    h.view.style(s.content.view).children(
      h.view
        .style(s.row.view)
        .children(
          h.view
            .style(s.text.view)
            .children(h.text.style(s.label.text).children(options.label), value()),
          options.icon &&
            h.view.style(s.icon.view).children(icon(h, { icon: options.icon, size: 16 })),
        ),
      Boolean(!loading && !failed && (change || options.description)) &&
        h.view.style(s.details.view).children(
          change &&
            h.view
              .prop('accessible', true)
              .prop(
                'accessibilityLabel',
                `${labels[change.trend]} ${UiStatCardOptions.statCardValue(change.value, options.locale)}`,
              )
              .style({ ...s.change.view, ...trend.view })
              .children(
                icon(h, { icon: trendIcons[change.trend], size: 12, color: trend.text.color }),
                h.text
                  .style({ ...s.change.text, ...trend.text, fontVariant: ['tabular-nums'] })
                  .children(UiStatCardOptions.statCardValue(change.value, options.locale)),
              ),
          options.description !== undefined &&
            options.description !== '' &&
            h.text
              .style({ ...s.description.text, fontVariant: ['tabular-nums'] })
              .children(options.description),
        ),
    ),
  );
}
