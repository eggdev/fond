import { blockFeedbackBoard } from '@repo/design-system/ui/native/block-feedback-board';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockFeedbackBoard<M>(h: ThemedH<M>) {
  return {
    'block-feedback-board': () => blockFeedbackBoard(h, { key: 'feedback-board' }),
  };
}
