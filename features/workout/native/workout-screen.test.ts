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

const samplePlan: SessionPlan = {
  id: 'plan-native',
  title: 'Lower Body Strength',
  archetype: 'lower_strength',
  targetMinutes: 28,
  estimatedSeconds: 1680,
  focusAreas: ['quads', 'glutes'],
  blocks: [
    {
      id: 'warm-1',
      kind: 'warm_up',
      title: 'Stretching Warmup',
      items: [{ exerciseId: '90-90-get-ups', mode: 'work_time', workS: 45, sides: 'alternating' }],
    },
    {
      id: 'str-1',
      kind: 'strength_sets',
      title: 'Main Strength',
      sets: 1,
      restS: 30,
      items: [{ exerciseId: 'goblet-squat', mode: 'reps', reps: 10, sides: 'both' }],
    },
  ],
};

const sampleSteps: ReadonlyArray<PlaybackStep> = [
  {
    index: 0,
    id: 'step-squat',
    blockId: 'str-1',
    blockKind: 'strength_sets',
    blockTitle: 'Main Strength',
    stepKind: 'exercise',
    pacing: 'self_paced',
    title: 'Goblet Squat',
    exerciseId: 'goblet-squat',
    motionId: 'goblet-squat',
    animationStatus: 'done',
    side: 'both',
    set: 1,
    totalSets: 1,
    targetReps: 10,
    plannedSeconds: 35,
    cues: ['Drive knees out and keep chest tall'],
    audio: { introCue: 'Goblet squat for 10 reps.' },
  },
  {
    index: 1,
    id: 'step-warmup',
    blockId: 'warm-1',
    blockKind: 'warm_up',
    blockTitle: 'Stretching Warmup',
    stepKind: 'exercise',
    pacing: 'timed',
    title: '90/90 Get Ups',
    exerciseId: '90-90-get-ups',
    motionId: '90-90-get-ups',
    animationStatus: 'done',
    side: 'alternating',
    plannedSeconds: 45,
    cues: ['Rotate smoothly through both hips'],
    audio: { introCue: '90/90 get ups for 45 seconds.' },
  },
];

function makePool(populated: boolean) {
  const client = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({ lastSyncId: 1, tables: {}, groups: [], meta: {}, pending: [] });
  if (populated) {
    pool.run(Contract.saveQueuedWorkout, {
      id: 'queued-2026-04-15',
      userId: 'local-athlete',
      date: '2026-04-15',
      archetype: 'lower_strength',
      title: 'Lower Body Strength',
      durationMinutes: 28,
      status: 'queued',
      shortened: false,
      planJson: Helpers.encodePlanEnvelope(samplePlan, sampleSteps),
      constraintsJson: '[]',
    });
  }
  return pool;
}

const Root = Native.component({
  name: 'WorkoutNativeTestRoot',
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

test('native Today screen renders empty state, filters exercises, opens detail, and runs guided player', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const empty = yield* Play.make(Root, { initialDate: '2026-04-15' });
        yield* empty.expect(Locator.text('Today', { exact: true })).toExist();
        yield* empty.expect(Locator.text('No workout queued for today')).toExist();
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          Router.memory({ routes: AppRoute, url: AppRoute.Home.href() }),
          Client.ClientSync.layer(makePool(false)),
          WorkoutApi.WorkoutApiNoop,
        ),
      ),
    ),
  );

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Root, { initialDate: '2026-04-15' });
        yield* play.expect(Locator.text('Lower Body Strength')).toExist();

        // Live preview animation cycles cleanly across today's movements.
        yield* play.expect(Locator.text('Preview 1/2')).toExist();
        yield* play.fire(control('Next preview'), 'press', {});
        yield* play.expect(Locator.text('Preview 2/2')).toExist();
        yield* play.fire(control('Previous preview'), 'press', {});
        yield* play.expect(Locator.text('Preview 1/2')).toExist();

        // Adjust controls (and regenerate) stay tucked inside the native sheet until requested.
        expect(play.root.all(control('Sore calf'))).toHaveLength(0);
        yield* play.fire(control('Adjust workout'), 'press', {});
        yield* play.expect(Locator.text('Quick swaps')).toExist();
        yield* play.expect(Locator.text('New plan')).toExist();
        expect(play.root.all(control('Sore calf'))).toHaveLength(1);
        yield* play.fire(control('Close'), 'press', {});

        // Quick actions orb replaces search consistently across all tabs.
        expect(play.root.all(control('Filter exercises'))).toHaveLength(0);
        expect(play.root.all(control('Quick actions'))).toHaveLength(1);
        yield* play.fire(control('Quick actions'), 'press', {});
        yield* play.expect(Locator.text('Fond Agent')).toExist();
        yield* play.expect(Locator.text('Track meal')).toExist();
        yield* play.expect(Locator.text('Add grocery purchase')).toExist();
        yield* play.expect(Locator.text('Add recipe')).toExist();
        yield* play.fire(control('Track lunch'), 'press', {});
        yield* play.expect(Locator.text('Meal logged')).toExist();
        yield* play.fire(control('Close'), 'press', {});

        // Exercise rows open step detail directly from Today.
        yield* play.fire(control('Goblet Squat'), 'press', {});
        yield* play.expect(Locator.text('Drive knees out and keep chest tall')).toExist();
        yield* play.fire(control('Close'), 'press', {});

        yield* play.fire(control('Start workout'), 'press', {});
        yield* play.expect(Locator.text('10 reps')).toExist();
        yield* play.fire(control('Done · Next'), 'press', {});
        yield* play.expect(Locator.text('90/90 Get Ups')).toExist();
        yield* play.fire(control('Finish early'), 'press', {});
        yield* play.expect(Locator.text('Workout logged. Streak updated.')).toExist();

        yield* play.fire(control('Streak'), 'press', {});
        yield* play.expect(Locator.text('Weekly rhythm')).toExist();
        yield* play.expect(Locator.text('Milestones')).toExist();
        yield* play.expect(Locator.text('First Rep')).toExist();
        expect(play.root.all(control('Quick actions'))).toHaveLength(1);

        yield* play.fire(control('Gear'), 'press', {});
        yield* play.expect(Locator.text('Tap silhouettes to rack')).toExist();
        yield* play.expect(Locator.text('Machines & accessories')).toExist();
        expect(play.root.all(control('Quick actions'))).toHaveLength(1);
        expect(play.root.all(control('Filter catalog by Weights'))).toHaveLength(0);
        yield* play.fire(control('Dumbbells 5 lb not racked'), 'press', {});
        expect(play.root.all(control('Dumbbells 5 lb racked'))).toHaveLength(1);
        yield* play.fire(control('Edit Dumbbells'), 'press', {});
        expect(play.root.all(control('Add exact weight (lb)'))).toHaveLength(1);
        yield* play.fire(control('Close'), 'press', {});
        yield* play.fire(control('Add gear'), 'press', {});
        yield* play.expect(Locator.text('Something else?')).toExist();
        yield* play.fire(control('Filter catalog by Weights'), 'press', {});
        yield* play.fire(control('Add Barbell & plates to gym'), 'press', {});
        expect(play.root.all(control('Remove Barbell & plates from gym'))).toHaveLength(1);
        yield* play.fire(control('Close'), 'press', {});
        expect(play.root.all(control('Barbell & plates 45 lb racked'))).toHaveLength(1);
        expect(play.root.all(control('Dumbbells 5 lb racked'))).toHaveLength(1);
        expect(play.root.all(control('Resistance bands Light racked'))).toHaveLength(1);

        yield* play.fire(control('Settings'), 'press', {});
        expect(play.root.all(control('Quick actions'))).toHaveLength(1);
        yield* play.expect(Locator.text('Apple Health')).toExist();
        yield* play.expect(Locator.text('Personal metrics')).toExist();
        yield* play.expect(Locator.text('Goals & preferences')).toExist();
        yield* play.fire(control('40 minute session target'), 'press', {});
        yield* play.expect(Locator.text('Target workout duration set to 40 min.')).toExist();
        yield* play.fire(control('Log Apple Health active day'), 'press', {});
        yield* play
          .expect(Locator.text('Apple Health active day logged to your streak.'))
          .toExist();
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          Router.memory({ routes: AppRoute, url: AppRoute.Home.href() }),
          Client.ClientSync.layer(makePool(true)),
          WorkoutApi.WorkoutApiNoop,
        ),
      ),
    ),
  );
});

test('native Apple Health handles read-only metrics, declined settings recovery, and workout export', async () => {
  const prevExpo: unknown = Reflect.get(globalThis, 'expo');
  const exportedWorkouts: unknown[] = [];
  let openedSettings = 0;

  try {
    // 1) Read-only user (write toggles off, read metrics returned) still connects and renders vitals.
    Reflect.set(globalThis, 'expo', {
      modules: {
        FondNative: {
          healthStatus: () => ({
            available: true,
            authorized: false,
            status: 'sharingDenied',
            requested: true,
            canWriteWorkouts: false,
            canWriteWeight: false,
          }),
          healthStatusAsync: () =>
            Promise.resolve({
              available: true,
              authorized: false,
              status: 'sharingDenied',
              requested: true,
              canWriteWorkouts: false,
              canWriteWeight: false,
            }),
          readHealthWindow: () =>
            Promise.resolve([
              {
                date: '2026-04-15',
                steps: 9250,
                activeKcal: 480,
                weightLb: 176.2,
                sleepHours: 7.5,
                restingHrBpm: 54,
                hrvMs: 68,
                workoutMinutes: 35,
              },
            ]),
        },
      },
    });

    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* Play.make(Root, { initialDate: '2026-04-15' });
          yield* play.expect(Locator.text('HRV 68 ms · RHR 54 bpm · Sleep 7.5h')).toExist();
          yield* play.fire(control('Settings'), 'press', {});
          yield* play.expect(Locator.text('Read-only')).toExist();
          yield* play.expect(Locator.text('35m Health workout')).toExist();
          yield* play.expect(Locator.text('176.2 lb')).toExist();
        }),
      ).pipe(
        Effect.provide(
          Layer.mergeAll(
            TestHost.layer(),
            TestDevice.layer('ios'),
            Router.memory({ routes: AppRoute, url: AppRoute.Home.href() }),
            Client.ClientSync.layer(makePool(true)),
            WorkoutApi.WorkoutApiNoop,
          ),
        ),
      ),
    );

    // 2) Denied with zero data surfaces Open Health Settings + Refresh actions.
    Reflect.set(globalThis, 'expo', {
      modules: {
        FondNative: {
          healthStatus: () => ({
            available: true,
            authorized: false,
            status: 'sharingDenied',
            requested: true,
            canWriteWorkouts: false,
            canWriteWeight: false,
          }),
          healthStatusAsync: () =>
            Promise.resolve({
              available: true,
              authorized: false,
              status: 'sharingDenied',
              requested: true,
              canWriteWorkouts: false,
              canWriteWeight: false,
            }),
          readHealthWindow: () => Promise.resolve([{ date: '2026-04-15' }]),
          openHealthSettings: () => {
            openedSettings += 1;
            return Promise.resolve(true);
          },
        },
      },
    });

    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* Play.make(Root, { initialDate: '2026-04-15' });
          yield* play.fire(control('Settings'), 'press', {});
          yield* play.expect(Locator.text('Declined')).toExist();
          yield* play.fire(control('Open Health Settings'), 'press', {});
          expect(openedSettings).toBe(1);
          yield* play
            .expect(
              Locator.text(
                'Opened iOS Settings. Enable Health access for Fond, then return here and tap Refresh.',
              ),
            )
            .toExist();
        }),
      ).pipe(
        Effect.provide(
          Layer.mergeAll(
            TestHost.layer(),
            TestDevice.layer('ios'),
            Router.memory({ routes: AppRoute, url: AppRoute.Home.href() }),
            Client.ClientSync.layer(makePool(true)),
            WorkoutApi.WorkoutApiNoop,
          ),
        ),
      ),
    );

    // 3) Full authorized bridge exports completed workout with archetype and estimated active kcal.
    Reflect.set(globalThis, 'expo', {
      modules: {
        FondNative: {
          healthStatus: () => ({
            available: true,
            authorized: true,
            status: 'sharingAuthorized',
            requested: true,
            canWriteWorkouts: true,
            canWriteWeight: true,
          }),
          healthStatusAsync: () =>
            Promise.resolve({
              available: true,
              authorized: true,
              status: 'sharingAuthorized',
              requested: true,
              canWriteWorkouts: true,
              canWriteWeight: true,
            }),
          readHealthWindow: () => Promise.resolve([{ date: '2026-04-15' }]),
          writeHealthWorkout: (payload: unknown) => {
            exportedWorkouts.push(payload);
            return Promise.resolve(true);
          },
        },
      },
    });

    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* Play.make(Root, { initialDate: '2026-04-15' });
          yield* play.fire(control('Start workout'), 'press', {});
          yield* play.fire(control('Finish early'), 'press', {});
          yield* play.expect(Locator.text('Workout logged. Streak updated.')).toExist();
          expect(exportedWorkouts).toHaveLength(1);
          expect(exportedWorkouts[0]).toMatchObject({
            title: 'Lower Body Strength',
            archetype: 'lower_strength',
            durationMinutes: 28,
            activeKcal: 168,
          });
        }),
      ).pipe(
        Effect.provide(
          Layer.mergeAll(
            TestHost.layer(),
            TestDevice.layer('ios'),
            Router.memory({ routes: AppRoute, url: AppRoute.Home.href() }),
            Client.ClientSync.layer(makePool(true)),
            WorkoutApi.WorkoutApiNoop,
          ),
        ),
      ),
    );
  } finally {
    if (prevExpo === undefined) {
      Reflect.deleteProperty(globalThis, 'expo');
    } else {
      Reflect.set(globalThis, 'expo', prevExpo);
    }
  }
});
