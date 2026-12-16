import { blockAiFeatureLaunch } from '@repo/design-system/ui/native/block-ai-feature-launch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAiFeatureLaunch<M>(h: ThemedH<M>) {
  return {
    'block-ai-feature-launch': () => blockAiFeatureLaunch(h, { key: 'ai-feature-launch' }),
  };
}
