import { blockOnboardingIllustration } from '@repo/design-system/ui/web/block-onboarding-illustration';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockOnboardingIllustration<M>(h: Html.H<M>) {
  return {
    'block-onboarding-illustration': () =>
      blockFrame(h).children(blockOnboardingIllustration(h, { key: 'onboarding-illustration' })),
  };
}
