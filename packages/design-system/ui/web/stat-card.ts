import * as UiStatCardOptions from '@repo/design-system/ui/stat-card-options';
import type { StatCardOptions } from '@repo/design-system/ui/stat-card-options';
import { statCard as statCardStyles } from '@repo/design-system/ui/styles/stat-card';
import { icon } from '@repo/design-system/ui/web/icon';
import * as DataState from '@repo/design-system/ui/web/internal/data-state';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide';

const trendIcons = { up: ArrowUpRight, down: ArrowDownRight, neutral: Minus } as const;

/**
 * One metric: its label, its value, and an optional change with an arrow and
 * a spoken trend, so the direction is not told by color alone. A number
 * prints in `locale`; `loading` holds the value's place with a placeholder,
 * and `error` says why the value is missing, with Retry when `onRetry` is passed.
 */
export function statCard<M>(h: Html.H<M>, options: StatCardOptions<M>) {
  const labels = { ...UiStatCardOptions.statCardLabels, ...options.labels };
  const loading = options.status === 'loading';
  const failed = options.status === 'error';
  const value = () => {
    if (loading) {
      return h.span.children(
        skeleton(h, { className: stylex.props(statCardStyles.valueSkeleton).className }),
        h.span.class(stylex.props(a11y.hidden).className).children(labels.loading),
      );
    }
    return failed
      ? DataState.dataError(h, {
          message: options.errorMessage ?? labels.error,
          retryLabel: labels.retry,
          onRetry: options.onRetry?.(),
        })
      : h.span
          .class(stylex.props(statCardStyles.value).className)
          .children(UiStatCardOptions.statCardValue(options.value, options.locale));
  };
  return h.div
    .attr('aria-busy', loading ? 'true' : undefined)
    .class(stylex.props(statCardStyles.root).className, options.className)
    .children(
      h.div
        .class(stylex.props(statCardStyles.content).className)
        .children(
          h.div
            .class(stylex.props(statCardStyles.row).className)
            .children(
              h.div
                .class(stylex.props(statCardStyles.text).className)
                .children(
                  h.span
                    .class(stylex.props(statCardStyles.label).className)
                    .children(options.label),
                  value(),
                ),
              options.icon &&
                h.div
                  .class(stylex.props(statCardStyles.icon).className)
                  .children(icon(h, { icon: options.icon, size: 16 })),
            ),
          !loading &&
            !failed &&
            (options.change || options.description) &&
            h.div
              .class(stylex.props(statCardStyles.details).className)
              .children(
                options.change &&
                  h.span
                    .class(
                      stylex.props(statCardStyles.change, statCardStyles[options.change.trend])
                        .className,
                    )
                    .children(
                      icon(h, { icon: trendIcons[options.change.trend], size: 12 }),
                      h.span
                        .class(stylex.props(a11y.hidden).className)
                        .children(`${labels[options.change.trend]} `),
                      UiStatCardOptions.statCardValue(options.change.value, options.locale),
                    ),
                options.description &&
                  h.span
                    .class(stylex.props(statCardStyles.description).className)
                    .children(options.description),
              ),
        ),
    );
}
