import type {
  BlockEmpty,
  BlockStatus,
  BlockStatusLabels,
} from '@repo/design-system/ui/block-analytics';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import { blockAnalytics } from '@repo/design-system/ui/native/styles/block-analytics';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleAlert, RotateCcw } from 'lucide';

/** What an analytics block shows under its header in each state. */
export type StatusBodyOptions<M, C> = {
  readonly status: BlockStatus;
  readonly errorMessage: string;
  /** The retry message, when the caller can load again. */
  readonly retry: M | undefined;
  readonly empty: BlockEmpty;
  /** Whether the data holds nothing to show. */
  readonly isEmpty: boolean;
  readonly labels: BlockStatusLabels;
  /** How many rows the loading shape draws, to match the content it stands for. */
  readonly rows?: number | undefined;
  /** The content once the data is in and holds something. */
  readonly ready: () => C;
};

/**
 * The body of an analytics block: the shape of the content while it loads, the
 * error with a retry, the empty copy, or the content. The header stays, so a
 * picker can still change what loads.
 */
export function statusBody<M, C>(h: ThemedH<M>, o: StatusBodyOptions<M, C>) {
  const s = blockAnalytics(h.reads.theme);
  if (o.status === 'loading') {
    return h.view
      .key('loading')
      .prop('accessible', true)
      .prop('accessibilityLabel', o.labels.loading)
      .prop('accessibilityState', { busy: true })
      .style(s.body.view)
      .children(
        globalThis.Array.from({ length: o.rows ?? 4 }, (_, i) =>
          skeleton(h, { height: 12 }).key(`row-${i}`),
        ),
      );
  }
  if (o.status === 'error') {
    return h.view
      .key('error')
      .style(s.error.view)
      .children(
        NativeAlert.alert(h, {
          variant: 'destructive',
          icon: CircleAlert,
          title: o.errorMessage === '' ? o.labels.error : o.errorMessage,
        }),
        o.retry !== undefined &&
          button(h, {
            label: o.labels.retry,
            icon: RotateCcw,
            variant: 'secondary',
            small: true,
            onPress: o.retry,
          }),
      );
  }
  if (o.isEmpty) {
    return h.view
      .key('empty')
      .style(s.body.view)
      .children(
        emptyState<M, never>(h, {
          title: o.empty.title,
          ...(o.empty.description === undefined ? {} : { description: o.empty.description }),
        }),
      );
  }
  return o.ready();
}
