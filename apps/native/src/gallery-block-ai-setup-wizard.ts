import { blockAiSetupWizard } from '@repo/design-system/ui/native/block-ai-setup-wizard';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAiSetupWizard<M>(h: ThemedH<M>) {
  return {
    'block-ai-setup-wizard': () => blockAiSetupWizard(h, { key: 'ai-setup-wizard' }),
  };
}
