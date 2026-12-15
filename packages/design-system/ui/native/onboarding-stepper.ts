import { Animation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as IxOnboardingMotion from '@repo/design-system/ui/ix-onboarding-motion';
import * as IxOnboardingOptions from '@repo/design-system/ui/ix-onboarding-options';
import type {
  OnboardingMotion,
  OnboardingStepperOptions,
} from '@repo/design-system/ui/ix-onboarding-options';
import * as IxOnboardingState from '@repo/design-system/ui/ix-onboarding-state';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { renderOnboardingMarkers } from '@repo/design-system/ui/native/internal/onboarding-markers';
import { button } from '@repo/design-system/ui/native/styles/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type PanelMotion = { readonly motion: OnboardingMotion; readonly reduced: boolean };

/**
 * The step panel's presence, as on the web: the shown panel exits (a 120 ms
 * ease-in fade, sliding `offset` points against the move) and sends
 * `ExitedPanel` when the driver reaches its targets; the next panel enters
 * with the spring from `offset` points along the move. Reduced motion jumps,
 * and `immediate` still fires `animationEnd`, so the swap is instant.
 */
function panelPresence(
  scene: { readonly present: boolean; readonly direction: 1 | -1; readonly enter: boolean },
  { motion, reduced }: PanelMotion,
) {
  if (!scene.present) {
    return {
      style: { opacity: 0, transform: [{ translateX: scene.direction * -motion.offset }] },
      transition: reduced
        ? Animation.immediate
        : Animation.timing({
            duration: motion.exitDuration * 1000,
            easing: IxOnboardingMotion.onboardingEaseIn,
          }),
      from: undefined,
    };
  }
  return {
    style: { opacity: 1, transform: [{ translateX: 0 }] },
    transition: reduced
      ? Animation.immediate
      : Animation.spring({
          stiffness: motion.stiffness,
          damping: motion.damping,
          mass: motion.mass,
        }),
    from:
      scene.enter && !reduced
        ? { opacity: 0, transform: [{ translateX: scene.direction * motion.offset }] }
        : undefined,
  };
}

const Control = Native.component(IxOnboardingState.onboardingSpec).make({
  ...IxOnboardingState.onboardingBehavior,
  parts: (p, model) => ({
    ...IxOnboardingState.onboardingScene(p.props, model),
    panel: p.part('view', (view, motion: PanelMotion) => {
      const scene = IxOnboardingState.onboardingScene(p.props, model);
      const { style, transition, from } = panelPresence(scene, motion);
      const moving = Animation.style(view, style, transition, from);
      return scene.present
        ? moving
        : moving.on('animationEnd', IxOnboardingState.OnboardingFlowMessage.ExitedPanel());
    }),
    previous: p.part('view', (view) =>
      Pressable({ view }, { onPress: IxOnboardingState.OnboardingFlowMessage.Previous() }),
    ),
    next: p.part('view', (view) =>
      Pressable({ view }, { onPress: IxOnboardingState.OnboardingFlowMessage.Next() }),
    ),
    marker: p.part('view', (view, index: number) =>
      Pressable(
        { view },
        {
          onPress: IxOnboardingState.OnboardingFlowMessage.Move({ index, intent: 'list' }),
          props: { disabled: index > IxOnboardingState.onboardingScene(p.props, model).furthest },
        },
      ),
    ),
    navigate: p.part('view', (view) =>
      view.on('accessibilityAction', ({ actionName }) =>
        IxOnboardingState.OnboardingFlowMessage.Move({
          index:
            IxOnboardingState.onboardingScene(p.props, model).index +
            (actionName === 'decrement' ? -1 : 1),
          intent: 'list',
        }),
      ),
    ),
    skip: p.part('view', (view) =>
      Pressable({ view }, { onPress: IxOnboardingState.OnboardingFlowMessage.Skip() }),
    ),
  }),
});
export function onboardingStepper<M, R = never>(
  h: ThemedH<M>,
  options: OnboardingStepperOptions<M, Native.NoTextInput<M, R>>,
) {
  const { steps } = options;
  const motion = { ...IxOnboardingOptions.DEFAULT_ONBOARDING_MOTION, ...options.motionConfig };
  return Control(h, {
    ...IxOnboardingState.onboardingBindings(options),
    view: (parts) => {
      const host = h;
      const { index, furthest, complete, shown } = parts;
      const step = steps[index];
      const shownStep = steps[shown];
      if (!step || !shownStep) {
        return host.view;
      }
      const markerOptions = {
        steps,
        style: options.progressStyle ?? 'segments',
        labelMode: options.labelMode ?? ('all' as const),
        ...(options.progressLabel === undefined ? {} : { progressLabel: options.progressLabel }),
      };
      const { theme } = host.reads;
      const styles = button(theme);
      const buttonContent = (
        label: string,
        variant: 'ghost' | 'outline' | 'primary',
        disabled = false,
      ) =>
        host.view
          .prop('accessibilityRole', 'button')
          .prop('accessible', true)
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { disabled })
          .style({
            ...styles.base.view,
            ...styles.regular.view,
            ...styles[variant].view,
            minHeight: 44,
            ...(variant === 'primary' && ({ marginLeft: 'auto' } as const)),
            ...(disabled && styles.disabled.view),
          })
          .children(
            host.text.style({ ...styles.base.text, ...styles[variant].text }).children(label),
          );
      const nextLabel =
        index === steps.length - 1
          ? (options.finishLabel ?? 'Finish')
          : (options.nextLabel ?? 'Next step');
      return NativeCard.card(host)
        .style({ width: '100%', overflow: 'hidden', borderRadius: 16 })
        .children(
          complete
            ? host.view
                .prop('accessibilityRole', 'summary')
                .prop('accessibilityLabel', 'Onboarding complete')
                .style({ padding: 32, alignItems: 'center', gap: 12 })
                .children(
                  options.completion ?? [
                    host.text
                      .style({ fontSize: 18, fontWeight: '600', color: theme.fg })
                      .children('Onboarding complete'),
                    host.text
                      .style({ fontSize: 14, color: theme.fgMuted })
                      .children('Your choices are ready to use.'),
                  ],
                )
            : host.view.children(
                parts
                  .navigate(
                    NativeCard.cardHeader(host)
                      .prop('accessibilityRole', 'adjustable')
                      .prop('accessible', true)
                      .prop('accessibilityLabel', options.progressLabel ?? 'Onboarding progress')
                      .prop('accessibilityValue', {
                        min: 1,
                        max: steps.length,
                        now: index + 1,
                        text: step.label,
                      })
                      .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
                      .style({ padding: 20, borderBottomWidth: 1, borderBottomColor: theme.line }),
                  )
                  .children(
                    renderOnboardingMarkers(host, { index, furthest }, markerOptions, {
                      decorate: parts.marker,
                    }),
                  ),
                NativeCard.cardContent(host)
                  .style({ padding: 20 })
                  .children(
                    parts
                      .panel(host.view.key(shownStep.id), {
                        motion,
                        reduced: theme.reducedMotion === true,
                      })
                      .prop('accessibilityRole', 'summary')
                      .prop('accessibilityLabel', shownStep.title)
                      .children(
                        host.text
                          .style({ fontSize: 18, fontWeight: '600', color: theme.fg })
                          .children(shownStep.title),
                        Boolean(shownStep.description) &&
                          host.text
                            .style({
                              marginTop: 8,
                              fontSize: 14,
                              lineHeight: 22,
                              color: theme.fgMuted,
                            })
                            .children(shownStep.description),
                        shownStep.content &&
                          host.view.style({ marginTop: 20 }).children(shownStep.content),
                      ),
                  ),
                NativeCard.cardFooter(host)
                  .style({
                    flexDirection: 'row',
                    gap: 12,
                    borderTopWidth: 1,
                    borderTopColor: h.reads.theme.line,
                    padding: 16,
                    justifyContent: 'flex-end',
                  })
                  .children(
                    options.onSkip &&
                      parts.skip(buttonContent(options.skipLabel ?? 'Skip for now', 'ghost')),
                    index > 0 &&
                      parts.previous(
                        buttonContent(options.backLabel ?? 'Previous step', 'outline'),
                      ),
                    step.complete === false
                      ? buttonContent(nextLabel, 'primary', true)
                      : parts.next(buttonContent(nextLabel, 'primary')),
                  ),
              ),
        );
    },
  });
}
