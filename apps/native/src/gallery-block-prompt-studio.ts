import { blockPromptStudio } from '@repo/design-system/ui/native/block-prompt-studio';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockPromptStudio<M>(h: ThemedH<M>) {
  return {
    'block-prompt-studio': () => blockPromptStudio(h, { key: 'prompt-studio' }),
  };
}
