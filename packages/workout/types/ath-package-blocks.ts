import type { QueuedWorkout, WorkoutSession } from '@repo/workout/contract/workout';
import type { HeartRateProfile } from '@repo/workout/types/heart-rate';
import * as WorkoutTypes from '@repo/workout/types/workout';
import type { PlanBlock, SessionPlan } from '@repo/workout/types/workout';
import type { HealthDaySummary, WeightUnit } from '@repo/workout/ui/health-bridge';
import { Option, Schema } from 'effect';

export const ATH_FORMAT_VERSION = '3.2.0';
export const FOND_TOOL_VERSION = '2.3.0';
export const LB_PER_KG = 2.20462;

export type AthRecordType =
  | 'athlete_profile'
  | 'source'
  | 'source_device'
  | 'point_measurement'
  | 'measurement_sample'
  | 'sleep_session'
  | 'workout_session'
  | 'benchmark_result'
  | 'provider_summary'
  | 'provider_score'
  | 'athlete_report'
  | 'nutrition_entry'
  | 'attachment'
  | 'benchmark_definition'
  | 'prediction'
  | 'prediction_result_link'
  | 'prediction_grade'
  | 'prediction_error_analysis'
  | 'training_plan'
  | 'planned_session'
  | 'coaching_note'
  | 'saved_training_review'
  | 'goal'
  | 'nutrition_model_interpretation'
  | 'intensity_reference'
  | 'event'
  | 'approval'
  | 'calculation_result'
  | 'device_recording';

export const ATH_RECORD_TYPES: ReadonlyArray<AthRecordType> = [
  'athlete_profile',
  'source',
  'source_device',
  'point_measurement',
  'measurement_sample',
  'sleep_session',
  'workout_session',
  'benchmark_result',
  'provider_summary',
  'provider_score',
  'athlete_report',
  'nutrition_entry',
  'attachment',
  'benchmark_definition',
  'prediction',
  'prediction_result_link',
  'prediction_grade',
  'prediction_error_analysis',
  'training_plan',
  'planned_session',
  'coaching_note',
  'saved_training_review',
  'goal',
  'nutrition_model_interpretation',
  'intensity_reference',
  'event',
  'approval',
  'calculation_result',
  'device_recording',
];

export type AthCurrentRecord = {
  readonly record_id: string;
  readonly created_at: string;
  readonly current_revision: number;
  readonly is_deleted: boolean;
  readonly record_type: AthRecordType;
  readonly data: globalThis.Record<string, unknown>;
  readonly extensions?: globalThis.Record<string, unknown>;
};

export type AthRecordRevision = {
  readonly record_id: string;
  readonly revision: number;
  readonly previous_revision: number | null;
  readonly became_known_at: string;
  readonly became_known_at_basis:
    | 'local_write'
    | 'provider_import'
    | 'package_restore'
    | 'package_merge';
  readonly changed_by:
    | { readonly author_type: 'athlete' }
    | {
        readonly author_type: 'tool';
        readonly tool: string;
        readonly tool_version: string;
      };
  readonly record_type: AthRecordType;
  readonly data: globalThis.Record<string, unknown>;
  readonly extensions?: globalThis.Record<string, unknown>;
};

export type AthPackageDocument = {
  readonly athleticstandard_version: string;
  readonly database_id: string;
  readonly database_revision: number;
  readonly records: ReadonlyArray<AthCurrentRecord>;
  readonly record_revisions: ReadonlyArray<AthRecordRevision>;
  readonly record_deletions: ReadonlyArray<never>;
  readonly record_erasure_markers: ReadonlyArray<never>;
  readonly record_import_keys: ReadonlyArray<never>;
  readonly measurement_series_files: ReadonlyArray<never>;
};

export type AthExportManifest = {
  readonly athleticstandard_version: string;
  readonly source_database_id: string;
  readonly database_revision: number;
  readonly exported_at: string;
  readonly files: ReadonlyArray<{
    readonly file: string;
    readonly sha256: string;
    readonly byte_count: number;
  }>;
  readonly record_counts: ReadonlyArray<{
    readonly record_type: AthRecordType;
    readonly current_record_count: number;
    readonly revision_count: number;
    readonly deletion_count: number;
    readonly import_key_count: number;
  }>;
  readonly erasure_marker_count: number;
};

export type AthExportInput = {
  readonly userId: string;
  readonly exportedAtMs: number;
  readonly todayDate: string;
  readonly weightUnit: WeightUnit;
  readonly hrProfile: HeartRateProfile;
  readonly sessions: ReadonlyArray<WorkoutSession>;
  readonly queuedWorkouts: ReadonlyArray<QueuedWorkout>;
  readonly healthDays: ReadonlyArray<HealthDaySummary>;
};

export type BuiltAthPackage = {
  readonly databaseId: string;
  readonly databaseRevision: number;
  readonly exportedAt: string;
  readonly recordCount: number;
  readonly athleteJson: AthPackageDocument;
  readonly athleteJsonText: string;
  readonly manifestJson: AthExportManifest;
  readonly manifestJsonText: string;
  readonly bundleJsonText: string;
  readonly zipFileName: string;
  readonly zipBytes: Uint8Array;
};

const decodeSessionPlanOption = Schema.decodeUnknownOption(WorkoutTypes.SessionPlanSchema);

export function isPlainObject(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null && !globalThis.Array.isArray(value);
}

export function parseTimestampMs(isoOrDate: string, fallbackMs: number): number {
  const full = Date.parse(isoOrDate);
  if (Number.isFinite(full) && full > 0) {
    return full;
  }
  if (/^\d{4}-\d{2}-\d{2}$/u.test(isoOrDate)) {
    const noonUtc = Date.parse(`${isoOrDate}T12:00:00.000Z`);
    if (Number.isFinite(noonUtc) && noonUtc > 0) {
      return noonUtc;
    }
  }
  return fallbackMs;
}

export function makeTimestampReceipt(isoUtc: string): globalThis.Record<string, string> {
  return {
    timestamp_text: isoUtc,
    utc_offset_text: 'Z',
    utc_offset_meaning: 'documented_recording_offset',
    timestamp_basis: 'source_instant',
  };
}

export function sportAndMachineForArchetype(archetype: string): {
  readonly sport: string;
  readonly machine: string;
  readonly activityType: string;
} {
  if (archetype === 'peloton_ride') {
    return { sport: 'cycling', machine: 'stationary_bike', activityType: 'Indoor Cycling' };
  }
  if (archetype === 'posterior_conditioning') {
    return { sport: 'functional_fitness', machine: 'none', activityType: 'Conditioning' };
  }
  if (archetype === 'flow_mobility' || archetype === 'pilates_core') {
    return { sport: 'other', machine: 'none', activityType: 'Mobility & Core' };
  }
  return { sport: 'strength', machine: 'none', activityType: 'Strength Training' };
}

export function estimateSessionActiveKcal(archetype: string, durationMinutes: number): number {
  if (archetype === 'peloton_ride') {
    return Math.round(durationMinutes * 9);
  }
  if (archetype === 'flow_mobility') {
    return Math.round(durationMinutes * 3.5);
  }
  return Math.round(durationMinutes * 6);
}

export function decodeSessionPlanFromEnvelope(planJson: string): SessionPlan | null {
  try {
    const parsed: unknown = JSON.parse(planJson);
    if (!isPlainObject(parsed)) {
      return null;
    }
    const candidate = isPlainObject(parsed['plan']) ? parsed['plan'] : parsed;
    const decoded = decodeSessionPlanOption(candidate);
    return Option.isSome(decoded) ? decoded.value : null;
  } catch {
    return null;
  }
}

function resolveBlockRole(kind: PlanBlock['kind']): 'warm_up' | 'cool_down' | 'work' {
  if (kind === 'warm_up') {
    return 'warm_up';
  }
  if (kind === 'cool_down') {
    return 'cool_down';
  }
  return 'work';
}

function mapConditioningBlock(
  block: Extract<PlanBlock, { readonly kind: 'conditioning' }>,
  childBlocks: ReadonlyArray<globalThis.Record<string, unknown>>,
): globalThis.Record<string, unknown> | null {
  if (block.format === 'amrap') {
    return {
      block_type: 'conditioning',
      block_role: 'work',
      title: block.title,
      group_format: 'amrap',
      time_cap_s: Math.max(60, block.durationS ?? block.timeCapS ?? 480),
      blocks: childBlocks,
    };
  }
  if (block.format === 'emom') {
    return {
      block_type: 'conditioning',
      block_role: 'work',
      title: block.title,
      group_format: 'emom',
      round_interval_s: Math.max(15, block.intervalS ?? 60),
      ...(typeof block.rounds === 'number' && block.rounds > 0
        ? { round_count: Math.round(block.rounds) }
        : {}),
      blocks: childBlocks,
    };
  }
  if (block.format === 'for_time') {
    return {
      block_type: 'conditioning',
      block_role: 'work',
      title: block.title,
      group_format: 'for_time',
      ...(typeof block.timeCapS === 'number' && block.timeCapS > 0
        ? { time_cap_s: block.timeCapS }
        : {}),
      blocks: childBlocks,
    };
  }
  return null;
}

function mapPlanItemToChildBlock(
  blockKind: PlanBlock['kind'],
  item: {
    readonly exerciseId: string;
    readonly reps?: number | undefined;
    readonly holdS?: number | undefined;
    readonly workS?: number | undefined;
    readonly distanceM?: number | undefined;
  },
): globalThis.Record<string, unknown> {
  const base: globalThis.Record<string, unknown> = {
    block_type: blockKind,
    title: item.exerciseId.replaceAll('-', ' '),
    movement: item.exerciseId.replaceAll('-', ' '),
  };
  if (typeof item.reps === 'number' && item.reps > 0) {
    base['planned_reps'] = Math.round(item.reps);
  } else if (typeof item.holdS === 'number' && item.holdS > 0) {
    base['planned_duration_s'] = item.holdS;
  } else if (typeof item.workS === 'number' && item.workS > 0) {
    base['planned_duration_s'] = item.workS;
  } else if (typeof item.distanceM === 'number' && item.distanceM > 0) {
    base['planned_distance_m'] = item.distanceM;
  }
  return base;
}

export function mapFondBlockToAthBlock(block: PlanBlock): globalThis.Record<string, unknown> {
  if (block.kind === 'ride') {
    const totalSeconds = block.segments.reduce((acc, seg) => acc + Math.max(1, seg.seconds), 0);
    return {
      block_type: 'ride',
      block_role: 'work',
      title: block.title,
      sport: 'cycling',
      machine: 'stationary_bike',
      planned_duration_s: Math.max(60, totalSeconds),
    };
  }
  const role = resolveBlockRole(block.kind);
  const childBlocks = block.items.map((item) => mapPlanItemToChildBlock(block.kind, item));

  if (block.kind === 'conditioning' && childBlocks.length > 0) {
    const mapped = mapConditioningBlock(block, childBlocks);
    if (mapped !== null) {
      return mapped;
    }
  }

  if (block.kind === 'strength_sets' && childBlocks.length > 0) {
    return {
      block_type: 'strength',
      block_role: 'work',
      title: block.title,
      group_format: 'rounds',
      round_count: Math.max(1, Math.round(block.sets)),
      blocks: childBlocks,
    };
  }

  if (block.kind === 'circuit' && childBlocks.length > 0) {
    return {
      block_type: 'circuit',
      block_role: 'work',
      title: block.title,
      group_format: 'rounds',
      round_count: Math.max(1, Math.round(block.rounds)),
      blocks: childBlocks,
    };
  }

  const warmRounds =
    block.kind === 'warm_up' && typeof block.rounds === 'number' && block.rounds > 0
      ? Math.round(block.rounds)
      : 1;
  return {
    block_type: block.kind,
    block_role: role,
    title: block.title,
    ...(childBlocks.length > 0
      ? { group_format: 'rounds', round_count: warmRounds, blocks: childBlocks }
      : { planned_duration_s: 300 }),
  };
}

export function extractConstraintNotes(constraintsJson: string): string[] {
  try {
    const parsed: unknown = JSON.parse(constraintsJson);
    if (globalThis.Array.isArray(parsed)) {
      const notes: string[] = [];
      for (const item of parsed) {
        if (typeof item === 'string' && item.trim().length > 0) {
          notes.push(item.trim());
        } else if (
          isPlainObject(item) &&
          typeof item['reason'] === 'string' &&
          item['reason'].trim().length > 0
        ) {
          notes.push(item['reason'].trim());
        }
      }
      return notes;
    }
    if (
      isPlainObject(parsed) &&
      typeof parsed['reason'] === 'string' &&
      parsed['reason'].trim().length > 0
    ) {
      return [parsed['reason'].trim()];
    }
    return [];
  } catch {
    return [];
  }
}

export function classifyReportType(note: string): 'soreness' | 'energy' | 'note' {
  const lower = note.toLowerCase();
  if (/sore|tight|ache|stiff|tender|calf|knee|shoulder|back|hamstring|quad/u.test(lower)) {
    return 'soreness';
  }
  if (/tired|energy|fatigue|exhausted|sluggish/u.test(lower)) {
    return 'energy';
  }
  return 'note';
}
