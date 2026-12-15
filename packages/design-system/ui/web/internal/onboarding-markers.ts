import type {
  OnboardingLabelMode,
  OnboardingProgressStyle,
  OnboardingStepperStep,
} from '@repo/design-system/ui/ix-onboarding-options';
import * as IxOnboardingOptions from '@repo/design-system/ui/ix-onboarding-options';
import * as OnboardingShapes from '@repo/design-system/ui/web/internal/onboarding-shapes';
import { onboardingShapes as s } from '@repo/design-system/ui/web/internal/onboarding-shapes.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export type OnboardingMarkerState = {
  readonly index: number;
};
export type OnboardingMarkerOptions = {
  readonly steps: ReadonlyArray<OnboardingStepperStep>;
  readonly style: OnboardingProgressStyle;
  readonly labelMode?: OnboardingLabelMode;
};

const clampIndex = (index: number, count: number) => Math.max(0, Math.min(count - 1, index));

/**
 * One progress shape and its labels, as the stepper draws them inside
 * `renderOnboardingMarkers`. The caller resolves the label mode.
 */
export function renderOnboardingIndicator<M>(
  h: Html.H<M>,
  options: {
    readonly steps: ReadonlyArray<OnboardingStepperStep>;
    readonly index: number;
    readonly style: OnboardingProgressStyle;
    readonly labelMode: OnboardingLabelMode;
  },
) {
  const { style, ...props } = options;
  return OnboardingShapes.renderOnboardingShape(h, style, props);
}

/** The "Step N of M" caption over one progress shape; the shape is hidden from assistive tech. */
export function renderOnboardingMarkers<M>(
  h: Html.H<M>,
  state: OnboardingMarkerState,
  options: OnboardingMarkerOptions,
) {
  const { steps, style } = options;
  if (!steps.length) {
    return null;
  }
  const index = clampIndex(state.index, steps.length);
  const labelMode = IxOnboardingOptions.resolveOnboardingLabelMode(
    style,
    options.labelMode ?? 'current',
  );
  return h.div
    .attrs({ 'data-testid': 'onboarding-progress', 'data-label-mode': labelMode })
    .children(
      h.p.class(stylex.props(s.caption).className).children(`Step ${index + 1} of ${steps.length}`),
      h.div
        .attrs({ 'aria-hidden': 'true' })
        .children(...renderOnboardingIndicator(h, { steps, index, style, labelMode })),
    );
}
