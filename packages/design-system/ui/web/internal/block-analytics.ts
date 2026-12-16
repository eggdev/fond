import type {
  BlockEmpty,
  BlockStatus,
  BlockStatusLabels,
} from '@repo/design-system/ui/block-analytics';
import { blockAnalytics as s } from '@repo/design-system/ui/styles/block-analytics';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { CircleAlert, RotateCcw } from 'lucide';

/** What an analytics block shows under its header in each state. */
export type StatusBodyOptions<M> = {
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
  readonly ready: () => View.Content<M>;
};

/**
 * The body of an analytics block: the shape of the content while it loads, the
 * error with a retry, the empty copy, or the content. The header stays, so a
 * picker can still change what loads.
 */
export function statusBody<M>(h: Html.H<M>, o: StatusBodyOptions<M>): View.Content<M> {
  if (o.status === 'loading') {
    return h.div
      .key('loading')
      .attr('aria-busy', 'true')
      .class(AgentKit.css(s.body))
      .children(
        h.span
          .attr('role', 'status')
          .class(AgentKit.css(blockChromeWeb.srOnly))
          .children(o.labels.loading),
        globalThis.Array.from({ length: o.rows ?? 4 }, (_, i) =>
          skeleton(h, { height: 12 }).key(`row-${i}`),
        ),
      );
  }
  if (o.status === 'error') {
    return h.div
      .key('error')
      .class(AgentKit.css(s.error))
      .children(
        WebAlert.alert(h, {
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
    return h.div
      .key('empty')
      .class(AgentKit.css(s.body))
      .children(
        emptyState(h, {
          title: o.empty.title,
          ...(o.empty.description === undefined ? {} : { description: o.empty.description }),
        }),
      );
  }
  return o.ready();
}
