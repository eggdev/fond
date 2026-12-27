import * as ImportPlan from '@repo/workout/types/ath-import-plan';
import * as Blocks from '@repo/workout/types/ath-package-blocks';
import type { WorkoutArchetype } from '@repo/workout/types/workout';

export type ImportedAthSession = {
  readonly id: string;
  readonly athRecordId: string;
  readonly date: string;
  readonly archetype: WorkoutArchetype;
  readonly title: string;
  readonly durationMinutes: number;
  readonly shortened: boolean;
  readonly completedAt: string;
  readonly planJson: string;
};

export type ImportedAthPlannedWorkout = {
  readonly id: string;
  readonly athRecordId: string;
  readonly date: string;
  readonly archetype: WorkoutArchetype;
  readonly title: string;
  readonly durationMinutes: number;
  readonly status: 'queued' | 'completed' | 'skipped';
  readonly shortened: boolean;
  readonly planJson: string;
  readonly constraintsJson: string;
};

export type SourceSeriesEntry = {
  readonly date: string;
  readonly sourceId: string;
  readonly value: number;
};

export type AthImportAccumulator = {
  readonly sessions: ImportedAthSession[];
  readonly plannedWorkouts: ImportedAthPlannedWorkout[];
  readonly reportNotes: { readonly date: string; readonly note: string }[];
  readonly rhrReadings: SourceSeriesEntry[];
  readonly rmssdReadings: SourceSeriesEntry[];
  readonly sdnnReadings: SourceSeriesEntry[];
  readonly sleepByDate: Map<string, number>;
  readonly weightByDate: Map<string, number>;
  readonly bodyFatByDate: Map<string, number>;
  readonly vo2ByDate: Map<string, number>;
  readonly stepsByDate: Map<string, number>;
  readonly kcalByDate: Map<string, number>;
  readonly workoutMinsByDate: Map<string, number>;
  readonly peakHrByDate: Map<string, number>;
  maxHrBpm: number | null;
  maxHrDate: string;
  birthYear: number | null;
};

export function createImportAccumulator(): AthImportAccumulator {
  return {
    sessions: [],
    plannedWorkouts: [],
    reportNotes: [],
    rhrReadings: [],
    rmssdReadings: [],
    sdnnReadings: [],
    sleepByDate: new Map(),
    weightByDate: new Map(),
    bodyFatByDate: new Map(),
    vo2ByDate: new Map(),
    stepsByDate: new Map(),
    kcalByDate: new Map(),
    workoutMinsByDate: new Map(),
    peakHrByDate: new Map(),
    maxHrBpm: null,
    maxHrDate: '',
    birthYear: null,
  };
}

function resolvePlannedStatus(compStatus: unknown): 'completed' | 'skipped' | 'queued' {
  if (compStatus === 'completed') {
    return 'completed';
  }
  if (compStatus === 'skipped') {
    return 'skipped';
  }
  return 'queued';
}

type RecordIngestContext = {
  readonly acc: AthImportAccumulator;
  readonly recordId: string;
  readonly item: globalThis.Record<string, unknown>;
  readonly data: globalThis.Record<string, unknown>;
  readonly extensions: globalThis.Record<string, unknown> | undefined;
};

function ingestAthleteProfile({ acc, data }: RecordIngestContext): void {
  const { birth_year: rawYear } = data;
  if (typeof rawYear === 'number' && rawYear >= 1900 && rawYear <= 2100) {
    acc.birthYear = Math.round(rawYear);
  }
}

function ingestIntensityReference({ acc, data }: RecordIngestContext): void {
  const authorship = ImportPlan.isPlainRecord(data['authorship']) ? data['authorship'] : undefined;
  const isActive = authorship === undefined || authorship['status'] === 'active';
  const { quantity, value, effective_date: effectiveDate } = data;
  if (
    isActive &&
    quantity === 'maximum_heart_rate' &&
    typeof value === 'number' &&
    value >= 130 &&
    value <= 225
  ) {
    const effDate = ImportPlan.calendarDateOf(effectiveDate) ?? '';
    if (effDate >= acc.maxHrDate) {
      acc.maxHrDate = effDate;
      acc.maxHrBpm = Math.round(value);
    }
  }
}

function applyWorkoutSummaries(
  acc: AthImportAccumulator,
  date: string,
  summaries: ReadonlyArray<unknown>,
  fallbackDurationSeconds: number,
): number {
  let durationSeconds = fallbackDurationSeconds;
  for (const sum of summaries) {
    if (!ImportPlan.isPlainRecord(sum) || typeof sum['standard_value'] !== 'number') {
      continue;
    }
    const { summary_type: sumType, standard_unit: stdUnit, standard_value: stdVal } = sum;
    if (sumType === 'duration' && stdUnit === 's' && stdVal > 0) {
      durationSeconds = Math.round(stdVal);
    } else if (
      (sumType === 'max_heart_rate' || sumType === 'peak_heart_rate') &&
      stdVal >= 130 &&
      stdVal <= 225
    ) {
      acc.peakHrByDate.set(date, Math.max(acc.peakHrByDate.get(date) ?? 0, Math.round(stdVal)));
    } else if (sumType === 'active_energy' && stdUnit === 'kcal' && stdVal > 0) {
      acc.kcalByDate.set(date, Math.round((acc.kcalByDate.get(date) ?? 0) + stdVal));
    }
  }
  return durationSeconds;
}

function resolveWorkoutBaseSeconds(startIso: string, endIso: string): number {
  const startMs = Date.parse(startIso);
  const endMs = Date.parse(endIso);
  if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
    return Math.round((endMs - startMs) / 1000);
  }
  return 1800;
}

function resolveFondSessionId(
  fondExt: globalThis.Record<string, unknown> | undefined,
  recordId: string,
): string {
  const extSessionId = fondExt?.['fond_session_id'];
  return typeof extSessionId === 'string' && extSessionId.length > 0
    ? extSessionId
    : `ath-session-${recordId}`;
}

function ingestWorkoutSession({
  acc,
  recordId,
  item,
  data,
  extensions,
}: RecordIngestContext): void {
  const startIso = typeof data['start_at'] === 'string' ? data['start_at'] : '';
  const endIso = typeof data['end_at'] === 'string' ? data['end_at'] : startIso;
  const fondExt =
    extensions && ImportPlan.isPlainRecord(extensions['app.fond/session'])
      ? extensions['app.fond/session']
      : undefined;
  const date =
    ImportPlan.calendarDateOf(fondExt?.['date']) ??
    ImportPlan.calendarDateOf(startIso) ??
    ImportPlan.calendarDateOf(item['created_at']);
  if (!date) {
    return;
  }

  const rawSummaries = data['source_reported_summaries'];
  const durationSeconds = applyWorkoutSummaries(
    acc,
    date,
    globalThis.Array.isArray(rawSummaries) ? rawSummaries : [],
    resolveWorkoutBaseSeconds(startIso, endIso),
  );
  const durationMinutes = Math.max(1, Math.round(durationSeconds / 60));
  acc.workoutMinsByDate.set(date, (acc.workoutMinsByDate.get(date) ?? 0) + durationMinutes);

  const archetype = ImportPlan.inferArchetype(
    data['sport'],
    data['activity_type'] ?? data['name'],
    data['machine'],
    fondExt?.['archetype'],
  );
  const title = ImportPlan.clampTitle(
    data['name'] ?? data['activity_type'],
    'Imported ATH Workout',
  );
  const fondId = resolveFondSessionId(fondExt, recordId);

  acc.sessions.push({
    id: fondId,
    athRecordId: recordId,
    date,
    archetype,
    title,
    durationMinutes,
    shortened: fondExt?.['shortened'] === true,
    completedAt: endIso || `${date}T12:00:00.000Z`,
    planJson: ImportPlan.buildPlayablePlanEnvelope({
      id: fondId,
      title,
      archetype,
      durationMinutes,
    }),
  });
}

function estimatePlannedBlocksSeconds(rawBlocks: ReadonlyArray<unknown>): number {
  let totalSeconds = 0;
  for (const block of rawBlocks) {
    if (!ImportPlan.isPlainRecord(block)) {
      totalSeconds += 360;
    } else if (typeof block['planned_duration_s'] === 'number' && block['planned_duration_s'] > 0) {
      totalSeconds += block['planned_duration_s'];
    } else if (typeof block['time_cap_s'] === 'number' && block['time_cap_s'] > 0) {
      totalSeconds += block['time_cap_s'];
    } else {
      totalSeconds += 360;
    }
  }
  return totalSeconds;
}

function ingestPlannedSession({ acc, recordId, data, extensions }: RecordIngestContext): void {
  const fondExt =
    extensions && ImportPlan.isPlainRecord(extensions['app.fond/queued-workout'])
      ? extensions['app.fond/queued-workout']
      : undefined;
  const date =
    ImportPlan.calendarDateOf(data['scheduled_date']) ??
    ImportPlan.calendarDateOf(data['scheduled_start_at']);
  if (!date || data['completion_status'] === 'cancelled') {
    return;
  }
  const rawBlocks = globalThis.Array.isArray(data['blocks']) ? data['blocks'] : [];
  const totalSeconds = estimatePlannedBlocksSeconds(rawBlocks);
  const extMinutes = fondExt?.['duration_minutes'];
  const durationMinutes =
    typeof extMinutes === 'number' && extMinutes > 0
      ? Math.round(extMinutes)
      : Math.max(10, Math.round(totalSeconds / 60));
  const archetype = ImportPlan.inferArchetype(
    data['sport'],
    data['activity_type'] ?? data['title'],
    data['machine'],
    fondExt?.['archetype'],
  );
  const title = ImportPlan.clampTitle(data['title'], 'Planned ATH Session');
  const extQueuedId = fondExt?.['fond_queued_id'];
  const fondId =
    typeof extQueuedId === 'string' && extQueuedId.length > 0
      ? extQueuedId
      : `ath-plan-${recordId}`;

  acc.plannedWorkouts.push({
    id: fondId,
    athRecordId: recordId,
    date,
    archetype,
    title,
    durationMinutes,
    status: resolvePlannedStatus(data['completion_status']),
    shortened: fondExt?.['shortened'] === true,
    planJson: ImportPlan.buildPlayablePlanEnvelope({
      id: fondId,
      title,
      archetype,
      durationMinutes,
      rawBlocks,
    }),
    constraintsJson: '[]',
  });
}

function ingestPointMeasurement({ acc, data }: RecordIngestContext): void {
  const sourceId = String(data['source_id']);
  const date =
    ImportPlan.calendarDateOf(data['recorded_at']) ??
    ImportPlan.calendarDateOf(data['received_at']);
  const valObj = ImportPlan.isPlainRecord(data['value']) ? data['value'] : undefined;
  const stdVal =
    typeof valObj?.['standard_value'] === 'number' ? valObj['standard_value'] : undefined;
  if (!date || stdVal === undefined || !Number.isFinite(stdVal) || stdVal <= 0) {
    return;
  }
  const { quantity } = data;
  if (quantity === 'resting_heart_rate') {
    acc.rhrReadings.push({ date, sourceId, value: Math.round(stdVal) });
  } else if (quantity === 'hrv_rmssd') {
    acc.rmssdReadings.push({ date, sourceId, value: Math.round(stdVal) });
  } else if (quantity === 'hrv_sdnn') {
    acc.sdnnReadings.push({ date, sourceId, value: Math.round(stdVal) });
  } else if (quantity === 'body_weight') {
    const lb = valObj?.['standard_unit'] === 'lb' ? stdVal : stdVal * Blocks.LB_PER_KG;
    acc.weightByDate.set(date, Math.round(lb * 10) / 10);
  } else if (quantity === 'body_fat_percentage') {
    acc.bodyFatByDate.set(date, Math.round(stdVal * 10) / 10);
  } else if (quantity === 'vo2_max') {
    acc.vo2ByDate.set(date, Math.round(stdVal * 10) / 10);
  }
}

function ingestSleepSession({ acc, data }: RecordIngestContext): void {
  const date =
    ImportPlan.calendarDateOf(data['end_at']) ?? ImportPlan.calendarDateOf(data['start_at']);
  if (!date) {
    return;
  }
  let asleepSec = typeof data['asleep_seconds'] === 'number' ? data['asleep_seconds'] : undefined;
  if (asleepSec === undefined) {
    const sMs = Date.parse(typeof data['start_at'] === 'string' ? data['start_at'] : '');
    const eMs = Date.parse(typeof data['end_at'] === 'string' ? data['end_at'] : '');
    if (Number.isFinite(sMs) && Number.isFinite(eMs) && eMs > sMs) {
      asleepSec = (eMs - sMs) / 1000;
    }
  }
  if (asleepSec !== undefined && asleepSec > 0) {
    acc.sleepByDate.set(
      date,
      Math.max(acc.sleepByDate.get(date) ?? 0, Math.round((asleepSec / 3600) * 10) / 10),
    );
  }
}

function ingestProviderSummary({ acc, data }: RecordIngestContext): void {
  const date =
    ImportPlan.calendarDateOf(data['recorded_at']) ??
    ImportPlan.calendarDateOf(data['received_at']);
  const valObj = ImportPlan.isPlainRecord(data['value']) ? data['value'] : undefined;
  const stdVal =
    typeof valObj?.['standard_value'] === 'number' ? valObj['standard_value'] : undefined;
  if (!date || stdVal === undefined || !Number.isFinite(stdVal) || stdVal <= 0) {
    return;
  }
  const { summary_type: sumType } = data;
  if (sumType === 'steps' || sumType === 'step_count') {
    acc.stepsByDate.set(date, Math.max(acc.stepsByDate.get(date) ?? 0, Math.round(stdVal)));
  } else if (sumType === 'active_energy' || sumType === 'active_calories') {
    acc.kcalByDate.set(date, Math.max(acc.kcalByDate.get(date) ?? 0, Math.round(stdVal)));
  }
}

function ingestAthleteReport({ acc, item, data }: RecordIngestContext): void {
  const date =
    ImportPlan.calendarDateOf(data['reported_at']) ?? ImportPlan.calendarDateOf(item['created_at']);
  const rawNote = data['note'];
  const note = typeof rawNote === 'string' ? rawNote.trim() : '';
  if (date && note.length > 0) {
    acc.reportNotes.push({ date, note });
  }
}

const RECORD_INGESTORS: Readonly<globalThis.Record<string, (ctx: RecordIngestContext) => void>> = {
  athlete_profile: ingestAthleteProfile,
  intensity_reference: ingestIntensityReference,
  workout_session: ingestWorkoutSession,
  planned_session: ingestPlannedSession,
  point_measurement: ingestPointMeasurement,
  sleep_session: ingestSleepSession,
  provider_summary: ingestProviderSummary,
  athlete_report: ingestAthleteReport,
};

export function ingestAthRecord(
  acc: AthImportAccumulator,
  recordId: string,
  recordType: string,
  item: globalThis.Record<string, unknown>,
  data: globalThis.Record<string, unknown>,
  extensions: globalThis.Record<string, unknown> | undefined,
): void {
  const handler = RECORD_INGESTORS[recordType];
  if (handler !== undefined) {
    handler({ acc, recordId, item, data, extensions });
  }
}
