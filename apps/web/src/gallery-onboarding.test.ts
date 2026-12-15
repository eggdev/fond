import { expect, test } from 'bun:test';

import * as IxOnboardingState from '@repo/design-system/ui/ix-onboarding-state';
import { onboardingPresence } from '@repo/design-system/ui/web/internal/onboarding-presence';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryOnboarding } from '@/src/gallery-onboarding';

type Route = keyof ReturnType<typeof galleryOnboarding>;
const routeOf = (route: Route) =>
  Html.component({
    name: `OnboardingTest-${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryOnboarding(h)[route](),
  });

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(body.pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web dots onboarding controls move Back, Next, and Last, and draw no caption', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('ix-onboarding-stepper-dots'), {});
      // The bare indicator has no "Step N of M" caption; it names the current step.
      expect(play.root.text()).not.toContain('Step 1 of 5');
      expect(play.root.text()).toContain('Account');
      yield* play.click(button('Next'));
      expect(play.root.text()).toContain('Profile');
      yield* play.click(button('Back'));
      expect(play.root.text()).toContain('Account');
      yield* play.click(button('Last'));
      expect(play.root.text()).toContain('Launch');
    }),
  );
});

test('web labels route starts on step 2 and draws none, current, and all labels', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('ix-onboarding-stepper-labels'), {});
      // "Profile" shows in the current line and in the full list; no label mode adds a caption.
      expect(play.root.text().match(/Profile/gu)).toHaveLength(2);
      expect(play.root.text()).toContain('AccountProfileTeamBillingLaunch');
      expect(play.root.text()).not.toContain('Step 2 of 5');
      yield* play.click(button('Last'));
      expect(play.root.text().match(/Launch/gu)).toHaveLength(2);
    }),
  );
});

test('web progress route captions the step and swaps the progress shape', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('ix-onboarding-stepper-progress'), {});
      expect(play.root.text()).toContain('Step 1 of 5');
      yield* play.click(button('Next'));
      expect(play.root.text()).toContain('Step 2 of 5');
      yield* play.click(button('circle'));
      // A circle shows the count and the current label, not every label.
      expect(play.root.text()).toContain('2/5');
      yield* play.click(button('underline'));
      expect(play.root.text()).toContain('AccountProfileTeamBillingLaunch');
    }),
  );
});

test('web navigation route moves by arrow keys within the reached steps', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('ix-onboarding-stepper-navigation'), {});
      expect(play.root.text()).toContain('Current: Account');
      // Steps 4 and 5 are not reached yet: plain text, not buttons.
      expect(play.root.all(HtmlLocator.role('button'))).toHaveLength(3);
      yield* play.keydown(button('Step 1 of 5: Account'), 'ArrowRight');
      expect(play.root.text()).toContain('Current: Profile');
      yield* play.keydown(button('Step 2 of 5: Profile'), 'ArrowRight');
      yield* play.keydown(button('Step 3 of 5: Team'), 'ArrowRight');
      expect(play.root.text()).toContain('Current: Team');
      yield* play.click(button('Step 2 of 5: Profile'));
      expect(play.root.text()).toContain('Current: Profile');
      yield* play.keydown(button('Step 2 of 5: Profile'), 'ArrowLeft');
      expect(play.root.text()).toContain('Current: Account');
    }),
  );
});

test('web onboarding stepper Next and Back change the active step', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('ix-onboarding-stepper'), {});
      expect(play.root.text()).toContain('Welcome aboard');
      // The demo passes onSkip, so the skip button shows.
      expect(play.root.text()).toContain('Skip for now');
      yield* play.click(button('Next step'));
      expect(play.root.text()).toContain('Invite your team');
      yield* play.click(button('Previous step'));
      expect(play.root.text()).toContain('Welcome aboard');
    }),
  );
});

test('web onboarding stepper Finish replaces the flow with the completion group', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('ix-onboarding-stepper'), {});
      yield* play.click(button('Next step'));
      yield* play.click(button('Next step'));
      yield* play.click(button('Next step'));
      yield* play.click(button('Finish'));
      expect(play.root.text()).toContain('Your choices are ready to use.');
      expect(play.root.all(HtmlLocator.role('button'))).toHaveLength(0);
    }),
  );
});

const panelStep = (play: HtmlPlay.HtmlPlay<null, never, never>) =>
  Locator.all(play.root.container, Locator.attr('data-step')).map(
    (node) => node.attrs?.['data-step'],
  );
const motion = { offset: 18, stiffness: 280, damping: 30, mass: 0.8, exitDuration: 0.12 };

test('web onboarding panel exits before the next one enters and takes focus', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('ix-onboarding-stepper'), {});
      // The first panel shows without an enter and does not take focus.
      yield* play.expectMount(
        onboardingPresence({ present: true, direction: 1, enter: false, focus: false, ...motion }),
      );
      yield* play.click(button('Next step'));
      // The old panel stays and exits, sliding against the move.
      expect(play.root.text()).toContain('Step 2 of 4');
      expect(panelStep(play)).toEqual(['welcome']);
      yield* play.expectMount(
        onboardingPresence({ present: false, direction: 1, enter: false, focus: false, ...motion }),
      );
      yield* play.mounted(
        onboardingPresence,
        IxOnboardingState.OnboardingFlowMessage.ExitedPanel(),
      );
      // The next panel enters along the move and takes focus (Next asked for it).
      expect(panelStep(play)).toEqual(['team']);
      yield* play.expectMount(
        onboardingPresence({ present: true, direction: 1, enter: true, focus: true, ...motion }),
      );
      yield* play.click(button('Previous step'));
      yield* play.expectMount(
        onboardingPresence({ present: false, direction: -1, enter: true, focus: true, ...motion }),
      );
      yield* play.mounted(
        onboardingPresence,
        IxOnboardingState.OnboardingFlowMessage.ExitedPanel(),
      );
      expect(panelStep(play)).toEqual(['welcome']);
      yield* play.expectMount(
        onboardingPresence({ present: true, direction: -1, enter: true, focus: true, ...motion }),
      );
      // A move from the reached-step list swaps the panel but leaves focus in the list.
      yield* play.click(button('Step 2 of 4: Team'));
      yield* play.mounted(
        onboardingPresence,
        IxOnboardingState.OnboardingFlowMessage.ExitedPanel(),
      );
      expect(panelStep(play)).toEqual(['team']);
      yield* play.expectMount(
        onboardingPresence({ present: true, direction: 1, enter: true, focus: false, ...motion }),
      );
    }),
  );
});
