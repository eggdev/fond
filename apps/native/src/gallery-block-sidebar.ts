import { blockSidebar } from '@repo/design-system/ui/native/block-sidebar';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSidebar<M>(h: ThemedH<M>) {
  return {
    'block-sidebar': () => blockSidebar(h, { key: 'sidebar' }),
  };
}
