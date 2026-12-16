import type {
  IxLoadMoreOptions,
  IxLoadMoreStatus,
} from '@repo/design-system/ui/ix-load-more-options';
import * as IxLoadMoreState from '@repo/design-system/ui/ix-load-more-state';
import type { IxLoadMoreMessage } from '@repo/design-system/ui/ix-load-more-state';
import { ixLoadMore as ixLoadMoreStyles } from '@repo/design-system/ui/styles/ix-load-more';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixListsWeb } from '@repo/design-system/ui/web/internal/ix-lists.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Match, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, LoaderCircle, RotateCcw } from 'lucide';

const ixLoadMoreSentinel = Mount.makeStream(
  'IxLoadMoreSentinel',
  {
    args: {
      auto: Schema.Boolean,
      status: IxLoadMoreState.ixLoadMoreStatusSchema,
      rootId: Schema.String,
      rootMargin: Schema.String,
    },
  },
  (node: unknown, args, changes) =>
    Stream.callback<IxLoadMoreMessage>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof Element) || typeof IntersectionObserver === 'undefined') {
          return;
        }
        let current = args;
        let observer: IntersectionObserver | undefined;

        const observe = () => {
          observer?.disconnect();
          observer = undefined;
          if (!current.auto || current.status === 'end') {
            return;
          }
          const escaped = current.rootId.replaceAll('"', String.raw`\"`);
          const root = current.rootId === '' ? null : document.querySelector(`[id="${escaped}"]`);
          observer = new IntersectionObserver(
            (entries) => {
              const entry = entries.at(-1);
              if (entry === undefined) {
                return;
              }
              Queue.offerUnsafe(
                queue,
                entry.isIntersecting
                  ? IxLoadMoreState.ixLoadMoreMessage.SentinelEntered()
                  : IxLoadMoreState.ixLoadMoreMessage.SentinelLeft(),
              );
            },
            { root, rootMargin: current.rootMargin, threshold: 0 },
          );
          observer.observe(node);
        };

        observe();
        yield* Effect.addFinalizer(() => Effect.sync(() => observer?.disconnect()));

        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const previous = current;
            current = next;
            if (
              next.auto !== previous.auto ||
              (next.status === 'end') !== (previous.status === 'end') ||
              next.rootId !== previous.rootId ||
              next.rootMargin !== previous.rootMargin
            ) {
              observe();
            } else if (
              previous.status === 'loading' &&
              next.status === 'idle' &&
              observer !== undefined
            ) {
              observer.unobserve(node);
              observer.observe(node);
            }
          }),
        ).pipe(Effect.forkScoped);
      }),
    ),
);

const IxLoadMoreControl = Html.component(IxLoadMoreState.ixLoadMoreSpec).make({
  init: () => null,
  update: {
    Pressed: ($) =>
      $.props.status === 'idle' || $.props.status === 'error'
        ? $.emit(IxLoadMoreState.ixLoadMoreEvents.LoadRequested({ manual: true }))
        : $.model,
    SentinelEntered: ($) =>
      $.props.auto && $.props.status === 'idle'
        ? $.emit(IxLoadMoreState.ixLoadMoreEvents.LoadRequested({ manual: false }))
        : $.model,
    SentinelLeft: ($) => $.emit(IxLoadMoreState.ixLoadMoreEvents.SentinelLeft()),
  },
  parts: (p) => ({
    status: p.props.status,
    sentinel: p.part('div', (el) =>
      el.onMount(
        ixLoadMoreSentinel({
          auto: p.props.auto,
          status: p.props.status,
          rootId: p.props.rootId,
          rootMargin: p.props.rootMargin,
        }),
      ),
    ),
    trigger: p.part('button', (btn) =>
      btn.on('click', IxLoadMoreState.ixLoadMoreMessage.Pressed()),
    ),
  }),
});

function statusIcon<M>(h: Html.H<M>, status: IxLoadMoreStatus) {
  return Match.value(status).pipe(
    Match.when('idle', () => icon(h, { icon: ChevronDown, size: 14 })),
    Match.when('loading', () =>
      icon(h, {
        icon: LoaderCircle,
        size: 14,
        className: stylex.props(ixListsWeb.spinner).className,
      }),
    ),
    Match.when('error', () => icon(h, { icon: RotateCcw, size: 14 })),
    Match.when('end', () => icon(h, { icon: Check, size: 14 })),
    Match.exhaustive,
  );
}

function toneStyle(status: IxLoadMoreStatus) {
  return Match.value(status).pipe(
    Match.when('idle', () => ixLoadMoreStyles.toneIdle),
    Match.when('loading', () => ixLoadMoreStyles.toneLoading),
    Match.when('error', () => ixLoadMoreStyles.toneError),
    Match.when('end', () => ixLoadMoreStyles.toneEnd),
    Match.exhaustive,
  );
}

export function ixLoadMore<M>(h: Html.H<M>, options: IxLoadMoreOptions<M>) {
  const auto = options.auto ?? true;
  const label = IxLoadMoreState.resolveIxLoadMoreLabel(options.status, options.labels);
  const interactive = options.status === 'idle' || options.status === 'error';
  const tone = toneStyle(options.status);

  return IxLoadMoreControl(h, {
    key: options.key,
    props: {
      status: options.status,
      auto,
      rootId: options.rootId ?? '',
      rootMargin: options.rootMargin ?? '600px 0px',
    },
    onEmit: {
      LoadRequested: ({ manual }) => options.onLoad(manual),
      SentinelLeft: () => options.onSentinelLeave?.(),
    },
    view: (parts) =>
      h.div
        .attr('data-slot', 'load-more')
        .attr('data-status', parts.status)
        .class(stylex.props(ixLoadMoreStyles.root).className, options.className)
        .children(
          parts.sentinel(
            h.div
              .attr('aria-hidden', 'true')
              .class(stylex.props(ixLoadMoreStyles.sentinel).className),
          ),
          interactive
            ? parts
                .trigger(
                  h.button
                    .attrs({ type: 'button', 'aria-busy': 'false' })
                    .class(
                      stylex.props(ixLoadMoreStyles.control, ixListsWeb.loadMoreButton, tone)
                        .className,
                    ),
                )
                .children(
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(stylex.props(ixLoadMoreStyles.icon).className)
                    .children(statusIcon(h, parts.status)),
                  h.span
                    .class(stylex.props(ixLoadMoreStyles.label, tone).className)
                    .children(label),
                )
            : h.div
                .attrs({
                  role: 'status',
                  'aria-live': 'polite',
                  'aria-busy': parts.status === 'loading' ? 'true' : undefined,
                })
                .class(
                  stylex.props(ixLoadMoreStyles.control, ixLoadMoreStyles.controlStatus, tone)
                    .className,
                )
                .children(
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(stylex.props(ixLoadMoreStyles.icon).className)
                    .children(statusIcon(h, parts.status)),
                  h.span
                    .class(stylex.props(ixLoadMoreStyles.label, tone).className)
                    .children(label),
                ),
        ),
  });
}
