import { space } from '@repo/design-system/ui/tokens.stylex';
import { steps as uiSteps } from '@repo/design-system/ui/web/steps';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const steps = [
  { title: 'Account', description: 'Create a login' },
  { title: 'Property', description: 'Pick a building' },
  { title: 'Lease', description: 'Review terms' },
  { title: 'Done' },
] as const;
const layout = stylex.create({
  root: { display: 'flex', flexDirection: 'column', gap: space[10], width: 720, maxWidth: '100%' },
});

export function gallerySteps<M>(h: Html.H<M>) {
  return {
    steps: () =>
      h.div
        .class(stylex.props(layout.root).className)
        .children(
          uiSteps(h, { steps, currentStep: 1 }),
          uiSteps(h, { steps: steps.slice(0, 3), currentStep: 2, orientation: 'vertical' }),
        ),
  };
}
