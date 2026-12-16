import type { OnboardingStepperStep } from '@repo/design-system/ui/ix-onboarding-options';
import { onboardingButton } from '@repo/design-system/ui/web/internal/onboarding-actions';
import { onboardingPanel as s } from '@repo/design-system/ui/web/internal/onboarding-panel.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type ButtonBuilder<M> = ReturnType<Html.H<M>['button']['attr']>;

const cx = (...styles: (typeof s)[keyof typeof s][]) => stylex.props(...styles).className;

/**
 * The list of reached steps. It is visually hidden until focus enters it, so
 * the progress shape stays uncluttered. `decorate` puts the host's handlers on
 * the button of a reached step; `list` is the list's own part.
 */
export function renderOnboardingNavigation<M>(
  h: Html.H<M>,
  options: {
    readonly steps: ReadonlyArray<OnboardingStepperStep>;
    readonly index: number;
    readonly furthest: number;
    readonly label: string;
    readonly decorate: (button: ButtonBuilder<M>, stepIndex: number) => ButtonBuilder<M>;
  },
) {
  const { steps, index, furthest, label, decorate } = options;
  return h.nav
    .class(cx(s.stepNav))
    .attrs({ 'aria-label': label })
    .children(
      h.ol.class(cx(s.navigation)).children(
        steps.map((step, stepIndex) =>
          h.li.key(step.id).children(
            stepIndex <= furthest
              ? decorate(
                  onboardingButton(h, 'step').attrs({
                    'data-current': stepIndex === index ? 'true' : undefined,
                    tabindex: stepIndex === index ? '0' : '-1',
                    'aria-current': stepIndex === index ? 'step' : undefined,
                    'aria-label': `Step ${stepIndex + 1} of ${steps.length}: ${step.label}`,
                  }),
                  stepIndex,
                ).children(step.label)
              : h.span.class(cx(s.stepLabel)).children(step.label),
          ),
        ),
      ),
    );
}
