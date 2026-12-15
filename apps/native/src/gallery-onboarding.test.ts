import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryOnboarding } from '@/src/gallery-onboarding';

const Sample = Native.component({
  name: 'OnboardingNativeTest',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryOnboarding(h)['ix-onboarding-stepper-dots'](),
});
const MainSample = Native.component({
  name: 'OnboardingNativeMainTest',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryOnboarding(h)['ix-onboarding-stepper'](),
});
const Root = Native.component({
  name: 'OnboardingNativeRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Sample(h, {}) }),
});
const MainRoot = Native.component({
  name: 'OnboardingNativeMainRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => MainSample(h, {}) }),
});
const routeRoot = (route: keyof ReturnType<typeof galleryOnboarding>) => {
  const Inner = Native.component({
    name: `OnboardingNativeInner-${route}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryOnboarding(h)[route](),
  });
  return Native.component({
    name: `OnboardingNativeOuter-${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};
const accessible = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

/** The shown panel's exit ran to its targets: the driver's `animationEnd`. */
const exited = (play: { fire: Play.Play<null, never, never>['fire'] }, title: string) =>
  play.fire(accessible(title), 'animationEnd', {});

type Layer = { readonly value: unknown; readonly from?: unknown };
const motionOf = (play: Play.Play<null, never, never>, title: string) => {
  const spec = play.root.get(accessible(title)).props?.['animation'] as
    | { readonly opacity: Layer; readonly transform: Layer }
    | undefined;
  return {
    opacity: spec?.opacity.value,
    x: (spec?.transform.value as ReadonlyArray<{ translateX: number }> | undefined)?.[0]
      ?.translateX,
    fromX: (spec?.transform.from as ReadonlyArray<{ translateX: number }> | undefined)?.[0]
      ?.translateX,
  };
};

test('native onboarding panel exits, then the next one enters from the side of the move', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(MainRoot, {});
      yield* TestHost.settle;
      // The first panel is on screen without an enter.
      expect(motionOf(play, 'Welcome aboard')).toEqual({ opacity: 1, x: 0, fromX: undefined });
      yield* play.fire(Locator.text('Next step'), 'press', {});
      yield* TestHost.settle;
      // The old panel stays while it fades and slides against the move.
      expect(play.root.text()).toContain('Step 2 of 4');
      expect(motionOf(play, 'Welcome aboard')).toEqual({ opacity: 0, x: -18, fromX: undefined });
      expect(play.root.all(accessible('Invite your team'))).toHaveLength(0);
      yield* exited(play, 'Welcome aboard');
      yield* TestHost.settle;
      expect(motionOf(play, 'Invite your team')).toEqual({ opacity: 1, x: 0, fromX: 18 });
      // Back: the exit slides the other way, and the next panel enters from the left.
      yield* play.fire(Locator.text('Previous step'), 'press', {});
      yield* TestHost.settle;
      expect(motionOf(play, 'Invite your team')).toEqual({ opacity: 0, x: 18, fromX: undefined });
      yield* exited(play, 'Invite your team');
      yield* TestHost.settle;
      expect(motionOf(play, 'Welcome aboard')).toEqual({ opacity: 1, x: 0, fromX: -18 });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native dots onboarding controls move Back, Next, and Last', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Account');
      // The bare indicator has no "Step N of M" caption.
      expect(play.root.text()).not.toContain('Step 1 of 5');
      yield* play.fire(Locator.text('Next'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Profile');
      yield* play.fire(accessible('Back'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Account');
      yield* play.fire(accessible('Last'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Launch');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native onboarding stepper Next and Back change the active step', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(MainRoot, {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Welcome aboard');
      yield* play.fire(Locator.text('Next step'), 'press', {});
      yield* exited(play, 'Welcome aboard');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Invite your team');
      yield* play.fire(accessible('Onboarding progress'), 'accessibilityAction', {
        actionName: 'decrement',
      });
      yield* exited(play, 'Invite your team');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Welcome aboard');
      yield* play.fire(accessible('Onboarding progress'), 'accessibilityAction', {
        actionName: 'increment',
      });
      yield* exited(play, 'Welcome aboard');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Invite your team');
      yield* play.fire(Locator.text('Previous step'), 'press', {});
      yield* exited(play, 'Invite your team');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Welcome aboard');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native labels route starts on step 2 and shows every label mode', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(routeRoot('ix-onboarding-stepper-labels'), {});
      yield* TestHost.settle;
      // "Profile" is in the current line and in the full list.
      expect(play.root.text().match(/Profile/gu)).toHaveLength(2);
      expect(play.root.text()).not.toContain('Step 2 of 5');
      yield* play.fire(accessible('Last'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text().match(/Launch/gu)).toHaveLength(2);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native navigation route jumps only to reached steps', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(routeRoot('ix-onboarding-stepper-navigation'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Current: Account');
      yield* play.fire(accessible('Step 3 of 5: Team'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Current: Team');
      // Billing and Launch are plain text until reached.
      expect(
        Locator.elements(play.root.container).filter(
          (node) => node.props?.['accessibilityLabel'] === 'Step 4 of 5: Billing',
        ),
      ).toHaveLength(0);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native onboarding stepper shows Skip for now and fires nothing else', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(MainRoot, {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Skip for now');
      yield* play.fire(Locator.text('Skip for now'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Welcome aboard');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
