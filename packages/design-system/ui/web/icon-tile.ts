import type {
  IconTileOptions,
  IconTileSize,
  IconTileVariant,
} from '@repo/design-system/ui/icon-tile-options';
import { iconTile as iconTileStyles } from '@repo/design-system/ui/styles/icon-tile';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type Target<M> = ReturnType<Html.H<M>['a']['attr']>;
export function iconTile<M>(h: Html.H<M>, options: IconTileOptions<Target<M>> = {}) {
  const variant: IconTileVariant = options.variant ?? 'outline';
  const size: IconTileSize = options.size ?? 'default';
  const target = options.element ?? h.span;
  return target
    .attrs({
      'data-slot': 'icon-tile',
      'data-variant': variant,
      'data-size': size,
      ...(options.color === undefined ? {} : { style: `color:${options.color}` }),
    })
    .class(
      stylex.props(
        iconTileStyles.root,
        iconTileStyles[variant],
        iconTileStyles[size === 'default' ? 'defaultSize' : size],
        iconTileStyles[options.radius === 'full' ? 'fullRadius' : 'defaultRadius'],
      ).className,
      options.className,
    );
}
