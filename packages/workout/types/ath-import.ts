import * as AthCrypto from '@repo/workout/types/ath-crypto';
import * as ImportPlan from '@repo/workout/types/ath-import-plan';
import * as ImportRecords from '@repo/workout/types/ath-import-records';
import type {
  AthImportAccumulator,
  ImportedAthPlannedWorkout,
  ImportedAthSession,
  SourceSeriesEntry,
} from '@repo/workout/types/ath-import-records';
import * as Blocks from '@repo/workout/types/ath-package-blocks';
import type { HrvStatistic } from '@repo/workout/types/heart-rate';
import type { HealthDaySummary } from '@repo/workout/ui/health-bridge';

const UUID_V7_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const SUPPORTED_VERSIONS = new Set([
  '1.0.0',
  '2.0.0',
  '2.1.0',
  '2.1.1',
  '2.1.2',
  '2.1.3',
  '3.0.0',
  '3.1.0',
  '3.2.0',
]);
const MEASURED_TYPES = new Set([
  'point_measurement',
  'measurement_sample',
  'sleep_session',
  'workout_session',
  'benchmark_result',
  'provider_summary',
  'provider_score',
  'device_recording',
]);
const NO_SOURCE_TYPES = new Set([
  'athlete_report',
  'nutrition_entry',
  'attachment',
  'athlete_profile',
]);
const VALID_RECORD_TYPES = new Set<string>(Blocks.ATH_RECORD_TYPES);

export type ParsedAthImportSuccess = {
  readonly ok: true;
  readonly databaseId: string;
  readonly formatVersion: string;
  readonly athleteJsonText: string;
  readonly sessions: ReadonlyArray<ImportedAthSession>;
  readonly plannedWorkouts: ReadonlyArray<ImportedAthPlannedWorkout>;
  readonly healthDays: ReadonlyArray<HealthDaySummary>;
  readonly reportNotes: ReadonlyArray<{ readonly date: string; readonly note: string }>;
  readonly maxHrBpm: number | null;
  readonly birthYear: number | null;
  readonly latestWeightLb: number | null;
  readonly latestWeightDate: string | null;
};

export type ParsedAthImportResult =
  | ParsedAthImportSuccess
  | { readonly ok: false; readonly message: string };

function chooseHrvStatistic(rmssdCount: number, sdnnCount: number): HrvStatistic | undefined {
  if (rmssdCount > 0) {
    return 'rmssd';
  }
  if (sdnnCount > 0) {
    return 'sdnn';
  }
  return undefined;
}

function choosePrimarySourceSeries(
  entries: ReadonlyArray<SourceSeriesEntry>,
): ReadonlyMap<string, { readonly value: number; readonly sourceId: string }> {
  if (entries.length === 0) {
    return new Map();
  }
  const datesBySource = new Map<string, Set<string>>();
  for (const entry of entries) {
    let set = datesBySource.get(entry.sourceId);
    if (!set) {
      set = new Set();
      datesBySource.set(entry.sourceId, set);
    }
    set.add(entry.date);
  }
  let bestSource = entries[0]?.sourceId ?? '';
  let bestCount = -1;
  for (const [sourceId, dates] of datesBySource) {
    if (dates.size > bestCount) {
      bestCount = dates.size;
      bestSource = sourceId;
    }
  }
  const byDate = new Map<string, { readonly value: number; readonly sourceId: string }>();
  for (const entry of entries) {
    if (entry.sourceId === bestSource) {
      byDate.set(entry.date, { value: entry.value, sourceId: entry.sourceId });
    }
  }
  return byDate;
}

function extractRootDocument(trimmed: string):
  | {
      readonly ok: true;
      readonly doc: globalThis.Record<string, unknown>;
      readonly canonicalText: string;
    }
  | { readonly ok: false; readonly message: string } {
  let parsedRoot: unknown;
  try {
    parsedRoot = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      message:
        'That file is not valid JSON. Check the file or enter athlete.ath.json text and try again.',
    };
  }
  if (!ImportPlan.isPlainRecord(parsedRoot)) {
    return {
      ok: false,
      message:
        'Athletic Standard package must be a JSON object. Choose an athlete.ath.json file and try again.',
    };
  }
  const nestedDoc = parsedRoot['athlete.ath.json'];
  if (!ImportPlan.isPlainRecord(nestedDoc)) {
    return { ok: true, doc: parsedRoot, canonicalText: trimmed };
  }
  const manifestVal = parsedRoot['export-manifest.json'];
  if (manifestVal !== undefined) {
    const manifestCheck = ImportPlan.verifyManifestDigest(
      manifestVal,
      AthCrypto.utf8Bytes(`${JSON.stringify(nestedDoc, null, 2)}\n`),
    );
    if (manifestCheck !== null && !manifestCheck.startsWith('Manifest byte count')) {
      return { ok: false, message: manifestCheck };
    }
  }
  return { ok: true, doc: nestedDoc, canonicalText: JSON.stringify(nestedDoc) };
}

function validateAndIngestRecords(
  rawRecords: ReadonlyArray<unknown>,
  acc: AthImportAccumulator,
): string | null {
  for (const item of rawRecords) {
    if (!ImportPlan.isPlainRecord(item)) {
      return 'Athletic Standard record entry is malformed. Check the file with ath check and try again.';
    }
    const {
      record_id: recordId,
      record_type: recordType,
      data,
      extensions: rawExtensions,
      is_deleted: isDeleted,
    } = item;
    if (typeof recordId !== 'string' || !UUID_V7_RE.test(recordId)) {
      return 'Athletic Standard record is missing a valid UUIDv7 identifier. Check the file with ath check and try again.';
    }
    if (
      typeof recordType !== 'string' ||
      !VALID_RECORD_TYPES.has(recordType) ||
      !ImportPlan.isPlainRecord(data)
    ) {
      return `Unsupported Athletic Standard record on ${recordId}. Check the file with ath check and try again.`;
    }
    if (
      NO_SOURCE_TYPES.has(recordType) &&
      (ImportPlan.containsSourceIdDeep(data) || ImportPlan.containsSourceIdDeep(rawExtensions))
    ) {
      return `Athletic Standard two-tier wall violation: ${recordType} (${recordId}) must not contain source_id. Remove the device source reference and try again.`;
    }
    if (
      MEASURED_TYPES.has(recordType) &&
      (typeof data['source_id'] !== 'string' || !UUID_V7_RE.test(data['source_id']))
    ) {
      return `Measured record ${recordType} (${recordId}) is missing a valid source_id. Check the file with ath check and try again.`;
    }
    if (isDeleted === true) {
      continue;
    }
    const extensions = ImportPlan.isPlainRecord(rawExtensions) ? rawExtensions : undefined;
    ImportRecords.ingestAthRecord(acc, recordId, recordType, item, data, extensions);
  }
  return null;
}

function buildHydratedVitalDays(acc: AthImportAccumulator): HealthDaySummary[] {
  const chosenHrvStatistic = chooseHrvStatistic(acc.rmssdReadings.length, acc.sdnnReadings.length);
  const primaryHrvByDate = choosePrimarySourceSeries(
    chosenHrvStatistic === 'rmssd' ? acc.rmssdReadings : acc.sdnnReadings,
  );
  const primaryRhrByDate = choosePrimarySourceSeries(acc.rhrReadings);

  const allVitalDates = new Set<string>([
    ...primaryRhrByDate.keys(),
    ...primaryHrvByDate.keys(),
    ...acc.sleepByDate.keys(),
    ...acc.weightByDate.keys(),
    ...acc.bodyFatByDate.keys(),
    ...acc.vo2ByDate.keys(),
    ...acc.stepsByDate.keys(),
    ...acc.kcalByDate.keys(),
    ...acc.workoutMinsByDate.keys(),
    ...acc.peakHrByDate.keys(),
  ]);

  return [...allVitalDates]
    .toSorted((a, b) => a.localeCompare(b))
    .slice(-14)
    .map((date) => {
      const rhr = primaryRhrByDate.get(date);
      const hrv = primaryHrvByDate.get(date);
      const sleepHours = acc.sleepByDate.get(date);
      const weightLb = acc.weightByDate.get(date);
      const bodyFatPct = acc.bodyFatByDate.get(date);
      const vo2Max = acc.vo2ByDate.get(date);
      const steps = acc.stepsByDate.get(date);
      const activeKcal = acc.kcalByDate.get(date);
      const workoutMinutes = acc.workoutMinsByDate.get(date);
      const peakHrBpm = acc.peakHrByDate.get(date);
      return {
        date,
        ...(weightLb === undefined ? {} : { weightLb }),
        ...(bodyFatPct === undefined ? {} : { bodyFatPct }),
        ...(steps === undefined ? {} : { steps }),
        ...(activeKcal === undefined ? {} : { activeKcal }),
        ...(sleepHours === undefined ? {} : { sleepHours }),
        ...(rhr === undefined ? {} : { restingHrBpm: rhr.value, rhrSourceId: rhr.sourceId }),
        ...(hrv === undefined || chosenHrvStatistic === undefined
          ? {}
          : { hrvMs: hrv.value, hrvStatistic: chosenHrvStatistic, hrvSourceId: hrv.sourceId }),
        ...(peakHrBpm === undefined ? {} : { peakHrBpm }),
        ...(vo2Max === undefined ? {} : { vo2Max }),
        ...(workoutMinutes === undefined ? {} : { workoutMinutes }),
      };
    });
}

/** Parses and validates an Athletic Standard v1.0.0–v3.2.0 package (`.json`, bundle, or `.zip`). */
export async function parseAthPackageImport(
  rawInput: string | Uint8Array,
): Promise<ParsedAthImportResult> {
  const unwrapped = await ImportPlan.unwrapPackageBytes(rawInput);
  if (!unwrapped.ok) {
    return unwrapped;
  }
  const trimmed = unwrapped.athleteText.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      message: 'Choose or paste an Athletic Standard athlete.ath.json or package zip file first.',
    };
  }

  const rootRes = extractRootDocument(trimmed);
  if (!rootRes.ok) {
    return rootRes;
  }
  const { doc, canonicalText } = rootRes;
  const {
    athleticstandard_version: formatVersion,
    database_id: databaseId,
    records: rawRecords,
  } = doc;

  if (typeof formatVersion !== 'string' || !SUPPORTED_VERSIONS.has(formatVersion)) {
    return {
      ok: false,
      message:
        'Unsupported Athletic Standard format version. Choose a package exported with format 1.0.0 through 3.2.0.',
    };
  }
  if (typeof databaseId !== 'string' || !UUID_V7_RE.test(databaseId)) {
    return {
      ok: false,
      message:
        'Athletic Standard package is missing a valid database identifier. Check the file with ath check and try again.',
    };
  }
  if (!globalThis.Array.isArray(rawRecords)) {
    return {
      ok: false,
      message:
        'Athletic Standard package is missing its records list. Check the file with ath check and try again.',
    };
  }

  const acc = ImportRecords.createImportAccumulator();
  const ingestErr = validateAndIngestRecords(rawRecords, acc);
  if (ingestErr !== null) {
    return { ok: false, message: ingestErr };
  }

  const sortedWeights = [...acc.weightByDate.entries()].toSorted((a, b) =>
    a[0].localeCompare(b[0]),
  );
  const lastWeight = sortedWeights.at(-1);

  return {
    ok: true,
    databaseId,
    formatVersion,
    athleteJsonText: canonicalText,
    sessions: acc.sessions,
    plannedWorkouts: acc.plannedWorkouts,
    healthDays: buildHydratedVitalDays(acc),
    reportNotes: acc.reportNotes,
    maxHrBpm: acc.maxHrBpm,
    birthYear: acc.birthYear,
    latestWeightLb: lastWeight?.[1] ?? null,
    latestWeightDate: lastWeight?.[0] ?? null,
  };
}
