import type { IxSkeletonSwapOptions } from '@repo/design-system/ui/ix-skeleton-swap-options';
import * as IxSkeletonSwapState from '@repo/design-system/ui/ix-skeleton-swap-state';
import { ixSkeletonSwap as ixSkeletonSwapStyles } from '@repo/design-system/ui/styles/ix-skeleton-swap';
import { ixMediaWeb } from '@repo/design-system/ui/web/internal/ix-media.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const observeOverflow = Mount.makeStream('IxSkeletonSwapOverflow', { args: {} }, (node: unknown) =>
  Stream.callback<typeof IxSkeletonSwapState.ixSkeletonSwapMessage.Type>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        if (!(node instanceof HTMLElement)) {
          return null;
        }
        const check = () => {
          Queue.offerUnsafe(
            queue,
            IxSkeletonSwapState.ixSkeletonSwapMessage.Scrollable({
              value: node.scrollHeight - node.clientHeight > 1,
            }),
          );
        };
        check();
        if (typeof ResizeObserver === 'undefined') {
          return null;
        }
        const observer = new ResizeObserver(check);
        observer.observe(node);
        const inner = node.firstElementChild;
        if (inner) {
          observer.observe(inner);
        }
        return () => observer.disconnect();
      }),
      (cleanup) => Effect.sync(() => cleanup?.()),
    ),
  ),
);

const IxSkeletonSwapControl = Html.component(IxSkeletonSwapState.ixSkeletonSwapSpec).make({
  ...IxSkeletonSwapState.ixSkeletonSwapState,
  parts: (p, model) => ({
    showSkeleton: model.visible,
    busy: !p.props.ready,
    scrollable: model.scrollable,
    shell: p.part('div', (div) => div.onMount(observeOverflow({}))),
  }),
});

/** Content that replaces a skeleton of the same height without a layout shift. */
export function ixSkeletonSwap<M, R = never>(
  h: Html.H<M>,
  options: IxSkeletonSwapOptions<View.Content<M, R>>,
) {
  const {
    key,
    ready,
    children,
    lines = 3,
    lineHeight = 21,
    barHeight = 9,
    reserve,
    delay = 120,
    minVisible = 380,
    label,
    skeleton,
    className,
  } = options;
  const uid = h.id('skeleton-swap', key);
  const box = reserve ?? lines * lineHeight;

  return IxSkeletonSwapControl(h, {
    key,
    props: { ready, delay, minVisible },
    view: (parts) => {
      const show = parts.showSkeleton;
      return parts
        .shell(
          h.div
            .attrs({
              'aria-busy': ready ? 'false' : 'true',
              'aria-label': label,
              tabindex: parts.scrollable ? '0' : undefined,
              'data-state': show ? 'skeleton' : 'content',
            })
            .style({ height: `${box}px` })
            .class(
              stylex.props(ixSkeletonSwapStyles.root, ixMediaWeb.skeletonRoot).className,
              className,
            ),
        )
        .children(
          h.div
            .key('body')
            .class(
              stylex.props(
                ixSkeletonSwapStyles.body,
                ixMediaWeb.skeletonBody,
                show ? ixMediaWeb.skeletonBodyHidden : ixMediaWeb.skeletonBodyVisible,
              ).className,
            )
            .children(children),
          h.div
            .key(`${uid}-skeleton`)
            .attr('aria-hidden', 'true')
            .class(
              stylex.props(
                ixSkeletonSwapStyles.skeletonOverlay,
                ixMediaWeb.skeletonLayer,
                show ? ixMediaWeb.skeletonVisible : ixMediaWeb.skeletonHidden,
              ).className,
            )
            .children(
              skeleton ??
                h.div.class(stylex.props(ixSkeletonSwapStyles.lines).className).children(
                  globalThis.Array.from({ length: lines }, (_, i) =>
                    h.div
                      .key(`${uid}-line-${i}`)
                      .class(stylex.props(ixSkeletonSwapStyles.lineRow).className)
                      .style({ height: `${lineHeight}px` })
                      .children(
                        h.div.class(stylex.props(ixSkeletonSwapStyles.bar).className).style({
                          height: `${barHeight}px`,
                          width: `${IxSkeletonSwapState.skeletonLineWidth(i, lines)}%`,
                        }),
                      ),
                  ),
                ),
            ),
          label &&
            h.span
              .key('status')
              .attr('role', 'status')
              .class(stylex.props(a11y.hidden).className)
              .children(ready ? `${label} loaded` : ''),
        );
    },
  });
}
