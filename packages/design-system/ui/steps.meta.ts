import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const stepsMeta = {
  component: 'steps',
  whenNotToUse: [],
  aliases: ['stepper', 'progress steps'],
  example: 'steps(h, { steps, currentStep: 1 })',
} satisfies ComponentMeta;
