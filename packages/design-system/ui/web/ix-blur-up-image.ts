import type { IxBlurUpImageOptions } from '@repo/design-system/ui/ix-blur-up-image-options';
import * as IxBlurUpImageState from '@repo/design-system/ui/ix-blur-up-image-state';
import { ixBlurUpImage as ixBlurUpImageStyles } from '@repo/design-system/ui/styles/ix-blur-up-image';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixMediaWeb } from '@repo/design-system/ui/web/internal/ix-media.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ImageOff } from 'lucide';

const decodeImage = async (img: HTMLImageElement, reveal: () => void, fail: () => void) => {
  try {
    await img.decode();
    reveal();
  } catch {
    fail();
  }
};

const watchImage = Mount.makeStream(
  'IxBlurUpWatchImage',
  { args: { src: Schema.String, srcSet: Schema.String } },
  (node: unknown, args) =>
    Stream.callback<typeof IxBlurUpImageState.ixBlurUpImageMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          if (!(node instanceof HTMLElement)) {
            return null;
          }
          const img = node.querySelector<HTMLImageElement>(':scope > img:last-of-type');
          if (img === null) {
            Queue.offerUnsafe(
              queue,
              IxBlurUpImageState.ixBlurUpImageMessage.Settled({
                status: 'loading',
                instant: false,
              }),
            );
            return null;
          }
          let stop: (() => void) | undefined;
          const evaluate = (src: string) => {
            stop?.();
            stop = undefined;
            if (src === '') {
              Queue.offerUnsafe(
                queue,
                IxBlurUpImageState.ixBlurUpImageMessage.Settled({
                  status: 'loading',
                  instant: false,
                }),
              );
              return;
            }
            let alive = true;
            const cached = img.complete && img.naturalWidth > 0;
            const reveal = () => {
              if (alive) {
                Queue.offerUnsafe(
                  queue,
                  IxBlurUpImageState.ixBlurUpImageMessage.Settled({
                    status: 'ready',
                    instant: cached,
                  }),
                );
              }
            };
            const fail = () => {
              if (alive) {
                Queue.offerUnsafe(
                  queue,
                  IxBlurUpImageState.ixBlurUpImageMessage.Settled({
                    status: 'error',
                    instant: cached,
                  }),
                );
              }
            };
            if (img.complete) {
              if (cached) {
                reveal();
              } else {
                fail();
              }
              stop = () => {
                alive = false;
              };
              return;
            }
            Queue.offerUnsafe(
              queue,
              IxBlurUpImageState.ixBlurUpImageMessage.Settled({
                status: 'loading',
                instant: false,
              }),
            );
            const onLoad = () => {
              if (!alive) {
                return;
              }
              if (typeof img.decode === 'function') {
                void decodeImage(img, reveal, fail);
                return;
              }
              reveal();
            };
            img.addEventListener('load', onLoad);
            img.addEventListener('error', fail);
            stop = () => {
              alive = false;
              img.removeEventListener('load', onLoad);
              img.removeEventListener('error', fail);
            };
          };
          evaluate(args.src);
          const observer =
            typeof MutationObserver === 'undefined'
              ? undefined
              : new MutationObserver(() => evaluate(img.getAttribute('src') ?? ''));
          observer?.observe(img, { attributes: true, attributeFilter: ['src', 'srcset'] });
          return () => {
            observer?.disconnect();
            stop?.();
          };
        }),
        (cleanup) => Effect.sync(() => cleanup?.()),
      ),
    ),
);

const IxBlurUpImageControl = Html.component(IxBlurUpImageState.ixBlurUpImageSpec).make({
  init: () => ({ status: 'loading' as const, instant: false }),
  update: {
    Settled: ($, { status, instant }) => {
      if ($.model.status === status && $.model.instant === instant) {
        return $.model;
      }
      const next = $.evolve({ status, instant });
      if (status === 'ready') {
        return next.emit(IxBlurUpImageState.ixBlurUpImageEvents.Ready());
      }
      if (status === 'error') {
        return next.emit(IxBlurUpImageState.ixBlurUpImageEvents.Failed());
      }
      return next;
    },
  },
  parts: (p, model) => ({
    status: model.status,
    instant: model.instant,
    root: p.part('div', (div) =>
      div.onMount(watchImage({ src: p.props.src, srcSet: p.props.srcSet })),
    ),
    img: p.part('img', (img) =>
      img
        .on(
          'load',
          IxBlurUpImageState.ixBlurUpImageMessage.Settled({ status: 'ready', instant: false }),
        )
        .on(
          'error',
          IxBlurUpImageState.ixBlurUpImageMessage.Settled({ status: 'error', instant: false }),
        ),
    ),
  }),
});

/**
 * An image that reserves its dimensions to prevent layout shift and blurs up
 * from a placeholder or background color once loaded.
 */
export function ixBlurUpImage<M>(h: Html.H<M>, options: IxBlurUpImageOptions<M>) {
  const {
    src,
    alt,
    width,
    height,
    placeholder,
    color,
    blur = 14,
    radius = 11,
    srcSet,
    sizes,
    loading = 'lazy',
    fetchPriority,
    className,
  } = options;
  const radiusStyle = ixBlurUpImageStyles[IxBlurUpImageState.blurUpRadiusVariant(radius)];

  return IxBlurUpImageControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { src: src ?? '', srcSet: srcSet ?? '' },
    onEmit: {
      Ready: () => options.onReady?.(),
      Failed: () => options.onError?.(),
    },
    view: (parts) => {
      const shown = parts.status === 'ready';
      return parts
        .root(
          h.div
            .attrs({
              'aria-busy': parts.status === 'loading' ? 'true' : 'false',
              'data-status': parts.status,
            })
            .style({
              aspectRatio: `${width} / ${height}`,
              ...(color === undefined ? {} : { backgroundColor: color }),
            })
            .class(stylex.props(ixBlurUpImageStyles.root, radiusStyle).className, className),
        )
        .children(
          placeholder &&
            h.img
              .attrs({
                src: placeholder,
                alt: '',
                'aria-hidden': 'true',
                draggable: 'false',
              })
              .class(stylex.props(ixBlurUpImageStyles.layer, ixMediaWeb.cover).className)
              .style({ filter: `blur(${blur}px)`, transform: 'scale(1.08)' }),
          parts.img(
            h.img
              .attrs({
                src,
                srcset: srcSet,
                sizes,
                alt,
                width: String(width),
                height: String(height),
                loading,
                fetchpriority: fetchPriority,
                decoding: 'async',
                draggable: 'false',
              })
              .class(
                stylex.props(
                  ixBlurUpImageStyles.layer,
                  ixMediaWeb.cover,
                  ixMediaWeb.blurUpImage,
                  shown ? ixMediaWeb.blurUpReady : ixMediaWeb.blurUpLoading,
                  parts.instant && ixMediaWeb.instant,
                ).className,
              ),
          ),
          parts.status === 'error' &&
            h.div
              .attr('aria-hidden', 'true')
              .class(stylex.props(ixBlurUpImageStyles.errorOverlay, ixMediaWeb.errorFade).className)
              .children(icon(h, { icon: ImageOff, size: 22 })),
        );
    },
  });
}
