import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const onboardingStepperMeta = {
  component: 'onboardingStepper',
  whenNotToUse: [],
  aliases: ['onboarding', 'setup steps', 'wizard'],
  example:
    "OnboardingStepper<M, never>(h, { key: 'main', progressStyle: 'segments', labelMode: 'all', onSkip: onboardingSkipped, steps })",
} satisfies ComponentMeta;
