import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { nativeMannequinStage } from '@features/workout/native/mannequin-stage';
import { AppRoute } from '@repo/application/ui/routes';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { PlaybackStep } from '@repo/workout/types/workout';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Layer, Schema } from 'effect';
import { Router, UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const ride: PlaybackStep = {
  index: 0,
  id: 'ride-flat',
  blockId: 'ride',
  blockKind: 'ride',
  blockTitle: 'Ride',
  stepKind: 'ride_segment',
  pacing: 'timed',
  title: 'Flat road',
  exerciseId: null,
  motionId: null,
  animationStatus: null,
  side: null,
  plannedSeconds: 45,
  cues: [],
  audio: { introCue: 'Flat road' },
  rideTarget: {
    type: 'flat',
    position: 'seated',
    seconds: 45,
    cadenceRpm: [80, 90],
    resistance: [25, 35],
    effort: 'moderate',
  },
};

const Message = UiSchema.TaggedEnum({ Toggled: {} });

const Subject = Native.component({
  name: 'NativeMannequinStageTest',
  props: Schema.Struct({}),
  model: Schema.Boolean,
  message: Message,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => false,
  update: { Toggled: ($) => !$.model },
  view: (h, slowMo) =>
    nativeMannequinStage(h, {
      step: ride,
      size: 'fullscreen',
      paused: true,
      slowMo,
      onToggleSlowMo: Message.Toggled(),
    }),
});

const Root = Native.component({
  name: 'NativeMannequinStageRoot',
  props: Schema.Struct({}),
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Subject(h, { props: {} }) }),
});

test('a paused offline ride shows its cue and allows changing form speed', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        const play = yield* Play.make(Root, {});
        yield* play.expect(Locator.text('Feel: Quads & glutes')).toExist();
        yield* play.expect(Locator.text('Paused')).toExist();
        const studio = Locator.make('Workout stage', (root) =>
          Locator.elements(root).filter((node) => node.props?.['testID'] === 'workout-stage'),
        );
        const sculpture = Locator.make('Full-width studio artwork', (root) =>
          Locator.elements(root).filter((node) => node.props?.['testID'] === 'workout-stage-art'),
        );
        yield* play.fire(studio, 'layout', { layout: { x: 0, y: 0, width: 370, height: 260 } });
        expect(play.root.get(sculpture).props).toMatchObject({ vbWidth: 368, bbWidth: 368 });
        const artwork = Locator.make('Movement demonstration', (root) =>
          Locator.elements(root).filter((node) =>
            String(node.props?.['accessibilityLabel']).includes('3D movement demonstration'),
          ),
        );
        yield* play.fire(artwork, 'layout', { layout: { x: 0, y: 0, width: 368, height: 182 } });
        expect(play.root.get(sculpture).props).toMatchObject({ vbHeight: 182, bbHeight: 182 });
        const halfSpeed = Locator.make('Show form at half speed', (root) =>
          Locator.elements(root).filter(
            (node) => node.props?.['accessibilityLabel'] === 'Show form at half speed',
          ),
        );
        yield* play.fire(halfSpeed, 'press', {});
        yield* play.expect(Locator.text('1× form')).toExist();
        device.setAccessibility('reduceMotion', true);
        yield* play.expect(Locator.text('1× form')).toBeAbsent();
        yield* play.expect(Locator.text('Feel: Quads & glutes')).toExist();
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          Router.memory({ routes: AppRoute, url: AppRoute.Home.href() }),
          WorkoutApi.WorkoutApiNoop,
        ),
      ),
    ),
  );
});
