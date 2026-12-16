import type {
  HouseholdEquipmentRecord,
  QueuedWorkout,
  StreakLedgerRecord,
} from '@repo/workout/contract/workout';
import * as StreakMath from '@repo/workout/types/streak-math';
import type {
  BlockKind,
  HouseholdEquipment,
  PlaybackStep,
  SessionPlan,
  WorkoutArchetype,
} from '@repo/workout/types/workout';
import * as WorkoutTypes from '@repo/workout/types/workout';
import { Option, Schema } from 'effect';

export type GearCatalogItem = {
  readonly item: string;
  readonly label: string;
  readonly defaultCount: number;
  readonly defaultWeightsLb: ReadonlyArray<number>;
  readonly defaultNote: string;
};

export const GEAR_CATALOG: ReadonlyArray<GearCatalogItem> = [
  {
    item: 'dumbbell',
    label: 'Dumbbells',
    defaultCount: 2,
    defaultWeightsLb: [10, 15, 20, 25, 35],
    defaultNote: 'Adjustable pair',
  },
  {
    item: 'kettlebell',
    label: 'Kettlebells',
    defaultCount: 1,
    defaultWeightsLb: [25, 35],
    defaultNote: 'Cast iron bell',
  },
  {
    item: 'band',
    label: 'Resistance bands',
    defaultCount: 2,
    defaultWeightsLb: [],
    defaultNote: 'Light and medium loops',
  },
  {
    item: 'wall',
    label: 'Wall space',
    defaultCount: 1,
    defaultWeightsLb: [],
    defaultNote: 'Open wall for mobility and holds',
  },
  {
    item: 'bike_erg',
    label: 'Peloton Bike',
    defaultCount: 1,
    defaultWeightsLb: [],
    defaultNote: 'Synced cadence and resistance targets',
  },
];

export const QUICK_ADJUSTMENTS: ReadonlyArray<{
  readonly label: string;
  readonly prompt: string;
}> = [
  { label: 'Sore calf', prompt: 'My calf is sore' },
  { label: 'Low energy 15m', prompt: 'Low energy 15 min' },
  { label: 'No jumping', prompt: 'No jumping' },
  { label: 'Dumbbells only', prompt: 'Only dumbbells' },
];

export const DEFAULT_HOUSEHOLD_EQUIPMENT: HouseholdEquipment = Object.fromEntries(
  GEAR_CATALOG.map((entry) => [
    entry.item,
    {
      count: entry.defaultCount,
      ...(entry.defaultWeightsLb.length > 0 ? { weightsLb: [...entry.defaultWeightsLb] } : {}),
      note: entry.defaultNote,
    },
  ]),
);

const StoredPlanEnvelopeSchema = Schema.Struct({
  plan: WorkoutTypes.SessionPlanSchema,
  steps: Schema.Array(WorkoutTypes.PlaybackStepSchema),
});

export type StoredPlanEnvelope = typeof StoredPlanEnvelopeSchema.Type;

const decodeEnvelopeSync = Schema.decodeUnknownOption(StoredPlanEnvelopeSchema);
const decodePlanOnlySync = Schema.decodeUnknownOption(WorkoutTypes.SessionPlanSchema);

export function encodePlanEnvelope(plan: SessionPlan, steps: ReadonlyArray<PlaybackStep>): string {
  return JSON.stringify({ plan, steps });
}

export function decodePlanEnvelope(planJson: string): StoredPlanEnvelope | null {
  try {
    const parsed: unknown = JSON.parse(planJson);
    const full = decodeEnvelopeSync(parsed);
    if (Option.isSome(full)) {
      return full.value;
    }
    const planOnly = decodePlanOnlySync(parsed);
    if (Option.isSome(planOnly)) {
      return { plan: planOnly.value, steps: [] };
    }
    return null;
  } catch {
    return null;
  }
}

export function parseWeightsJson(weightsJson: string): ReadonlyArray<number> {
  try {
    const parsed: unknown = JSON.parse(weightsJson);
    if (!globalThis.Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((value): value is number => typeof value === 'number' && value > 0);
  } catch {
    return [];
  }
}

export function equipmentFromRecords(
  records: ReadonlyArray<HouseholdEquipmentRecord>,
): HouseholdEquipment {
  if (records.length === 0) {
    return DEFAULT_HOUSEHOLD_EQUIPMENT;
  }
  const map: globalThis.Record<string, { count: number; weightsLb?: number[]; note?: string }> = {};
  for (const record of records) {
    const weights = parseWeightsJson(record.weightsJson);
    map[record.item] = {
      count: Math.max(0, record.count),
      ...(weights.length > 0 ? { weightsLb: [...weights] } : {}),
      ...(record.note.trim().length > 0 ? { note: record.note.trim() } : {}),
    };
  }
  return map;
}

export function summarizeEquipment(records: ReadonlyArray<HouseholdEquipmentRecord>): string {
  const equipment = equipmentFromRecords(records);
  const active = GEAR_CATALOG.filter((entry) => (equipment[entry.item]?.count ?? 0) > 0).map(
    (entry) => entry.label,
  );
  return active.length > 0 ? active.join(' · ') : 'Bodyweight only';
}

const LOW_ENERGY_SHORTEN_RE =
  /\b(low\s+energy|tired|exhausted|wiped|beat|gentle|easy\s+day|recovery\s+day|take\s+it\s+easy|not\s+feeling\s+it|burned\s+out|burnt\s+out|shorten)\b/iu;

export function requestsLowEnergyShorten(constraintText: string): boolean {
  return LOW_ENERGY_SHORTEN_RE.test(constraintText.trim());
}

export function parseActorUserId(actorKey: string): string {
  if (!actorKey) {
    return 'local-athlete';
  }
  try {
    const parsed: unknown = JSON.parse(actorKey);
    if (globalThis.Array.isArray(parsed) && typeof parsed[1] === 'string' && parsed[1].length > 0) {
      return parsed[1];
    }
  } catch {
    // Fall back to local actor ID when no authenticated actor is present.
  }
  return 'local-athlete';
}

export function dateKeyFromMillis(ms: number): string {
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function weekdayFromDateKey(dateKey: string): number {
  const parts = dateKey.split('-').map(Number);
  const year = parts[0] ?? 2026;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function parseScheduledWeekdays(json: string | undefined): ReadonlyArray<number> {
  try {
    const parsed: unknown = JSON.parse(json ?? StreakMath.DEFAULT_SCHEDULED_WEEKDAYS_JSON);
    if (!globalThis.Array.isArray(parsed)) {
      return [1, 3, 5];
    }
    const nums = parsed.filter(
      (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 6,
    );
    return nums.length > 0 ? nums : [1, 3, 5];
  } catch {
    return [1, 3, 5];
  }
}

export function isScheduledDate(
  dateKey: string,
  streak: StreakLedgerRecord | null | undefined,
): boolean {
  const weekday = weekdayFromDateKey(dateKey);
  return parseScheduledWeekdays(streak?.scheduledWeekdaysJson).includes(weekday);
}

export function streakProgress(streak: StreakLedgerRecord | null | undefined) {
  const consecutive = streak?.consecutiveScheduledCount ?? 0;
  const tokens = streak?.earnedShortenTokens ?? 0;
  const totalCompleted = streak?.totalCompleted ?? 0;
  const towardNext = consecutive % StreakMath.WORKOUTS_PER_TOKEN;
  return {
    consecutive,
    tokens,
    maxTokens: StreakMath.MAX_EARNED_SHORTEN_TOKENS,
    towardNext,
    perToken: StreakMath.WORKOUTS_PER_TOKEN,
    totalCompleted,
    scheduledWeekdays: parseScheduledWeekdays(streak?.scheduledWeekdaysJson),
  };
}

export function formatDurationSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const PHASE_LABELS: Readonly<globalThis.Record<BlockKind, string>> = {
  warm_up: 'Warmup',
  flow: 'Mobility flow',
  circuit: 'Circuit',
  strength_sets: 'Strength',
  conditioning: 'Conditioning',
  hold_sequence: 'Holds',
  cool_down: 'Cooldown',
  ride: 'Peloton ride',
};

export function formatPhaseLabel(kind: BlockKind): string {
  return PHASE_LABELS[kind];
}

const ARCHETYPE_LABELS: Readonly<globalThis.Record<WorkoutArchetype, string>> = {
  lower_strength: 'Lower body strength',
  upper_push_pull: 'Upper push & pull',
  flow_mobility: 'Flow & mobility',
  posterior_conditioning: 'Posterior & conditioning',
  peloton_ride: 'Peloton ride',
};

export function formatArchetypeLabel(archetype: WorkoutArchetype): string {
  return ARCHETYPE_LABELS[archetype];
}

export function formatStepTarget(step: PlaybackStep): string {
  if (step.rideTarget) {
    const [cadLo, cadHi] = step.rideTarget.cadenceRpm;
    const [resLo, resHi] = step.rideTarget.resistance;
    return `${cadLo}–${cadHi} RPM · Res ${resLo}–${resHi} · ${step.rideTarget.position}`;
  }
  if (step.stepKind === 'rest') {
    return `${Math.round(step.plannedSeconds)}s rest`;
  }
  const parts: string[] = [];
  if (step.targetReps === undefined) {
    parts.push(`${Math.round(step.plannedSeconds)}s`);
  } else {
    parts.push(`${step.targetReps} reps`);
  }
  if (step.side === 'left') {
    parts.push('Left side');
  } else if (step.side === 'right') {
    parts.push('Right side');
  } else if (step.side === 'alternating') {
    parts.push('Alternating');
  }
  if (step.set !== undefined && step.totalSets !== undefined) {
    parts.push(`Set ${step.set}/${step.totalSets}`);
  } else if (step.round !== undefined && step.totalRounds !== undefined) {
    parts.push(`Round ${step.round}/${step.totalRounds}`);
  }
  return parts.join(' · ');
}

export function selectTodayWorkout(
  queuedWorkouts: ReadonlyArray<QueuedWorkout>,
  todayDate: string,
): QueuedWorkout | null {
  const exact = queuedWorkouts.find((item) => item.date === todayDate);
  if (exact) {
    return exact;
  }
  return queuedWorkouts.find((item) => item.status !== 'completed') ?? queuedWorkouts[0] ?? null;
}

export function parseConstraintsList(json: string): ReadonlyArray<string> {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!globalThis.Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return [];
  }
}

export type ExerciseBlockGroup = {
  readonly blockId: string;
  readonly blockTitle: string;
  readonly blockKind: BlockKind;
  readonly steps: ReadonlyArray<PlaybackStep>;
};

export function groupStepsByBlock(
  steps: ReadonlyArray<PlaybackStep>,
): ReadonlyArray<ExerciseBlockGroup> {
  const groups: {
    blockId: string;
    blockTitle: string;
    blockKind: BlockKind;
    steps: PlaybackStep[];
  }[] = [];
  for (const step of steps) {
    const last = groups.at(-1);
    if (last && last.blockId === step.blockId) {
      last.steps.push(step);
    } else {
      groups.push({
        blockId: step.blockId,
        blockTitle: step.blockTitle,
        blockKind: step.blockKind,
        steps: [step],
      });
    }
  }
  return groups;
}
