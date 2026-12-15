import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { dataState } from '@repo/design-system/ui/native/styles/data-state';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleAlert, RotateCw } from 'lucide';

/** The error state of a data component: the message with an icon, and Retry when the caller can retry. */
export function dataError<M>(
  h: ThemedH<M>,
  options: {
    readonly message: string;
    readonly retryLabel: string;
    readonly onRetry?: M | undefined;
  },
) {
  return h.view.style(dataState(h.reads.theme).error.view).children(
    NativeAlert.alert(h, {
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

/** Placeholder rows in the shape of the content, named for a screen reader. */
export function dataLoading<M>(
  h: ThemedH<M>,
  options: { readonly label: string; readonly rows: number },
) {
  const styles = dataState(h.reads.theme);
  return h.view
    .prop('accessible', true)
    .prop('accessibilityRole', 'progressbar')
    .prop('accessibilityLabel', options.label)
    .prop('accessibilityState', { busy: true })
    .style(styles.loading.view)
    .children(
      globalThis.Array.from({ length: options.rows }, (_, index) =>
        h.view.key(`row-${index}`).style(styles.bar.view),
      ),
    );
}
