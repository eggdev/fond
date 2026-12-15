import type { AvatarOptions } from '@repo/design-system/ui/avatar-options';
import { avatar as avatarStyles } from '@repo/design-system/ui/styles/avatar';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Avatar as KitAvatar } from 'effect/ui/kit';

type Span<M> = ReturnType<Html.H<M>['span']['attr']>;
type Picture<M> = ReturnType<Html.H<M>['img']['attr']>;

export function avatar<M, R = never>(
  h: Html.H<M>,
  options: AvatarOptions<Span<M>, Picture<M>, Span<M>, View.Content<M, R>>,
) {
  const { key, view, ...props } = options;
  return KitAvatar(h, {
    key,
    props,
    view: (p) =>
      view({
        status: p.imageLoadingStatus,
        root: (o = {}) =>
          p.root(h.span.class(stylex.props(avatarStyles.root).className, o.className)),
        image: (o = {}) =>
          p.image(
            h.img
              .class(stylex.props(avatarStyles.image).className, o.className)
              .attr('alt', o.alt)
              .attr('decoding', 'async')
              .attr('loading', 'lazy'),
          ),
        fallback: (o = {}) =>
          p.fallback(h.span.class(stylex.props(avatarStyles.fallback).className, o.className)),
      }),
  });
}
