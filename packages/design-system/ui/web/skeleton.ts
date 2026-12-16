import { skeletonLength } from '@repo/design-system/ui/skeleton-options';
import type { SkeletonOptions } from '@repo/design-system/ui/skeleton-options';
import { skeleton as skeletonStyles } from '@repo/design-system/ui/styles/skeleton';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function skeleton<M>(h: Html.H<M>, options: SkeletonOptions = {}) {
  const height = skeletonLength(options.height);
  const width = skeletonLength(options.width);
  const box = h.div.class(
    stylex.props(skeletonStyles.root, options.round && skeletonStyles.round).className,
    options.className,
  );
  return height === undefined && width === undefined
    ? box
    : box.style({
        ...(height === undefined ? {} : { height }),
        ...(width === undefined ? {} : { width }),
      });
}
