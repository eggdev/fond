import { blockOnboardingSurvey } from '@repo/design-system/ui/web/block-onboarding-survey';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockOnboardingSurvey<M>(h: Html.H<M>) {
  return {
    'block-onboarding-survey': () =>
      blockFrame(h).children(blockOnboardingSurvey(h, { key: 'onboarding-survey' })),
  };
}
