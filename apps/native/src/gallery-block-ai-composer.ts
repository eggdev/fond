import { blockAiComposer } from '@repo/design-system/ui/native/block-ai-composer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAiComposer<M>(h: ThemedH<M>) {
  return {
    'block-ai-composer': () => blockAiComposer(h, { key: 'ai-composer' }),
  };
}
