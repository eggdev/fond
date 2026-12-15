import { steps as uiSteps } from '@repo/design-system/ui/native/steps';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const steps = [
  { title: 'Account', description: 'Create a login' },
  { title: 'Property', description: 'Pick a building' },
  { title: 'Lease', description: 'Review terms' },
  { title: 'Done' },
] as const;

export function gallerySteps<M>(h: ThemedH<M>) {
  return {
    steps: () =>
      h.view
        .style({ flexDirection: 'column', gap: 40, width: 720, maxWidth: '100%' })
        .children(
          uiSteps(h, { steps, currentStep: 1 }),
          uiSteps(h, { steps: steps.slice(0, 3), currentStep: 2, orientation: 'vertical' }),
        ),
  };
}
