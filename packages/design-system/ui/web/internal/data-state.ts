import { dataState } from '@repo/design-system/ui/styles/data-state';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { CircleAlert, RotateCw } from 'lucide';

/** The error state of a data component: the message with an icon, and Retry when the caller can retry. */
export function dataError<M>(
  h: Html.H<M>,
  options: {
    readonly message: string;
    readonly retryLabel: string;
    readonly onRetry?: M | undefined;
  },
) {
  return h.div
    .attr('data-slot', 'data-error')
    .class(stylex.props(dataState.error).className)
    .children(
      WebAlert.alert(h, {
        variant: 'destructive',
        icon: CircleAlert,
        description: options.message,
      }),
      options.onRetry !== undefined &&
        button(h, {
          label: options.retryLabel,
          variant: 'secondary',
          size: 'sm',
          icon: RotateCw,
          onPress: options.onRetry,
        }),
    );
}

/** Skeleton rows in the shape of the content, named for a screen reader. */
export function dataLoading<M>(
  h: Html.H<M>,
  options: { readonly label: string; readonly rows: number },
) {
  return h.div
    .attrs({ role: 'status', 'aria-busy': 'true', 'aria-label': options.label })
    .attr('data-slot', 'data-loading')
    .class(stylex.props(dataState.loading).className)
    .children(
      globalThis.Array.from({ length: options.rows }, (_, index) =>
        skeleton(h, { className: stylex.props(dataState.bar).className }).key(`row-${index}`),
      ),
    );
}
