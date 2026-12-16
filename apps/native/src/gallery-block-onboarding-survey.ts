import { blockOnboardingSurvey } from '@repo/design-system/ui/native/block-onboarding-survey';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockOnboardingSurvey<M>(h: ThemedH<M>) {
  return {
    'block-onboarding-survey': () => blockOnboardingSurvey(h, { key: 'onboarding-survey' }),
  };
}
