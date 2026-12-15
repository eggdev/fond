import { blockAiAnswer } from '@repo/design-system/ui/native/block-ai-answer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAiAnswer<M>(h: ThemedH<M>) {
  return {
    'block-ai-answer': () => blockAiAnswer(h, { key: 'ai-answer' }),
  };
}
