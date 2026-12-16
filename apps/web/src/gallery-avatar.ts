import * as GalleryAvatars from '@repo/application/ui/gallery-avatars';
import { avatar } from '@repo/design-system/ui/web/avatar';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const demo = stylex.create({ row: { display: 'flex', alignItems: 'center', gap: 16 } });
export function galleryAvatar<M>(h: Html.H<M>) {
  return {
    avatar: () =>
      h.div.class(stylex.props(demo.row).className).children(
        avatar(h, {
          key: 'loaded',
          src: GalleryAvatars.galleryAvatarImage,
          view: (a) =>
            a.root().children(a.image({ alt: 'Ada Lovelace' }), a.fallback()?.children('AL')),
        }),
        avatar(h, {
          key: 'broken',
          src: GalleryAvatars.brokenAvatarImage,
          view: (a) =>
            a.root().children(a.image({ alt: 'Grace Hopper' }), a.fallback()?.children('GH')),
        }),
        avatar(h, {
          key: 'none',
          view: (a) =>
            a
              .root()
              .style({ width: '48px', height: '48px' })
              .children(
                a.fallback()?.style({ fontSize: '16px', lineHeight: '24px' })?.children('BE'),
              ),
        }),
      ),
  };
}
