import * as GalleryAvatars from '@repo/application/ui/gallery-avatars';
import { avatarGroup } from '@repo/design-system/ui/native/avatar-group';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryAvatarGroup<M>(h: ThemedH<M>) {
  return {
    'avatar-group': () =>
      h.view.style({ flexDirection: 'column', alignItems: 'flex-start', gap: 16 }).children(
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
