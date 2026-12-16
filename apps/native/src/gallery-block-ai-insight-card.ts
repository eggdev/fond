import { blockAiInsightCard } from '@repo/design-system/ui/native/block-ai-insight-card';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAiInsightCard<M>(h: ThemedH<M>) {
  return {
    'block-ai-insight-card': () => blockAiInsightCard(h, { key: 'ai-insight-card' }),
  };
}
