import { blockOnboardingIllustration } from '@repo/design-system/ui/native/block-onboarding-illustration';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockOnboardingIllustration<M>(h: ThemedH<M>) {
  return {
    'block-onboarding-illustration': () =>
      blockOnboardingIllustration(h, { key: 'onboarding-illustration' }),
  };
}
