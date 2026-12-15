import { blockAiSidePanel } from '@repo/design-system/ui/native/block-ai-side-panel';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAiSidePanel<M>(h: ThemedH<M>) {
  return {
    'block-ai-side-panel': () => blockAiSidePanel(h, { key: 'ai-side-panel' }),
  };
}
