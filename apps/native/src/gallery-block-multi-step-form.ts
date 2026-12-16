import { blockMultiStepForm } from '@repo/design-system/ui/native/block-multi-step-form';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockMultiStepForm<M>(h: ThemedH<M>) {
  return {
    'block-multi-step-form': () => blockMultiStepForm(h, { key: 'multi-step-form' }),
  };
}
