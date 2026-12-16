import { blockProfilePage } from '@repo/design-system/ui/native/block-profile-page';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockProfilePage<M>(h: ThemedH<M>) {
  return {
    'block-profile-page': () => blockProfilePage(h, { key: 'profile-page' }),
  };
}
