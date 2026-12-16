import { blockMultiStepForm } from '@repo/design-system/ui/web/block-multi-step-form';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockMultiStepForm<M>(h: Html.H<M>) {
  return {
    'block-multi-step-form': () =>
      blockFrame(h).children(blockMultiStepForm(h, { key: 'multi-step-form' })),
  };
}
