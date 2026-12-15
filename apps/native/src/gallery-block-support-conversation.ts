import { blockSupportConversation } from '@repo/design-system/ui/native/block-support-conversation';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSupportConversation<M>(h: ThemedH<M>) {
  return {
    'block-support-conversation': () =>
      blockSupportConversation(h, { key: 'support-conversation' }),
  };
}
