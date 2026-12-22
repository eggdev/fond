import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { WorkoutScreen } from '@features/workout/native/workout-screen';
import { accessClient } from '@repo/access/runtime/client';
import { AppRoute } from '@repo/application/ui/routes';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import { workoutClient } from '@repo/workout/runtime/client';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Layer, Schema } from 'effect';
import { Router } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Root = Native.component({
  name: 'WorkoutSecondaryTestRoot',
  props: Schema.Struct({ initialDate: Schema.optional(Schema.String) }),
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Theme.NativeThemeProvider(h, {
      view: () => WorkoutScreen(h, { props: { initialDate: h.props.initialDate ?? '2026-04-15' } }),
    }),
});

const control = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const sheet = Locator.make('detail sheet', (root) =>
  Locator.elements(root).filter((node) => node.props?.['presentationStyle'] === 'formSheet'),
);

function testLayer(platform: 'ios' | 'android') {
  const client = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({ lastSyncId: 1, tables: {}, groups: [], meta: {}, pending: [] });
  pool.run(Contract.saveStreak, {
    id: 'test-streak',
    userId: 'local-athlete',
    consecutiveScheduledCount: 12,
    earnedShortenTokens: 3,
    totalCompleted: 16,
    scheduledWeekdaysJson: '[1,3]',
    completedDatesJson: '["2026-04-13","2026-04-14"]',
    action: 'sync',
  });
  return Layer.mergeAll(
    TestHost.layer(),
    TestDevice.layer(platform),
    Router.memory({ routes: AppRoute, url: AppRoute.Home.href() }),
    Client.ClientSync.layer(pool),
    WorkoutApi.WorkoutApiNoop,
  );
}

test('Android schedule stays distinct from completed days and follows the athlete into Settings', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        device.resize({ width: 1280, height: 720 });
        device.setColorScheme('dark');
        const play = yield* Play.make(Root, {});
        yield* play.fire(control('Streak'), 'press', {});
        yield* play.expect(Locator.text('Completed this week · Mon, Tue')).toExist();
        yield* play.expect(Locator.text('3/3 banked')).toExist();
        expect(play.root.all(control('Workouts toward the next short pass'))).toHaveLength(0);
        const hero = play.root.get(Locator.text('12', { exact: true }));
        expect(hero.props).toMatchObject({
          color: NativeTokens.nativeTokens.dark.fg,
          fontVariant: ['tabular-nums'],
        });
        expect(play.root.get(control('Schedule Tue')).props?.['accessibilityState']).toMatchObject({
          selected: false,
        });
        yield* play.fire(control('Schedule Mon'), 'press', {});
        yield* play.fire(control('Schedule Wed'), 'press', {});
        yield* play.expect(Locator.text('Keep at least one scheduled training day.')).toExist();
        yield* play.fire(control('Dismiss notice'), 'press', {});
        device.setColorScheme('light');
        device.resize({ width: 320, height: 568 });
        yield* play.fire(control('Settings'), 'press', {});
        yield* play.expect(Locator.text('iPhone only')).toExist();
        expect(play.root.all(control('Link Apple Health'))).toHaveLength(0);
        expect(play.root.all(control('Auto-export workouts to Apple Health'))).toHaveLength(0);
        yield* play.expect(control('Log weight')).toExist();
        yield* play.expect(control('Log Apple Health active day')).toExist();
        expect(play.root.get(control('Schedule Mon')).props?.['accessibilityState']).toMatchObject({
          selected: false,
        });
        expect(play.root.get(control('Schedule Wed')).props?.['accessibilityState']).toMatchObject({
          selected: true,
        });
        yield* play.fire(control('Schedule Tue'), 'press', {});
        yield* play.fire(control('Streak'), 'press', {});
        yield* play.expect(Locator.text('Completed this week · Mon, Tue')).toExist();
        expect(play.root.get(control('Schedule Tue')).props?.['accessibilityState']).toMatchObject({
          selected: true,
        });
        expect(play.root.get(Locator.text('12', { exact: true })).props?.['color']).toBe(
          NativeTokens.nativeTokens.light.fg,
        );
      }),
    ).pipe(Effect.provide(testLayer('android'))),
  );
});

test('Android Back protects gear drafts and exact loads survive reopening and rotation', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        device.resize({ width: 320, height: 568 });
        const play = yield* Play.make(Root, {});
        yield* play.fire(control('Gear'), 'press', {});
        yield* play.fire(control('Edit Dumbbells'), 'press', {});
        const exact = control('Add exact weight (lb)');
        yield* play.fire(exact, 'input', { value: '999' });
        yield* play.fire(control('Add custom weight to Dumbbells'), 'press', {});
        yield* play.expect(Locator.text('Enter a valid weight in lb (e.g. 17.5 or 45).')).toExist();
        expect(play.root.get(sheet).props?.['allowSwipeDismissal']).toBe(false);
        yield* play.fire(sheet, 'requestClose', {});
        yield* play.fire(control('Keep editing'), 'press', {});
        yield* play.fire(exact, 'input', { value: '17.5' });
        yield* play.fire(exact, 'submit', { value: '17.5' });
        expect(play.root.get(sheet).props?.['allowSwipeDismissal']).toBe(true);
        yield* play.fire(control('Notes (optional)'), 'input', { value: 'Garage pair' });
        device.resize({ width: 1280, height: 720 });
        yield* play.fire(control('Done'), 'press', {});
        expect(play.root.all(control('Dumbbells 17.5 lb racked'))).toHaveLength(1);
        yield* play.fire(control('Edit Dumbbells'), 'press', {});
        expect(play.root.get(control('Notes (optional)')).props?.['value']).toBe('Garage pair');
        yield* play.fire(sheet, 'requestClose', {});
        expect(play.root.all(sheet)).toHaveLength(0);
        yield* play.fire(control('Add gear'), 'press', {});
        yield* play.fire(control('Equipment name'), 'input', { value: 'Sled' });
        yield* play.fire(control('Close'), 'press', {});
        yield* play.fire(control('Discard edits'), 'press', {});
        expect(play.root.all(sheet)).toHaveLength(0);
        expect(play.root.all(control('Edit Sled'))).toHaveLength(0);
      }),
    ).pipe(Effect.provide(testLayer('android'))),
  );
});

test('iOS weight edits keep the last target on invalid input and discard only on confirmation', async () => {
  const original = HealthBridge.readSavedPersonalGoals();
  try {
    HealthBridge.savePersonalGoals({
      ...original,
      weightUnit: 'kg',
      targetWeightLb: 165,
      manualWeightLb: null,
    });
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* Play.make(Root, {});
          yield* play.fire(control('Settings'), 'press', {});
          yield* play.fire(control('Log weight'), 'press', {});
          const goal = control('Goal weight (kg, optional)');
          yield* play.expect(Locator.text('Current weight (kg)')).toExist();
          yield* play.fire(goal, 'focus', {});
          expect(play.root.get(goal).props?.['borderColor']).toBe(
            NativeTokens.nativeTokens.light.focus,
          );
          yield* play.fire(goal, 'input', { value: '0' });
          yield* play.expect(Locator.text('Enter a valid goal in kg or leave it blank.')).toExist();
          expect(
            play.root.get(control('Save weight & goal')).props?.['accessibilityState'],
          ).toMatchObject({ disabled: true });
          yield* play.fire(control('Close'), 'press', {});
          yield* play.fire(control('Keep editing'), 'press', {});
          expect(play.root.get(goal).props?.['value']).toBe('0');
          yield* play.fire(control('Close'), 'press', {});
          yield* play.fire(control('Discard edits'), 'press', {});
          yield* play.fire(control('Log weight'), 'press', {});
          expect(play.root.get(goal).props?.['value']).toBe('74.8');
          yield* play.fire(goal, 'input', { value: '72.5' });
          yield* play.fire(control('Save weight & goal'), 'press', {});
          yield* play.expect(Locator.text('Goal 72.5 kg')).toExist();
        }),
      ).pipe(Effect.provide(testLayer('ios'))),
    );
  } finally {
    HealthBridge.savePersonalGoals(original);
  }
});

test.each([
  { permissions: { canWriteWeight: true, canWriteWorkouts: false }, showExport: false },
  { permissions: { readOnly: true }, showExport: false },
  { permissions: {}, showExport: true },
])('Apple Health checks workout access for $permissions', async ({ permissions, showExport }) => {
  const previous: unknown = Reflect.get(globalThis, 'expo');
  const healthStatus = () => ({
    available: true,
    authorized: true,
    status: 'sharingAuthorized',
    ...permissions,
  });
  try {
    Reflect.set(globalThis, 'expo', { modules: { FondNative: { healthStatus } } });
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* Play.make(Root, {});
          yield* play.fire(control('Settings'), 'press', {});
          yield* play.expect(control('Sync Apple Health')).toExist();
          expect(play.root.all(control('Auto-export workouts to Apple Health'))).toHaveLength(
            showExport ? 1 : 0,
          );
          yield* play.expect(control('Log weight')).toExist();
          yield* play.fire(control('Log Apple Health active day'), 'press', {});
          yield* play
            .expect(Locator.text('Apple Health active day logged to your streak.'))
            .toExist();
        }),
      ).pipe(Effect.provide(testLayer('ios'))),
    );
  } finally {
    if (previous === undefined) {
      Reflect.deleteProperty(globalThis, 'expo');
    } else {
      Reflect.set(globalThis, 'expo', previous);
    }
  }
});

test('date-dependent actions wait for the workout date while gear and meal drafts remain available', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Root, { initialDate: '' });
        yield* play.fire(control('Settings'), 'press', {});
        expect(
          play.root.get(control('Log Apple Health active day')).props?.['accessibilityState'],
        ).toMatchObject({ disabled: true });
        yield* play.fire(control('Quick actions'), 'press', {});
        for (const label of ['Log active day', 'Adjust workout', 'New session']) {
          expect(play.root.get(control(label)).props?.['accessibilityState']).toMatchObject({
            disabled: true,
          });
        }
        yield* play.fire(control('Track lunch'), 'press', {});
        yield* play.expect(Locator.text('Meal draft')).toExist();
        yield* play.fire(control('Add gear'), 'press', {});
        yield* play.expect(control('Equipment name')).toExist();
      }),
    ).pipe(Effect.provide(testLayer('android'))),
  );
});

test('Quick actions retains a draft on close, submits from the keyboard and opens the gear catalog', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        device.resize({ width: 390, height: 844 });
        device.setColorScheme('dark');
        const play = yield* Play.make(Root, {});
        yield* play.fire(control('Quick actions'), 'press', {});
        expect(
          play.root.get(control('Adjust workout')).props?.['accessibilityState'],
        ).toMatchObject({
          disabled: true,
        });
        for (const label of ['Log active day', 'New session']) {
          expect(play.root.get(control(label)).props?.['accessibilityState']).toMatchObject({
            disabled: false,
          });
        }
        yield* play.fire(control('Add recipe'), 'press', {});
        const input = control('Ask Fond');
        expect(play.root.get(input).props?.['value']).toBe('Add recipe: ');
        const value = 'Add recipe: tomato and basil soup';
        yield* play.fire(input, 'input', { value });
        yield* play.fire(control('Close'), 'press', {});
        yield* play.fire(control('Quick actions'), 'press', {});
        expect(play.root.get(input).props?.['value']).toBe(value);
        yield* play.fire(input, 'submit', { value });
        yield* play.expect(Locator.text('Recipe draft')).toExist();
        expect(play.root.get(input).props?.['value']).toBe('');
        yield* play.fire(control('Add gear'), 'press', {});
        yield* play.expect(Locator.text('Something else?')).toExist();
        yield* play.fire(control('Equipment name'), 'input', { value: 'Sled' });
        yield* play.fire(control('Weights in lb (optional)'), 'input', { value: '15, 32.5' });
        yield* play.fire(control('Add custom gear'), 'press', {});
        expect(play.root.all(control('Sled 32.5 lb racked'))).toHaveLength(1);
        expect(play.root.get(control('Gear')).props?.['accessibilityState']).toMatchObject({
          selected: true,
        });
      }),
    ).pipe(Effect.provide(testLayer('ios'))),
  );
});
