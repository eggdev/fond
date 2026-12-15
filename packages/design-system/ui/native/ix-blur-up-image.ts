import { Image } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxBlurUpImageOptions } from '@repo/design-system/ui/ix-blur-up-image-options';
import * as IxBlurUpImageState from '@repo/design-system/ui/ix-blur-up-image-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixBlurUpImage as ixBlurUpImageStyles } from '@repo/design-system/ui/native/styles/ix-blur-up-image';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ImageOff } from 'lucide';

const IxBlurUpImageControl = Native.component(IxBlurUpImageState.ixBlurUpImageSpec).make({
  init: ({ props }) => ({
    status: props.src === '' ? ('loading' as const) : ('loading' as const),
    instant: false,
  }),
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
    image: p.part((image) =>
      image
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
export function ixBlurUpImage<M>(h: ThemedH<M>, options: IxBlurUpImageOptions<M>) {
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
    className,
  } = options;
  const styles = ixBlurUpImageStyles(h.reads.theme);
  const radiusStyle = styles[IxBlurUpImageState.blurUpRadiusVariant(radius)].view;
  const aspectRatio = IxBlurUpImageState.blurUpAspectRatio(width, height);

  return IxBlurUpImageControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { src: src ?? '', srcSet: srcSet ?? '' },
    onEmit: {
      Ready: () => options.onReady?.(),
      Failed: () => options.onError?.(),
    },
    view: (parts) => {
      const shown = parts.status === 'ready';
      const root = h.view
        .style({
          ...styles.root.view,
          ...radiusStyle,
          aspectRatio,
          ...(color === undefined ? {} : { backgroundColor: color }),
        })
        .prop('accessibilityState', { busy: parts.status === 'loading' })
        .prop('accessibilityLabel', alt);
      const withClass = className ? root.prop('className', className) : root;
      return withClass.children(
        placeholder !== undefined &&
          placeholder !== '' &&
          Image(h, { source: placeholder, resizeMode: 'cover' })
            .style(styles.layer.view)
            .prop('blurRadius', blur)
            .prop('accessibilityElementsHidden', true)
            .prop('importantForAccessibility', 'no-hide-descendants'),
        src !== undefined &&
          src !== '' &&
          parts
            .image(Image(h, { source: src, resizeMode: 'cover' }))
            .style({
              ...styles.layer.view,
              opacity: shown ? 1 : 0,
            })
            .prop('accessible', true)
            .prop('accessibilityRole', 'image')
            .prop('accessibilityLabel', alt),
        parts.status === 'error' &&
          h.view
            .style(styles.errorOverlay.view)
            .prop('accessibilityElementsHidden', true)
            .prop('importantForAccessibility', 'no-hide-descendants')
            .children(icon(h, { icon: ImageOff, size: 22, color: h.reads.theme.fgMuted })),
      );
    },
  });
}
