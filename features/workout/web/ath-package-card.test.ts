import { afterEach, beforeEach, expect, test } from 'bun:test';

import { WorkoutScreen } from '@features/workout/web/workout-screen';
import { accessClient } from '@repo/access/runtime/client';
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
import { Effect, Layer } from 'effect';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const button = (name: string) => HtmlLocator.role('button', { name });

beforeEach(() => {
  AthVitalsStorage.clearImportedAthVitals();
  HealthBridge.savePersonalGoals(HealthBridge.DEFAULT_PERSONAL_GOALS);
});

afterEach(() => {
  AthVitalsStorage.clearImportedAthVitals();
  HealthBridge.savePersonalGoals(HealthBridge.DEFAULT_PERSONAL_GOALS);
});

function buildFixturePackage() {
  const hrProfile = HeartRate.resolveHeartRateProfile({
    ageYears: 32,
    restingHrBpm: 52,
    maxHrBpm: 191,
    splitModel: 'hybrid',
    autoAdapt: true,
  });
  return AthPackage.buildAthPackage({
    userId: 'fixture-athlete',
    exportedAtMs: 1_776_283_200_000,
    todayDate: '2026-04-15',
    weightUnit: 'kg',
    hrProfile,
    sessions: [
      {
        id: 'ath-imported-session-1',
        userId: 'fixture-athlete',
        date: '2026-04-14',
        archetype: 'upper_push_pull',
        title: 'WHOOP Synced Upper Push Pull',
        durationMinutes: 34,
        shortened: false,
        planJson: '{}',
        completedAt: '2026-04-14T15:00:00.000Z',
        exportedToHealth: false,
        updatedAt: '2026-04-14T15:00:00.000Z',
      },
    ],
    queuedWorkouts: [
      {
        id: 'ath-planned-ride-1',
        userId: 'fixture-athlete',
        date: '2026-04-17',
        archetype: 'peloton_ride',
        title: 'Imported Zone 2 Base Ride',
        durationMinutes: 40,
        status: 'queued',
        shortened: false,
        planJson: '{}',
        constraintsJson: '[]',
        updatedAt: '2026-04-15T12:00:00.000Z',
      },
    ],
    healthDays: [
      {
        date: '2026-04-12',
        hrvMs: 74,
        hrvStatistic: 'rmssd',
        restingHrBpm: 52,
        sleepHours: 7.6,
        weightLb: 168.4,
      },
      {
        date: '2026-04-13',
        hrvMs: 76,
        hrvStatistic: 'rmssd',
        restingHrBpm: 51,
        sleepHours: 7.8,
      },
      {
        date: '2026-04-14',
        hrvMs: 72,
        hrvStatistic: 'rmssd',
        restingHrBpm: 52,
        sleepHours: 7.4,
      },
      {
        date: '2026-04-15',
        hrvMs: 78,
        hrvStatistic: 'rmssd',
        restingHrBpm: 50,
        sleepHours: 8,
        weightLb: 167.8,
      },
    ],
  });
}

test('Gear & streak exports WASM-verified ATH 3.2.0 zip, rejects invalid drafts cleanly, and imports sessions, plans, and vitals idempotently', async () => {
  const client = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({ lastSyncId: 1, tables: {}, groups: [], meta: {}, pending: [] });

  const fixture = buildFixturePackage();
  const downloads: { readonly zipFileName: string; readonly zipBytes: Uint8Array }[] = [];
  let nextPickedZip: Uint8Array | null = fixture.zipBytes;

  const wasmBytes = new Uint8Array(
    await Bun.file('node_modules/athleticstandard/core/athleticstandard_core.wasm').arrayBuffer(),
  );
  const wasmRunner = await AthIo.instantiateAthWasmRunner(wasmBytes);
  expect(wasmRunner).not.toBeNull();

  const testAthIo = Layer.succeed(AthIo.AthPackageIo)({
    canPickFile: true,
    validateWithWasm: (athleteJsonText) =>
      Effect.sync(() =>
        wasmRunner === null
          ? { valid: true, checkedByWasm: false, issues: [] }
          : wasmRunner(athleteJsonText),
      ),
    saveExportPackage: ({ zipFileName, zipBytes }) =>
      Effect.sync(() => {
        downloads.push({ zipFileName, zipBytes });
        return 'downloaded' as const;
      }),
    pickImportFile: () =>
      Effect.sync(() => {
        if (nextPickedZip === null) {
          return null;
        }
        return { name: 'athlete-export.ath.zip', bytes: nextPickedZip };
      }),
  });

  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(WorkoutScreen, { initialDate: '2026-04-15' });
      yield* play.click(button('Gear & streak'));
      expect(play.root.text()).toContain('Athletic Standard (ath.fit)');
      expect(play.root.text()).toContain('Format 3.2.0');
      expect(play.root.text()).toContain('0 sessions · 0 vital days ready');

      // 1. Export current Fond state and confirm WASM-verified .zip output
      yield* play.click(button('Export ATH package'));
      yield* play.expect(Locator.text('(verified by ATH core)')).toExist();
      expect(downloads).toHaveLength(1);
      const exportedZip = downloads[0]?.zipBytes;
      expect(exportedZip).toBeDefined();
      if (exportedZip !== undefined) {
        const parsedExport = yield* Effect.promise(() =>
          AthImport.parseAthPackageImport(exportedZip),
        );
        expect(parsedExport.ok).toBe(true);
      }

      // 2. Inline JSON paste validation and draft preservation across hide/reopen
      yield* play.click(button('Paste ATH JSON'));
      const jsonInput = HtmlLocator.label('Athletic Standard package JSON');
      yield* play.expect(button('Import package JSON')).toBeDisabled();
      yield* play.fire(jsonInput, 'input', { value: '{not-json' });
      yield* play.click(button('Import package JSON'));
      yield* play.expect(Locator.text('That file is not valid JSON')).toExist();
      yield* play.click(button('Hide JSON paste'));
      yield* play.click(button('Paste ATH JSON'));
      yield* play.expect(jsonInput).toHaveValue('{not-json');

      // 3. Import valid ATH v3.2.0 package JSON -> hydrates session, planned workout, goals & vitals
      yield* play.fire(jsonInput, 'input', { value: fixture.athleteJsonText });
      yield* play.click(button('Import package JSON'));
      yield* play
        .expect(
          Locator.text(
            'Imported 1 workout, 1 planned session, 4 vital days from Athletic Standard (verified by ATH core).',
          ),
        )
        .toExist();
      expect(play.root.text()).toContain('1 session · 4 vital days ready');
      expect(play.root.text()).toContain('WHOOP Synced Upper Push Pull');
      expect(HealthBridge.readSavedPersonalGoals().manualMaxHrBpm).toBe(191);

      // 4. Re-importing the exact same package via .zip file picker duplicates nothing
      yield* play.click(button('Import ATH file'));
      yield* play
        .expect(Locator.text('Athletic Standard package checked: records already in Fond'))
        .toExist();
      expect(play.root.text()).toContain('1 session · 4 vital days ready');

      // 5. User cancelling the file picker leaves UI state untouched without error
      nextPickedZip = null;
      yield* play.click(button('Import ATH file'));
      yield* TestHost.settle;
      expect(play.root.get(button('Import ATH file')).attrs?.['disabled']).toBeUndefined();
      expect(play.root.text()).toContain('1 session · 4 vital days ready');
    }).pipe(
      Effect.scoped,
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          Client.ClientSync.layer(pool),
          WorkoutApi.WorkoutApiNoop,
          testAthIo,
        ),
      ),
    ),
  );
});
