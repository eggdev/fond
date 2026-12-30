import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { QueuedWorkout, WorkoutSession } from '@repo/workout/contract/workout';
import * as AthWasm from '@repo/workout/testing/ath-wasm';
import * as AthCrypto from '@repo/workout/types/ath-crypto';
import * as AthImport from '@repo/workout/types/ath-import';
import * as AthPackage from '@repo/workout/types/ath-package';
import * as Blocks from '@repo/workout/types/ath-package-blocks';
import * as HeartRate from '@repo/workout/types/heart-rate-math';
import * as AthIo from '@repo/workout/ui/ath-io';
import type { HealthDaySummary } from '@repo/workout/ui/health-bridge';
import { Effect } from 'effect';

const SAMPLE_PLAN_JSON = JSON.stringify({
  plan: {
    id: 'plan-peloton-1',
    title: 'Norwegian 4x4 VO2 Ride',
    archetype: 'peloton_ride',
    rideStyle: 'vo2_4x4',
    targetMinutes: 35,
    estimatedSeconds: 2100,
    focusAreas: ['cardio', 'vo2max'],
    blocks: [
      {
        id: 'warmup-1',
        kind: 'warm_up',
        title: 'Progressive Spin Warmup',
        items: [{ exerciseId: 'easy-spin', mode: 'work_time', workS: 300, sides: 'both' }],
      },
      {
        id: 'ride-1',
        kind: 'ride_intervals',
        title: '4x4 VO2 Intervals',
        sets: 4,
        restS: 180,
        items: [
          {
            exerciseId: 'vo2-interval',
            mode: 'work_time',
            workS: 240,
            cadenceRange: [88, 96],
            resistanceRange: [46, 54],
            effort: 'hard',
          },
        ],
      },
    ],
  },
  steps: [],
});

const SAMPLE_SESSIONS: ReadonlyArray<WorkoutSession> = [
  {
    id: 'sess-strength-1',
    userId: 'athlete-1',
    date: '2026-04-14',
    archetype: 'lower_strength',
    title: 'Lower Body Strength & Hinge',
    durationMinutes: 32,
    shortened: false,
    planJson: '{}',
    completedAt: '2026-04-14T13:32:00.000Z',
    exportedToHealth: true,
    updatedAt: '2026-04-14T13:32:00.000Z',
  },
  {
    id: 'sess-pilates-2',
    userId: 'athlete-1',
    date: '2026-04-15',
    archetype: 'pilates_core',
    title: 'Reformer Core Precision',
    durationMinutes: 20,
    shortened: true,
    planJson: '{}',
    completedAt: '2026-04-15T11:20:00.000Z',
    exportedToHealth: false,
    updatedAt: '2026-04-15T11:20:00.000Z',
  },
];

const SAMPLE_QUEUED: ReadonlyArray<QueuedWorkout> = [
  {
    id: 'queued-vo2-1',
    userId: 'athlete-1',
    date: '2026-04-16',
    archetype: 'peloton_ride',
    title: 'Norwegian 4x4 VO2 Ride',
    durationMinutes: 35,
    status: 'queued',
    shortened: false,
    planJson: SAMPLE_PLAN_JSON,
    constraintsJson: JSON.stringify(['My left calf felt tight after Tuesday hills']),
    updatedAt: '2026-04-15T18:00:00.000Z',
  },
];

const SAMPLE_VITALS: ReadonlyArray<HealthDaySummary> = [
  {
    date: '2026-04-13',
    weightLb: 174.2,
    bodyFatPct: 14.8,
    steps: 9420,
    activeKcal: 610,
    sleepHours: 7.6,
    restingHrBpm: 51,
    hrvMs: 68,
    hrvStatistic: 'sdnn',
    peakHrBpm: 176,
    vo2Max: 52.4,
    workoutMinutes: 35,
  },
  {
    date: '2026-04-14',
    steps: 10_850,
    activeKcal: 720,
    sleepHours: 7.8,
    restingHrBpm: 50,
    hrvMs: 71,
    hrvStatistic: 'sdnn',
    workoutMinutes: 32,
  },
  {
    date: '2026-04-15',
    weightLb: 173.8,
    steps: 8310,
    activeKcal: 490,
    sleepHours: 7.3,
    restingHrBpm: 52,
    hrvMs: 66,
    hrvStatistic: 'sdnn',
    workoutMinutes: 20,
  },
];

function makeSampleExport() {
  const hrProfile = HeartRate.resolveHeartRateProfile(
    {
      ageYears: 34,
      restingHrBpm: 51,
      maxHrBpm: 188,
      splitModel: 'hybrid',
      autoAdapt: true,
    },
    SAMPLE_VITALS,
  );
  return AthPackage.buildAthPackage({
    userId: 'athlete-1',
    exportedAtMs: 1_776_283_200_000,
    todayDate: '2026-04-15',
    weightUnit: 'lb',
    hrProfile,
    sessions: SAMPLE_SESSIONS,
    queuedWorkouts: SAMPLE_QUEUED,
    healthDays: SAMPLE_VITALS,
  });
}

test('SHA-256, deterministic UUIDv7, and PKZIP store/extract round-trip cleanly', async () => {
  expect(AthCrypto.sha256Hex(AthCrypto.utf8Bytes(''))).toBe(
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  );
  expect(AthCrypto.sha256Hex(AthCrypto.utf8Bytes('abc'))).toBe(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );

  const idA = AthCrypto.uuidV7FromSeed(1_776_283_200_123, 'athlete-1:workout:1');
  const idB = AthCrypto.uuidV7FromSeed(1_776_283_200_123, 'athlete-1:workout:1');
  const idC = AthCrypto.uuidV7FromSeed(1_776_283_200_123, 'athlete-1:workout:2');
  expect(idA).toBe(idB);
  expect(idA).not.toBe(idC);
  expect(idA).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u);

  const zip = AthCrypto.buildStoredZip(
    [
      { name: 'athlete.ath.json', bytes: AthCrypto.utf8Bytes('{"hello":"world"}\n') },
      { name: 'export-manifest.json', bytes: AthCrypto.utf8Bytes('{"files":[]}\n') },
    ],
    1_776_283_200_000,
  );
  const extracted = await AthCrypto.extractFilesFromZip(zip);
  expect(extracted).not.toBeNull();
  if (extracted === null) {
    return;
  }
  expect(extracted.get('athlete.ath.json')).toBeDefined();
  expect(new TextDecoder().decode(extracted.get('athlete.ath.json'))).toBe('{"hello":"world"}\n');
  expect(new TextDecoder().decode(extracted.get('export-manifest.json'))).toBe('{"files":[]}\n');
});

test('buildAthPackage passes official Rust/WASM validation via both server core and browser WebAssembly ABI', async () => {
  const built = makeSampleExport();
  expect(built.athleteJson.athleticstandard_version).toBe('3.2.0');
  expect(built.manifestJson.record_counts).toHaveLength(Blocks.ATH_RECORD_TYPES.length);
  expect(built.manifestJson.files[0]?.sha256).toBe(
    AthCrypto.sha256Hex(AthCrypto.utf8Bytes(built.athleteJsonText)),
  );
  expect(built.manifestJson.files[0]?.byte_count).toBe(
    AthCrypto.utf8Bytes(built.athleteJsonText).byteLength,
  );

  const serverValidation = await Effect.runPromise(
    AthWasm.validateAthPackageWithWasm(built.athleteJsonText),
  );
  expect(serverValidation).toEqual({
    valid: true,
    checkedByWasm: true,
    issues: [],
  });

  const wasmPath = path.resolve(
    process.cwd(),
    'node_modules/athleticstandard/core/athleticstandard_core.wasm',
  );
  const wasmBytes = new Uint8Array(readFileSync(wasmPath));
  const browserRunner = await AthIo.instantiateAthWasmRunner(wasmBytes);
  expect(browserRunner).not.toBeNull();
  if (browserRunner === null) {
    return;
  }
  expect(browserRunner(built.athleteJsonText)).toEqual({
    valid: true,
    checkedByWasm: true,
    issues: [],
  });

  const brokenText = built.athleteJsonText.replace('"ml/kg/min"', '"mL/kg/min"');
  const brokenCheck = browserRunner(brokenText);
  expect(brokenCheck.valid).toBe(false);
  expect(brokenCheck.checkedByWasm).toBe(true);
  expect(brokenCheck.issues.length).toBeGreaterThan(0);
});

test('exported Fond package restores cleanly into official ath CLI database and round-trips back', async () => {
  const built = makeSampleExport();
  const emulate = process.platform === 'linux' && process.arch === 'arm64';
  const runtime = path.resolve('.state/ath-linux-arm64/usr');
  const athBin = emulate
    ? path.join(runtime, 'bin/qemu-x86_64')
    : realpathSync(path.resolve('node_modules/.bin/ath'));
  const prefix = emulate
    ? [
        '-L',
        path.join(runtime, 'x86_64-linux-gnu'),
        path.resolve('node_modules/athleticstandard/native/linux-x64/ath'),
      ]
    : [];
  const baseTmp = realpathSync(tmpdir());
  const workDir = mkdtempSync(path.join(baseTmp, 'fond-ath-cli-'));
  chmodSync(workDir, 0o700);

  try {
    const pkgOutDir = path.join(workDir, 'pkg-out');
    execFileSync(athBin, [...prefix, 'init', '--yes', '--empty'], { cwd: workDir, stdio: 'pipe' });

    const inFolder = mkdtempSync(path.join(workDir, 'pkg-in-'));
    chmodSync(inFolder, 0o700);
    writeFileSync(path.join(inFolder, 'athlete.ath.json'), built.athleteJsonText);
    writeFileSync(path.join(inFolder, 'export-manifest.json'), built.manifestJsonText);

    const importOut = execFileSync(athBin, [...prefix, 'import', inFolder, '--yes'], {
      cwd: workDir,
      encoding: 'utf-8',
    });
    expect(importOut).toContain('restored package');

    const checkOut = execFileSync(athBin, [...prefix, 'check'], {
      cwd: workDir,
      encoding: 'utf-8',
    });
    expect(checkOut).toContain('valid Athletic Standard 3.2.0 database');

    execFileSync(athBin, [...prefix, 'export', pkgOutDir], { cwd: workDir, stdio: 'pipe' });
    const reExportedJson = readFileSync(path.join(pkgOutDir, 'athlete.ath.json'), 'utf-8');
    const reImported = await AthImport.parseAthPackageImport(reExportedJson);
    expect(reImported.ok).toBe(true);
    if (!reImported.ok) {
      return;
    }
    expect(reImported.sessions).toHaveLength(2);
    expect(reImported.plannedWorkouts).toHaveLength(1);
    expect(reImported.plannedWorkouts[0]?.title).toBe('Norwegian 4x4 VO2 Ride');
    expect(reImported.maxHrBpm).toBe(188);
    expect(reImported.healthDays).toHaveLength(3);
    expect(reImported.reportNotes[0]?.note).toContain('calf felt tight');

    const fromZip = await AthImport.parseAthPackageImport(built.zipBytes);
    expect(fromZip.ok).toBe(true);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
});

test('parseAthPackageImport enforces manifest SHA-256 integrity, two-tier wall, and source_id rules', async () => {
  const built = makeSampleExport();

  const tamperedZip = AthCrypto.buildStoredZip(
    [
      { name: 'athlete.ath.json', bytes: AthCrypto.utf8Bytes(`${built.athleteJsonText} `) },
      { name: 'export-manifest.json', bytes: AthCrypto.utf8Bytes(built.manifestJsonText) },
    ],
    1_776_283_200_000,
  );
  const badZipRes = await AthImport.parseAthPackageImport(tamperedZip);
  expect(badZipRes.ok).toBe(false);
  if (!badZipRes.ok) {
    expect(badZipRes.message).toContain('Manifest');
  }

  const dbId = AthCrypto.uuidV7FromSeed(1_700_000_000_000, 'wall-db');
  const recId = AthCrypto.uuidV7FromSeed(1_700_000_005_000, 'wall-report');
  const twoTierViolation = JSON.stringify({
    athleticstandard_version: '3.2.0',
    database_id: dbId,
    database_revision: 1,
    records: [
      {
        record_id: recId,
        created_at: '2026-04-15T10:00:00.000Z',
        current_revision: 1,
        is_deleted: false,
        record_type: 'athlete_report',
        data: {
          observed_at: '2026-04-15T10:00:00.000Z',
          report_type: 'note',
          note: 'Felt great',
        },
        extensions: {
          'vendor.leak/meta': { source_id: dbId },
        },
      },
    ],
  });
  const wallRes = await AthImport.parseAthPackageImport(twoTierViolation);
  expect(wallRes.ok).toBe(false);
  if (!wallRes.ok) {
    expect(wallRes.message).toContain('two-tier wall');
  }

  const missingSourceMeasured = JSON.stringify({
    athleticstandard_version: '3.2.0',
    database_id: dbId,
    database_revision: 1,
    records: [
      {
        record_id: recId,
        created_at: '2026-04-15T10:00:00.000Z',
        current_revision: 1,
        is_deleted: false,
        record_type: 'point_measurement',
        data: {
          metric: 'resting_heart_rate',
          value: 52,
          unit: 'bpm',
          recorded_at: '2026-04-15T07:00:00.000Z',
        },
      },
    ],
  });
  const sourceRes = await AthImport.parseAthPackageImport(missingSourceMeasured);
  expect(sourceRes.ok).toBe(false);
  if (!sourceRes.ok) {
    expect(sourceRes.message).toContain('source_id');
  }
});

test('multi-source import and readiness keep hrv_rmssd vs hrv_sdnn and device RHR baselines strictly separate', async () => {
  const dbId = AthCrypto.uuidV7FromSeed(1_700_000_000_000, 'multi-db');
  const whoopSource = AthCrypto.uuidV7FromSeed(1_700_000_001_000, 'source-whoop');
  const watchSource = AthCrypto.uuidV7FromSeed(1_700_000_002_000, 'source-watch');

  const records: unknown[] = [];
  let seq = 0;
  const pushPoint = (
    date: string,
    sourceId: string,
    quantity: string,
    value: number,
    unit: string,
  ) => {
    seq += 1;
    records.push({
      record_id: AthCrypto.uuidV7FromSeed(1_700_000_010_000 + seq * 1000, `pt-${seq}`),
      created_at: `${date}T07:00:00.000Z`,
      current_revision: 1,
      is_deleted: false,
      record_type: 'point_measurement',
      data: {
        source_id: sourceId,
        recorded_at: `${date}T07:00:00.000Z`,
        quantity,
        value: {
          standard_value: value,
          standard_unit: unit,
          input_value: value,
          input_unit: unit,
        },
      },
    });
  };

  for (const [idx, date] of [
    '2026-04-10',
    '2026-04-11',
    '2026-04-12',
    '2026-04-13',
    '2026-04-14',
    '2026-04-15',
  ].entries()) {
    pushPoint(date, whoopSource, 'hrv_rmssd', 84 + (idx % 3), 'ms');
    pushPoint(date, whoopSource, 'resting_heart_rate', 48, 'bpm');
  }
  // Secondary Apple Watch SDNN (~40 ms) and higher daytime RHR (~64 bpm) on 2 days must not contaminate WHOOP baseline
  pushPoint('2026-04-14', watchSource, 'hrv_sdnn', 39, 'ms');
  pushPoint('2026-04-15', watchSource, 'hrv_sdnn', 38, 'ms');
  pushPoint('2026-04-15', watchSource, 'resting_heart_rate', 64, 'bpm');

  const parsed = await AthImport.parseAthPackageImport(
    JSON.stringify({
      athleticstandard_version: '3.2.0',
      database_id: dbId,
      database_revision: records.length,
      records,
    }),
  );
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) {
    return;
  }
  expect(parsed.healthDays).toHaveLength(6);
  const latest = parsed.healthDays.at(-1);
  expect(latest?.hrvStatistic).toBe('rmssd');
  expect(latest?.hrvSourceId).toBe(whoopSource);
  expect(latest?.hrvMs).toBe(86);
  expect(latest?.rhrSourceId).toBe(whoopSource);
  expect(latest?.restingHrBpm).toBe(48);

  // Even if mixed-statistic rows are passed directly into assessDailyReadiness, SDNN history never baselines RMSSD today
  const readiness = HeartRate.assessDailyReadiness([
    {
      date: '2026-04-10',
      hrvMs: 120,
      hrvStatistic: 'sdnn',
      hrvSourceId: watchSource,
      restingHrBpm: 40,
      rhrSourceId: watchSource,
    },
    {
      date: '2026-04-11',
      hrvMs: 118,
      hrvStatistic: 'sdnn',
      hrvSourceId: watchSource,
      restingHrBpm: 41,
      rhrSourceId: watchSource,
    },
    {
      date: '2026-04-12',
      hrvMs: 62,
      hrvStatistic: 'rmssd',
      hrvSourceId: whoopSource,
      restingHrBpm: 54,
      rhrSourceId: whoopSource,
    },
    {
      date: '2026-04-13',
      hrvMs: 64,
      hrvStatistic: 'rmssd',
      hrvSourceId: whoopSource,
      restingHrBpm: 53,
      rhrSourceId: whoopSource,
    },
    {
      date: '2026-04-14',
      hrvMs: 63,
      hrvStatistic: 'rmssd',
      hrvSourceId: whoopSource,
      restingHrBpm: 54,
      rhrSourceId: whoopSource,
    },
    {
      date: '2026-04-15',
      hrvMs: 64,
      hrvStatistic: 'rmssd',
      hrvSourceId: whoopSource,
      restingHrBpm: 54,
      rhrSourceId: whoopSource,
    },
  ]);
  expect(readiness.level).toBe('green');
  expect(readiness.hrvBaselineMs).toBe(63);
  expect(readiness.rhrBaselineBpm).toBe(54);
});
