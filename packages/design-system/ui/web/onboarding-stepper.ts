import * as IxOnboardingNavigation from '@repo/design-system/ui/ix-onboarding-navigation';
import * as IxOnboardingOptions from '@repo/design-system/ui/ix-onboarding-options';
import type {
  OnboardingMotion,
  OnboardingStepperOptions,
} from '@repo/design-system/ui/ix-onboarding-options';
import * as IxOnboardingState from '@repo/design-system/ui/ix-onboarding-state';
import { onboardingButton } from '@repo/design-system/ui/web/internal/onboarding-actions';
import * as OnboardingMarkers from '@repo/design-system/ui/web/internal/onboarding-markers';
import { renderOnboardingNavigation } from '@repo/design-system/ui/web/internal/onboarding-navigation';
import { onboardingPanel as s } from '@repo/design-system/ui/web/internal/onboarding-panel.stylex';
import { onboardingPresence } from '@repo/design-system/ui/web/internal/onboarding-presence';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

type PanelStyle = (typeof s)[keyof typeof s];
const cx = (...styles: (PanelStyle | null | undefined)[]) => stylex.props(...styles).className;

const navigationKeys = Mount.make('OnboardingNavigationKeys', {}, (node: unknown) =>
  Effect.gen(function* () {
    if (!(node instanceof HTMLElement)) {
      return Component.noop;
    }
    const keydown = (event: KeyboardEvent) => {
      const buttons = [...node.querySelectorAll<HTMLButtonElement>('button')];
      const index = event.target instanceof HTMLButtonElement ? buttons.indexOf(event.target) : -1;
      if (index === -1) {
        return;
      }
      const { change } = IxOnboardingNavigation.navigateOnboardingKey(
        { index, furthest: buttons.length - 1, listSeq: 0, focusPending: false },
        event.key,
        buttons.length,
      );
      if (change) {
        event.preventDefault();
        const button = buttons[change.index];
        button?.focus();
        button?.click();
      }
    };
    node.addEventListener('keydown', keydown);
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => node.removeEventListener('keydown', keydown)),
    );
    return yield* Effect.never;
  }).pipe(Effect.scoped),
);

const focusCompletion = Mount.make(
  'OnboardingCompletionFocus',
  { args: { focus: Schema.Boolean } },
  (node: unknown, args) =>
    Effect.sync(() => {
      if (node instanceof HTMLElement && args.focus) {
        node.focus({ preventScroll: true });
      }
      return Component.noop;
    }),
);

const Control = Html.component(IxOnboardingState.onboardingSpec).make({
  ...IxOnboardingState.onboardingBehavior,
  parts: (p, model) => ({
    ...IxOnboardingState.onboardingScene(p.props, model),
    previous: p.part('button', (button) =>
      button.on('click', IxOnboardingState.OnboardingFlowMessage.Previous()),
    ),
    next: p.part('button', (button) =>
      button.on('click', IxOnboardingState.OnboardingFlowMessage.Next()),
    ),
    skip: p.part('button', (button) =>
      button.on('click', IxOnboardingState.OnboardingFlowMessage.Skip()),
    ),
    /** The shown step's panel: exits, enters, and takes focus after Back or Next. */
    panel: p.part('div', (div, motion: OnboardingMotion) => {
      const scene = IxOnboardingState.onboardingScene(p.props, model);
      return div.onMount(
        onboardingPresence({
          present: scene.present,
          direction: scene.direction,
          enter: scene.enter,
          focus: scene.focusPanel,
          ...motion,
        }),
      );
    }),
    reachedStep: p.part('button', (button, index: number) =>
      button.on('click', IxOnboardingState.OnboardingFlowMessage.Move({ index, intent: 'list' })),
    ),
  }),
});

export function onboardingStepper<M, R = never>(
  h: Html.H<M>,
  options: OnboardingStepperOptions<M, View.Input<M, R>>,
) {
  const { steps } = options;
  const motion = { ...IxOnboardingOptions.DEFAULT_ONBOARDING_MOTION, ...options.motionConfig };
  return Control(h, {
    ...IxOnboardingState.onboardingBindings(options),
    view: (parts) => {
      const host = h;
      const { index, furthest, complete, completionRequested, shown } = parts;
      const step = steps[index];
      const shownStep = steps[shown];
      if (!step || !shownStep) {
        return host.div;
      }
      const markerOptions = {
        steps,
        style: options.progressStyle ?? 'segments',
        labelMode: options.labelMode ?? ('all' as const),
      };
      return host.section
        .class(cx(s.root), options.className)
        .attr('data-testid', 'onboarding-stepper')
        .children(
          host.p
            .class(cx(s.live))
            .attrs({ 'aria-live': 'polite', 'aria-atomic': 'true' })
            .children(
              complete
                ? 'Onboarding complete'
                : `Step ${index + 1} of ${steps.length}: ${step.title}`,
            ),
          complete
            ? host.div
                .attr('role', 'group')
                .attr('aria-label', 'Onboarding complete')
                .attr('tabindex', '-1')
                .class(cx(s.completion))
                .onMount(focusCompletion({ focus: completionRequested }))
                .children(
                  options.completion ?? [
                    host.h2.class(cx(s.completionTitle)).children('Onboarding complete'),
                    host.p
                      .class(cx(s.completionDescription))
                      .children('Your choices are ready to use.'),
                  ],
                )
            : host.div.children(
                host.div.class(cx(s.header)).children(
                  renderOnboardingNavigation(host, {
                    steps,
                    index,
                    furthest,
                    label: options.progressLabel ?? 'Onboarding progress',
                    decorate: (button, stepIndex) => parts.reachedStep(button, stepIndex),
                  }).onMount(navigationKeys({})),
                  OnboardingMarkers.renderOnboardingMarkers(host, { index }, markerOptions),
                ),
                host.div.class(cx(s.content)).children(
                  parts
                    .panel(host.div.key(shownStep.id), motion)
                    .attr('data-step', shownStep.id)
                    .attr('role', 'group')
                    .attr('aria-label', shownStep.title)
                    .attr('tabindex', '-1')
                    .class(cx(s.panel))
                    .children(
                      host.h2.class(cx(s.title)).children(shownStep.title),
                      shownStep.description &&
                        host.p.class(cx(s.description)).children(shownStep.description),
                      shownStep.content &&
                        host.div.class(cx(s.stepContent)).children(shownStep.content),
                    ),
                ),
                host.div
                  .class(cx(s.footer))
                  .children(
                    options.onSkip &&
                      parts
                        .skip(onboardingButton(host, 'skip'))
                        .children(options.skipLabel ?? 'Skip for now'),
                    index > 0 &&
                      parts
                        .previous(onboardingButton(host, 'back'))
                        .children(options.backLabel ?? 'Previous step'),
                    parts
                      .next(onboardingButton(host, 'next', { disabled: step.complete === false }))
                      .children(
                        index === steps.length - 1
                          ? (options.finishLabel ?? 'Finish')
                          : (options.nextLabel ?? 'Next step'),
                      ),
                  ),
              ),
        );
    },
  });
}
