import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { WorkoutScreen } from '@features/workout/native/workout-screen';
import { accessClient } from '@repo/access/runtime/client';
import { AppRoute } from '@repo/application/ui/routes';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import { workoutClient } from '@repo/workout/runtime/client';
import * as AthImport from '@repo/workout/types/ath-import';
import * as AthPackage from '@repo/workout/types/ath-package';
import * as HeartRate from '@repo/workout/types/heart-rate-math';
import * as AthIo from '@repo/workout/ui/ath-io';
import * as AthVitalsStorage from '@repo/workout/ui/ath-vitals-storage';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Layer, Schema } from 'effect';
import { Router } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { afterEach, beforeEach, expect, test } from 'vitest';

const Root = Native.component({
  name: 'WorkoutAthNativeTestRoot',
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

const sheet = Locator.make('ath import sheet', (root) =>
  Locator.elements(root).filter((node) => node.props?.['presentationStyle'] === 'formSheet'),
);

beforeEach(() => {
  AthVitalsStorage.clearImportedAthVitals();
  HealthBridge.savePersonalGoals(HealthBridge.DEFAULT_PERSONAL_GOALS);
});

afterEach(() => {
  AthVitalsStorage.clearImportedAthVitals();
  HealthBridge.savePersonalGoals(HealthBridge.DEFAULT_PERSONAL_GOALS);
});

function buildNativeFixturePackage() {
  const hrProfile = HeartRate.resolveHeartRateProfile({
    ageYears: 36,
    restingHrBpm: 49,
    maxHrBpm: 186,
    splitModel: 'hybrid',
    autoAdapt: true,
  });
  return AthPackage.buildAthPackage({
    userId: 'native-athlete',
    exportedAtMs: 1_776_283_200_000,
    todayDate: '2026-04-15',
    weightUnit: 'lb',
    hrProfile,
    sessions: [
      {
        id: 'native-ath-sess-1',
        userId: 'native-athlete',
        date: '2026-04-14',
        archetype: 'posterior_conditioning',
        title: 'Garmin Imported Kettlebell Conditioning',
        durationMinutes: 28,
        shortened: false,
        planJson: '{}',
        completedAt: '2026-04-14T16:30:00.000Z',
        exportedToHealth: false,
        updatedAt: '2026-04-14T16:30:00.000Z',
      },
    ],
    queuedWorkouts: [],
    healthDays: [
      { date: '2026-04-13', hrvMs: 69, hrvStatistic: 'rmssd', restingHrBpm: 49, sleepHours: 7.7 },
      { date: '2026-04-14', hrvMs: 71, hrvStatistic: 'rmssd', restingHrBpm: 48, sleepHours: 7.9 },
      { date: '2026-04-15', hrvMs: 67, hrvStatistic: 'rmssd', restingHrBpm: 50, sleepHours: 7.5 },
    ],
  });
}

test('Native Settings exports ATH 3.2.0 bundle, guards dirty import drafts, and hydrates sessions and HRV vitals', async () => {
  const client = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({ lastSyncId: 1, tables: {}, groups: [], meta: {}, pending: [] });

  const copiedBundles: string[] = [];
  const athIoLayer = Layer.succeed(AthIo.AthPackageIo)({
    canPickFile: false,
    validateWithWasm: () => Effect.succeed({ valid: true, checkedByWasm: false, issues: [] }),
    saveExportPackage: ({ bundleJsonText }) =>
      Effect.sync(() => {
        copiedBundles.push(bundleJsonText);
        return 'copied' as const;
      }),
    pickImportFile: () => Effect.succeed(null),
  });

  const fixture = buildNativeFixturePackage();

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        device.resize({ width: 390, height: 844 });
        device.setColorScheme('dark');

        const play = yield* Play.make(Root, {});
        yield* play.fire(control('Settings'), 'press', {});
        yield* play.expect(Locator.text('Athletic Standard')).toExist();
        yield* play.expect(Locator.text('Format 3.2.0')).toExist();
        yield* play.expect(Locator.text('0 sessions · 0 vital days')).toExist();

        // 1. Export ATH bundle on Native
        yield* play.fire(control('Export ATH package'), 'press', {});
        expect(copiedBundles).toHaveLength(1);
        yield* play
          .expect(
            Locator.text('Copied Athletic Standard 3.2.0 package to clipboard with 3 records.'),
          )
          .toExist();
        const bundleText = copiedBundles[0] ?? '';
        const parsedExport = yield* Effect.promise(() =>
          AthImport.parseAthPackageImport(bundleText),
        );
        expect(parsedExport.ok).toBe(true);

        // 2. Open Import ATH JSON sheet, verify dirty draft protection on Close/Back
        device.setColorScheme('light');
        yield* play.fire(control('Import ATH JSON'), 'press', {});
        const jsonField = control('Athletic Standard package JSON');
        expect(
          play.root.get(control('Import package JSON')).props?.['accessibilityState'],
        ).toMatchObject({ disabled: true });

        yield* play.fire(jsonField, 'input', { value: '{broken' });
        expect(play.root.get(sheet).props?.['allowSwipeDismissal']).toBe(false);
        yield* play.fire(control('Close'), 'press', {});
        yield* play.fire(control('Keep editing'), 'press', {});
        expect(play.root.get(jsonField).props?.['value']).toBe('{broken');

        // 3. Submit invalid JSON and verify inline error recovery message
        yield* play.fire(control('Import package JSON'), 'press', {});
        yield* play
          .expect(
            Locator.text(
              'That file is not valid JSON. Check the file or enter athlete.ath.json text and try again.',
            ),
          )
          .toExist();

        // 4. Discard dirty draft and confirm sheet closes cleanly
        yield* play.fire(control('Close'), 'press', {});
        yield* play.fire(control('Discard edits'), 'press', {});
        expect(play.root.all(sheet)).toHaveLength(0);

        // 5. Reopen and import valid ATH 3.2.0 package
        yield* play.fire(control('Import ATH JSON'), 'press', {});
        yield* play.fire(control('Athletic Standard package JSON'), 'input', {
          value: fixture.athleteJsonText,
        });
        yield* play.fire(control('Import package JSON'), 'press', {});
        expect(play.root.all(sheet)).toHaveLength(0);
        yield* play
          .expect(Locator.text('Imported 1 workout, 3 vital days from Athletic Standard.'))
          .toExist();
        yield* play.expect(Locator.text('1 session · 3 vital days')).toExist();
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('android'),
          Router.memory({ routes: AppRoute, url: AppRoute.Home.href() }),
          Client.ClientSync.layer(pool),
          WorkoutApi.WorkoutApiNoop,
          athIoLayer,
        ),
      ),
    ),
  );
});
