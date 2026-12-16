import { blockHelpCenter } from '@repo/design-system/ui/native/block-help-center';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockHelpCenter<M>(h: ThemedH<M>) {
  return {
    'block-help-center': () => blockHelpCenter(h, { key: 'help-center' }),
  };
}
