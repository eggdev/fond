import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Helpers from '@features/workout/model/workout-helpers';
import { WorkoutScreen } from '@features/workout/native/workout-screen';
import { accessClient } from '@repo/access/runtime/client';
import { AppRoute } from '@repo/application/ui/routes';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import { workoutClient } from '@repo/workout/runtime/client';
import type { PlaybackStep, SessionPlan } from '@repo/workout/types/workout';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Layer, Schema } from 'effect';
import { Router } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const ridePlan: SessionPlan = {
  id: 'plan-peloton-live',
  title: 'Peloton Intervals Ride',
  archetype: 'peloton_ride',
  targetMinutes: 20,
  estimatedSeconds: 1200,
  focusAreas: ['cardio', 'legs'],
  blocks: [
    {
      id: 'ride-1',
      kind: 'ride',
      title: 'Peloton Intervals Ride',
      exerciseId: 'bike-erg',
      rideStyle: 'intervals',
      segments: [
        {
          type: 'flat',
          position: 'seated',
          seconds: 60,
          cadenceRpm: [85, 95],
          resistance: [35, 45],
          effort: 'moderate',
          note: 'Settle into a brisk cadence.',
        },
      ],
    },
  ],
};

const rideSteps: ReadonlyArray<PlaybackStep> = [
  {
    index: 0,
    id: 'step-ride-1',
    blockId: 'ride-1',
    blockKind: 'ride',
    blockTitle: 'Peloton Intervals Ride',
    stepKind: 'ride_segment',
    pacing: 'timed',
    title: 'Flat Road Push',
    exerciseId: 'bike-erg',
    motionId: null,
    animationStatus: 'done',
    side: 'both',
    plannedSeconds: 60,
    cues: ['Drive smoothly through the bottom of the stroke.'],
    rideTarget: {
      type: 'flat',
      position: 'seated',
      seconds: 60,
      cadenceRpm: [85, 95],
      resistance: [35, 45],
      effort: 'moderate',
    },
    audio: { introCue: 'Flat road push for 60 seconds.' },
  },
  {
    index: 1,
    id: 'step-ride-2',
    blockId: 'ride-1',
    blockKind: 'ride',
    blockTitle: 'Peloton Intervals Ride',
    stepKind: 'ride_segment',
    pacing: 'timed',
    title: 'Climb (standing)',
    exerciseId: 'bike-erg',
    motionId: null,
    animationStatus: 'done',
    side: 'both',
    plannedSeconds: 45,
    cues: ['Out of the saddle.'],
    rideTarget: {
      type: 'climb',
      position: 'standing',
      seconds: 45,
      cadenceRpm: [66, 74],
      resistance: [42, 48],
      effort: 'hard',
    },
    audio: { introCue: 'Standing climb.' },
  },
];

function makeRidePool() {
  const client = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({ lastSyncId: 1, tables: {}, groups: [], meta: {}, pending: [] });
  pool.run(Contract.saveQueuedWorkout, {
    id: 'queued-ride-2026-04-15',
    userId: 'local-athlete',
    date: '2026-04-15',
    archetype: 'peloton_ride',
    title: 'Peloton Intervals Ride',
    durationMinutes: 20,
    status: 'queued',
    shortened: false,
    planJson: Helpers.encodePlanEnvelope(ridePlan, rideSteps),
    constraintsJson: '[]',
  });
  return pool;
}

const Root = Native.component({
  name: 'PelotonStatsTestRoot',
  props: Schema.Struct({ initialDate: Schema.String }),
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Theme.NativeThemeProvider(h, {
      view: () => WorkoutScreen(h, { props: { initialDate: h.props.initialDate } }),
    }),
});

const control = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('Peloton bike workout prompts USB permission, renders live output/cadence/resistance, and summarizes on completion', async () => {
  const prevExpo: unknown = Reflect.get(globalThis, 'expo');
  let started = 0;
  let stopped = 0;
  let usbRequested = 0;
  let currentReading = {
    available: true,
    status: 'needs_permission',
    source: null as string | null,
    cadenceRpm: 0,
    resistance: 0,
    outputWatts: 0,
    speedMph: 0,
    updatedAtMs: 0,
    framesReceived: 0,
    permissionNeeded: true,
    error: null as string | null,
  };

  try {
    Reflect.set(globalThis, 'expo', {
      modules: {
        FondNative: {
          pelotonSensorStatus: () => currentReading,
          startPelotonSensors: () => {
            started += 1;
            return currentReading;
          },
          requestPelotonUsbPermission: () => {
            usbRequested += 1;
            currentReading = {
              available: true,
              status: 'connected',
              source: 'bike_plus_usb',
              cadenceRpm: 90,
              resistance: 40,
              outputWatts: 185,
              speedMph: 19.2,
              updatedAtMs: 1000,
              framesReceived: 5,
              permissionNeeded: false,
              error: null,
            };
            return currentReading;
          },
          readPelotonMetrics: () => currentReading,
          stopPelotonSensors: () => {
            stopped += 1;
            return true;
          },
        },
      },
    });

    const layers = Layer.mergeAll(
      TestHost.layer(),
      TestDevice.layer('android'),
      Router.memory({ routes: AppRoute, url: AppRoute.Home.href() }),
      Client.ClientSync.layer(makeRidePool()),
      WorkoutApi.WorkoutApiNoop,
    );

    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const device = yield* TestDevice.TestDevice;
          device.resize({ width: 1920, height: 1080 });
          const play = yield* Play.make(Root, { initialDate: '2026-04-15' });

          yield* play.fire(control('Start workout'), 'press', {});
          expect(started).toBe(1);
          yield* play.expect(Locator.text('Allow bike USB')).toExist();
          yield* play.expect(control('Connect bike')).toExist();

          yield* play.fire(control('Connect bike'), 'press', {});
          expect(usbRequested).toBe(1);
          yield* play.expect(Locator.text('Live bike stats')).toExist();
          yield* play.expect(Locator.text('90')).toExist();
          yield* play.expect(Locator.text('185')).toExist();
          yield* play.expect(Locator.text('40')).toExist();
          yield* play.expect(Locator.text('85–95 · In range')).toExist();
          yield* play.expect(Locator.text('35–45 · In range')).toExist();
          yield* play.expect(Locator.text('19.2 mph')).toExist();
          yield* play.expect(Locator.text('Interval 1 of 2')).toExist();
          yield* play
            .expect(Locator.text('Next: Standing climb · 66–74 rpm · Res 42–48'))
            .toExist();

          // Allow two telemetry poll ticks (500 ms each) to integrate output and distance.
          yield* Effect.sleep('1200 millis');
          yield* TestHost.settle;
          yield* play.expect(Locator.text('Avg 185 W · Peak 185 W')).toExist();

          // Skip through segment 2 to completion and verify the Ride stats summary renders and sensors stop.
          yield* play.fire(control('Skip step'), 'press', {});
          yield* play.expect(Locator.text('Interval 2 of 2')).toExist();
          yield* play.fire(control('Skip step'), 'press', {});
          yield* play.expect(Locator.text('Workout complete')).toExist();
          yield* play.expect(Locator.text('Ride stats')).toExist();
          yield* play.expect(Locator.text('185 W')).toExist();
          expect(stopped).toBeGreaterThanOrEqual(1);
        }),
      ).pipe(Effect.provide(layers)),
    );
  } finally {
    if (prevExpo === undefined) {
      Reflect.deleteProperty(globalThis, 'expo');
    } else {
      Reflect.set(globalThis, 'expo', prevExpo);
    }
  }
});
