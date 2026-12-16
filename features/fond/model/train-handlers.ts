import type {
  FondModelType,
  WorkoutExerciseEntry,
  WorkoutRunnerState,
} from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as ProgramDetails from '@features/fond/model/program-details';
import * as TodayHandlers from '@features/fond/model/today-handlers';
import type { PersonalWorkoutSession } from '@repo/fond/contract/personal';
import * as Bridge from '@repo/fond/ui/health-bridge';
import type { WeightUnit } from '@repo/fond/ui/health-bridge';
import { Option, Schema } from 'effect';

const WEEKDAY_NAMES_FROM_MON: ReadonlyArray<string> = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

function ymdToEpochDay(ymd: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(ymd.trim());
  if (!match?.[1] || !match[2] || !match[3]) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const y = month <= 2 ? year - 1 : year;
  const m = month <= 2 ? month + 12 : month;
  return Math.floor((146_097 * (y + 4800)) / 400) + Math.floor((153 * (m - 3) + 2) / 5) + day;
}

/** Deterministic Monday-based weekday key ('monday'..'sunday') from YYYY-MM-DD. */
export function weekdayKeyForYmd(ymd: string): string {
  const epoch = ymdToEpochDay(ymd);
  if (epoch === null) {
    return 'monday';
  }
  // 1970-01-01 (Thu) in RataDie-like offset: check known anchor 2026-12-14 (Mon)
  const monAnchor = ymdToEpochDay('2026-12-14') ?? epoch;
  const idx = (((epoch - monAnchor) % 7) + 7) % 7;
  return WEEKDAY_NAMES_FROM_MON[idx] ?? 'monday';
}

export type ScheduledWeekDay = {
  readonly weekday: string;
  readonly dayId: string;
  readonly title: string;
  readonly kind: string;
  readonly optional: boolean;
  readonly detail: ProgramDetails.ProgramDayDetail;
  readonly completedSession: PersonalWorkoutSession | null;
};

export function resolveScheduledWeekDays(state: FondViewState): ReadonlyArray<ScheduledWeekDay> {
  const program = state.activeProgram;
  if (!program) {
    return [];
  }
  const userWorkouts = state.userId
    ? state.personalWorkouts.filter((w) => w.userId === state.userId && w.date >= state.weekOf)
    : [];

  return PantryState.WEEKDAY_ORDER.map((weekday) => {
    const dayKey = program.schedule[weekday] ?? 'rest';
    const programDay = dayKey === 'rest' ? undefined : program.days[dayKey];
    const title = programDay?.name ?? 'Rest & Mobility';
    const kind = programDay?.kind ?? 'recovery';
    const optional = programDay?.optional ?? dayKey === 'rest';
    const detail = ProgramDetails.resolveProgramDayDetail(dayKey);
    const completedSession =
      userWorkouts.find((w) => w.dayKey === weekday || w.dayKey === dayKey) ?? null;
    return {
      weekday,
      dayId: dayKey,
      title,
      kind,
      optional,
      detail,
      completedSession,
    };
  });
}

const LoggedExerciseSchema = Schema.Struct({
  name: Schema.String,
  sets: Schema.Array(
    Schema.Struct({
      weight: Schema.optional(Schema.Union([Schema.String, Schema.Number])),
      reps: Schema.optional(Schema.Union([Schema.String, Schema.Number])),
    }),
  ),
});
const LoggedExercisesSchema = Schema.Array(LoggedExerciseSchema);

function parseLoggedExercises(setsJson: string) {
  try {
    const raw: unknown = JSON.parse(setsJson);
    const decoded = Schema.decodeUnknownOption(LoggedExercisesSchema)(raw);
    return Option.isSome(decoded) ? decoded.value : [];
  } catch {
    return [];
  }
}

export function findPriorExerciseWeightReps(
  personalWorkouts: ReadonlyArray<PersonalWorkoutSession>,
  userId: string | null,
  exerciseName: string,
): { readonly weight: string; readonly reps: string } | null {
  const relevant = userId ? personalWorkouts.filter((w) => w.userId === userId) : personalWorkouts;
  for (const session of relevant) {
    const parsed = parseLoggedExercises(session.setsJson);
    const hit = parsed.find((entry) => entry.name === exerciseName);
    if (hit && hit.sets.length > 0) {
      const firstSet = hit.sets[0];
      return {
        weight: firstSet?.weight === undefined ? '0' : String(firstSet.weight),
        reps: firstSet?.reps === undefined ? '10' : String(firstSet.reps),
      };
    }
  }
  return null;
}

export function startWorkoutRunner(
  model: FondModelType,
  state: FondViewState,
  dayKey: string,
): WorkoutRunnerState | null {
  const weekDays = resolveScheduledWeekDays(state);
  const scheduled = weekDays.find((d) => d.weekday === dayKey) ?? weekDays[0];
  if (!scheduled || !state.activeProgram) {
    return null;
  }
  const unit: WeightUnit = model.weightUnit;
  const exercises: ReadonlyArray<WorkoutExerciseEntry> = scheduled.detail.exercises.map((ex) => {
    const prior = findPriorExerciseWeightReps(state.personalWorkouts, state.userId, ex.name);
    const baseWeight =
      ex.defaultWeightLb > 0 ? Bridge.convertWeightFromLb(ex.defaultWeightLb, unit) : 0;
    const defaultWeight = prior ? prior.weight : String(baseWeight);
    const defaultReps = prior ? prior.reps : String(ex.reps);
    const sets = globalThis.Array.from({ length: Math.max(ex.sets, 1) }, () => ({
      weight: defaultWeight,
      reps: defaultReps,
      done: false,
    }));
    return {
      name: ex.name,
      targetReps: ex.setsReps,
      restSeconds: ex.restSeconds,
      sets,
    };
  });
  return {
    programId: state.activeProgram.id,
    dayKey: scheduled.weekday,
    dayId: scheduled.dayId,
    title: scheduled.title,
    restSecondsLeft: 0,
    restRunning: false,
    exercises,
    error: null,
  };
}

export function stepWorkoutSetValue(
  runner: WorkoutRunnerState,
  exIndex: number,
  setIndex: number,
  field: 'weight' | 'reps',
  delta: number,
): WorkoutRunnerState {
  const exercises = runner.exercises.map((ex, ei) => {
    if (ei !== exIndex) {
      return ex;
    }
    const sets = ex.sets.map((s, si) => {
      if (si !== setIndex) {
        return s;
      }
      const current = Number(s[field]);
      const safe = Number.isFinite(current) ? current : 0;
      const next =
        field === 'reps'
          ? Math.max(1, Math.round(safe + delta))
          : Math.max(0, Math.round((safe + delta) * 10) / 10);
      return { ...s, [field]: String(next) };
    });
    return { ...ex, sets };
  });
  return { ...runner, exercises, error: null };
}

export function toggleWorkoutSetDone(
  runner: WorkoutRunnerState,
  exIndex: number,
  setIndex: number,
): WorkoutRunnerState {
  let becameDone = false;
  let restSeconds = runner.restSecondsLeft;
  const exercises = runner.exercises.map((ex, ei) => {
    if (ei !== exIndex) {
      return ex;
    }
    const sets = ex.sets.map((s, si) => {
      if (si !== setIndex) {
        return s;
      }
      becameDone = !s.done;
      if (becameDone) {
        ({ restSeconds } = ex);
      }
      return { ...s, done: !s.done };
    });
    return { ...ex, sets };
  });
  return {
    ...runner,
    exercises,
    restSecondsLeft: becameDone ? restSeconds : runner.restSecondsLeft,
    restRunning: becameDone ? restSeconds > 0 : runner.restRunning,
    error: null,
  };
}

export function countCompletedSets(runner: WorkoutRunnerState): {
  readonly doneSets: number;
  readonly totalSets: number;
} {
  let doneSets = 0;
  let totalSets = 0;
  for (const ex of runner.exercises) {
    for (const s of ex.sets) {
      totalSets += 1;
      if (s.done) {
        doneSets += 1;
      }
    }
  }
  return { doneSets, totalSets };
}

export function buildFinishWorkoutAction(
  model: FondModelType,
  queries: TodayHandlers.VitalsQuerySlice,
) {
  const runner = model.workoutRunner;
  if (!runner) {
    return null;
  }
  const ctx = TodayHandlers.readDayVitalsContext(model, queries);
  if (!ctx.userId) {
    return { ok: false as const, error: 'Sign in to save completed workouts privately.' };
  }
  const { doneSets } = countCompletedSets(runner);
  if (doneSets === 0) {
    return { ok: false as const, error: 'Check off at least one completed set before finishing.' };
  }
  const durationMinutes = Math.max(15, Math.round(doneSets * 2.5));
  const activeKcal = Math.round(durationMinutes * 6);
  const vitalsInput = TodayHandlers.buildPersonalVitalsPayload(ctx, {
    workoutDone: true,
    source: 'manual',
  });
  const workoutAction = {
    kind: 'finish-workout' as const,
    userId: ctx.userId,
    date: ctx.date,
    programId: runner.programId,
    dayKey: runner.dayKey,
    title: runner.title,
    durationMinutes,
    activeKcal,
    setsJson: JSON.stringify(runner.exercises),
    exportToHealth: model.healthAuthorized,
    vitals: vitalsInput,
  };
  return { ok: true as const, action: workoutAction, title: runner.title, durationMinutes };
}
