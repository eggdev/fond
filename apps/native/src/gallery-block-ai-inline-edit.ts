import { blockAiInlineEdit } from '@repo/design-system/ui/native/block-ai-inline-edit';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAiInlineEdit<M>(h: ThemedH<M>) {
  return {
    'block-ai-inline-edit': () => blockAiInlineEdit(h, { key: 'ai-inline-edit' }),
  };
}
