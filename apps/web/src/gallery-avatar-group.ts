import * as GalleryAvatars from '@repo/application/ui/gallery-avatars';
import { avatarGroup } from '@repo/design-system/ui/web/avatar-group';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  column: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 16 },
});
export function galleryAvatarGroup<M>(h: Html.H<M>) {
  return {
    'avatar-group': () =>
      h.div.class(stylex.props(layout.column).className).children(
        avatarGroup(h, { key: 'sm', items: GalleryAvatars.galleryAvatarItems, size: 'sm' }),
        avatarGroup(h, { key: 'md', items: GalleryAvatars.galleryAvatarItems, size: 'md' }),
        avatarGroup(h, {
          key: 'lg',
          items: GalleryAvatars.galleryAvatarItems,
          size: 'lg',
          max: 3,
        }),
      ),
  };
}
