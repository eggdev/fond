import * as Routes from '@repo/sync/service/routes';
import * as Contract from '@repo/workout/contract/workout';
import * as FitnessFiles from '@repo/workout/runtime/fitness-files.server';
import * as Adjust from '@repo/workout/service/adjust';
import * as AdjustParse from '@repo/workout/service/adjust-parse';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import * as LibraryParse from '@repo/workout/service/library-parse';
import * as Planner from '@repo/workout/service/planner';
import * as Playback from '@repo/workout/service/playback';
import * as HeartRateTypes from '@repo/workout/types/heart-rate';
import type { HeartRateProfileInput, RecentVitalDay } from '@repo/workout/types/heart-rate';
import * as WorkoutTypes from '@repo/workout/types/workout';
import type {
  HouseholdEquipment,
  RideClassStyle,
  WorkoutArchetype,
} from '@repo/workout/types/workout';
import { Array, Effect, Schema } from 'effect';
import { HttpServerResponse } from 'effect/http';

const isArchetype = Schema.is(WorkoutTypes.WorkoutArchetypeSchema);
const isRideStyle = Schema.is(WorkoutTypes.RideClassStyleSchema);
const isHrProfile = Schema.is(HeartRateTypes.HeartRateProfileInputSchema);
const isVitalDay = Schema.is(HeartRateTypes.RecentVitalDaySchema);
const decodeSessionPlan = Schema.decodeUnknownEffect(WorkoutTypes.SessionPlanSchema);

function jsonResponse(body: unknown, status = 200) {
  return HttpServerResponse.jsonUnsafe(body, { status });
}

function seedFromDateString(
  dateStr: string | null | undefined,
  explicitSeed?: number | null,
): number {
  if (typeof explicitSeed === 'number' && Number.isFinite(explicitSeed)) {
    return Math.max(1, Math.round(Math.abs(explicitSeed)));
  }
  if (!dateStr) {
    return 1;
  }
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = Math.trunc(Math.imul(hash, 31) + (dateStr.codePointAt(i) ?? 0));
  }
  return Math.max(1, Math.abs(hash));
}

function extractRecentArchetypes(
  recentSessions: ReadonlyArray<unknown> | null | undefined,
): WorkoutArchetype[] {
  if (!recentSessions) {
    return [];
  }
  const out: WorkoutArchetype[] = [];
  for (const item of recentSessions) {
    if (typeof item === 'string' && isArchetype(item)) {
      out.push(item);
    } else if (LibraryParse.isRecord(item) && isArchetype(item['archetype'])) {
      out.push(item['archetype']);
    }
  }
  return out;
}

function extractRecentExerciseIds(
  recentSessions: ReadonlyArray<unknown> | null | undefined,
): string[] {
  if (!recentSessions) {
    return [];
  }
  const ids: string[] = [];
  for (const item of recentSessions) {
    if (!LibraryParse.isRecord(item)) {
      continue;
    }
    const rawIds = item['exerciseIds'];
    if (globalThis.Array.isArray(rawIds)) {
      for (const id of rawIds) {
        if (typeof id === 'string') {
          ids.push(id);
        }
      }
    }
  }
  return ids;
}

function resolveEquipment(
  provided: Readonly<globalThis.Record<string, unknown>> | null | undefined,
  fallback: HouseholdEquipment,
): HouseholdEquipment {
  if (!provided) {
    return fallback;
  }
  const parsed = LibraryParse.parseHouseholdEquipmentDocument(provided);
  return Array.isReadonlyArrayNonEmpty(Object.keys(parsed)) ? parsed : fallback;
}

function extractMotionSlug(url: string): string {
  const pathOnly = (url.split('?')[0] ?? '').replace(/\/+$/u, '');
  const prefix = '/api/workout/motion/';
  const idx = pathOnly.indexOf(prefix);
  if (idx === -1) {
    return '';
  }
  const rawSegment = pathOnly.slice(idx + prefix.length);
  try {
    return decodeURIComponent(rawSegment);
  } catch {
    return '';
  }
}

function extractRecentVitals(
  rawVitals: ReadonlyArray<unknown> | null | undefined,
): RecentVitalDay[] {
  if (!rawVitals) {
    return [];
  }
  const out: RecentVitalDay[] = [];
  for (const item of rawVitals) {
    if (isVitalDay(item)) {
      out.push(item);
    }
  }
  return out;
}

type RecentSessionEntry = {
  readonly archetype: WorkoutArchetype;
  readonly date?: string;
  readonly completedAt?: string;
  readonly durationMinutes?: number;
  readonly targetZone?: HeartRateTypes.HeartRateZoneNumber;
  readonly rideStyle?: RideClassStyle;
};

function extractRecentSummaries(
  recentSessions: ReadonlyArray<unknown> | null | undefined,
): RecentSessionEntry[] {
  if (!recentSessions) {
    return [];
  }
  const out: RecentSessionEntry[] = [];
  for (const item of recentSessions) {
    if (typeof item === 'string' && isArchetype(item)) {
      out.push({ archetype: item });
    } else if (LibraryParse.isRecord(item) && isArchetype(item['archetype'])) {
      const dur = item['durationMinutes'];
      const tz = item['targetZone'];
      const rs = item['rideStyle'];
      const { date, completedAt } = item;
      out.push({
        archetype: item['archetype'],
        ...(typeof date === 'string' && date.length > 0 ? { date } : {}),
        ...(typeof completedAt === 'string' && completedAt.length > 0 ? { completedAt } : {}),
        ...(typeof dur === 'number' && Number.isFinite(dur) ? { durationMinutes: dur } : {}),
        ...(tz === 1 || tz === 2 || tz === 3 || tz === 4 || tz === 5 ? { targetZone: tz } : {}),
        ...(typeof rs === 'string' && isRideStyle(rs) ? { rideStyle: rs } : {}),
      });
    }
  }
  return out;
}

type GenerateRequestBody = {
  readonly date?: string | null;
  readonly householdEquipment?: Readonly<globalThis.Record<string, unknown>> | null;
  readonly recentSessions?: ReadonlyArray<unknown> | null;
  readonly archetype?: string | null;
  readonly rideStyle?: string | null;
  readonly heartRateProfile?: Readonly<globalThis.Record<string, unknown>> | null;
  readonly recentVitals?: ReadonlyArray<unknown> | null;
  readonly minutes?: number | null;
  readonly seed?: number | null;
};

function buildGenerateOptions(body: GenerateRequestBody): Planner.GenerateSessionOptions {
  const seed = seedFromDateString(body.date, body.seed);
  const archetype =
    body.archetype !== undefined && body.archetype !== null && isArchetype(body.archetype)
      ? body.archetype
      : undefined;
  const rideStyle =
    body.rideStyle !== undefined && body.rideStyle !== null && isRideStyle(body.rideStyle)
      ? body.rideStyle
      : undefined;
  const heartRateProfile: HeartRateProfileInput | undefined =
    body.heartRateProfile !== undefined &&
    body.heartRateProfile !== null &&
    isHrProfile(body.heartRateProfile)
      ? body.heartRateProfile
      : undefined;
  const recentVitals = extractRecentVitals(body.recentVitals);
  const targetMinutes =
    typeof body.minutes === 'number' && Number.isFinite(body.minutes) ? body.minutes : undefined;

  const targetDate = typeof body.date === 'string' && body.date.length > 0 ? body.date : undefined;

  return {
    ...(targetDate === undefined ? {} : { targetDate }),
    ...(archetype === undefined ? {} : { archetype }),
    ...(rideStyle === undefined ? {} : { rideStyle }),
    ...(targetMinutes === undefined ? {} : { targetMinutes }),
    ...(heartRateProfile === undefined ? {} : { heartRateProfile }),
    ...(recentVitals.length > 0 ? { recentVitals } : {}),
    recentArchetypes: extractRecentArchetypes(body.recentSessions),
    recentSessionSummaries: extractRecentSummaries(body.recentSessions),
    recentExerciseIds: extractRecentExerciseIds(body.recentSessions),
    seed,
  };
}

export const catalogHandler = Routes.defineRoute(Contract.catalogRoute, () =>
  Effect.gen(function* () {
    const catalog = yield* FitnessFiles.loadFitnessCatalog();
    const availableExercises = LibraryFilter.filterAvailableExercises(
      catalog.library,
      catalog.defaultEquipment,
    );
    return jsonResponse({
      totalExercises: catalog.library.exercises.length,
      availableCount: availableExercises.length,
      exercises: availableExercises,
      householdEquipment: catalog.defaultEquipment,
      blockKinds: catalog.blockKinds,
      positionTransitions: catalog.positionTransitions,
    });
  }),
);

export const basePosesHandler = Routes.defineRoute(Contract.basePosesRoute, () =>
  Effect.gen(function* () {
    const catalog = yield* FitnessFiles.loadFitnessCatalog();
    return jsonResponse(catalog.basePoses);
  }),
);

export const motionHandler = Routes.defineRoute(Contract.motionRoute, (request) =>
  Effect.gen(function* () {
    const slug = extractMotionSlug(request.url);
    return yield* FitnessFiles.loadMotionById(slug).pipe(
      Effect.map((motion) => jsonResponse(motion, 200)),
      Effect.catchTag('InvalidMotionIdError', (error) =>
        Effect.succeed(jsonResponse({ error: 'invalid-motion-id', message: error.message }, 400)),
      ),
      Effect.catchTag('MotionNotFoundError', (error) =>
        Effect.succeed(jsonResponse({ error: 'motion-not-found', message: error.message }, 404)),
      ),
    );
  }),
);

export const generateHandler = Routes.defineRoute(Contract.generateRoute, (request) =>
  Effect.gen(function* () {
    const rawText = yield* request.text;
    const body = Routes.bodyOf(Contract.generateRoute, rawText);
    if (!body) {
      return jsonResponse({ error: 'invalid-body', message: 'Invalid JSON request body.' }, 400);
    }

    const catalog = yield* FitnessFiles.loadFitnessCatalog();
    const equipment = resolveEquipment(body.householdEquipment, catalog.defaultEquipment);
    const generateOptions = buildGenerateOptions(body);

    const generated = yield* Planner.generateCohesiveSession(
      catalog.library,
      equipment,
      generateOptions,
    ).pipe(
      Effect.map((plan) => ({ ok: true as const, plan })),
      Effect.catchTags({
        PlanningError: (error) => Effect.succeed({ ok: false as const, message: error.message }),
        ValidationError: (error) => Effect.succeed({ ok: false as const, message: error.message }),
      }),
    );

    if (!generated.ok) {
      return jsonResponse({ error: 'generation-failed', message: generated.message }, 422);
    }

    const constraintText = body.constraintText?.trim();
    if (constraintText) {
      const constraint = AdjustParse.parseConstraintText(constraintText);
      const adjusted = yield* Adjust.adjustSessionPlan(
        generated.plan,
        catalog.library,
        equipment,
        constraint,
      ).pipe(
        Effect.map((res) => ({ ok: true as const, res })),
        Effect.catchTag('AdjustmentError', (error) =>
          Effect.succeed({ ok: false as const, message: error.message }),
        ),
      );
      if (!adjusted.ok) {
        return jsonResponse({ error: 'adjustment-failed', message: adjusted.message }, 422);
      }
      const steps = Playback.compilePlaybackSteps(adjusted.res.plan, catalog.library);
      return jsonResponse({
        plan: adjusted.res.plan,
        steps,
        swaps: adjusted.res.swaps,
        warnings: adjusted.res.warnings,
      });
    }

    const steps = Playback.compilePlaybackSteps(generated.plan, catalog.library);
    return jsonResponse({
      plan: generated.plan,
      steps,
      swaps: [],
      warnings: [],
    });
  }),
);

export const adjustHandler = Routes.defineRoute(Contract.adjustRoute, (request) =>
  Effect.gen(function* () {
    const rawText = yield* request.text;
    const body = Routes.bodyOf(Contract.adjustRoute, rawText);
    if (!body) {
      return jsonResponse({ error: 'invalid-body', message: 'Invalid JSON request body.' }, 400);
    }

    const decodedPlan = yield* decodeSessionPlan(body.plan).pipe(
      Effect.map((plan) => ({ ok: true as const, plan })),
      Effect.catch((error) =>
        Effect.succeed({ ok: false as const, message: `Invalid session plan: ${String(error)}` }),
      ),
    );
    if (!decodedPlan.ok) {
      return jsonResponse({ error: 'invalid-plan', message: decodedPlan.message }, 400);
    }

    const catalog = yield* FitnessFiles.loadFitnessCatalog();
    const equipment = resolveEquipment(body.householdEquipment, catalog.defaultEquipment);
    const constraint = AdjustParse.parseConstraintText(body.constraintText);

    const adjusted = yield* Adjust.adjustSessionPlan(
      decodedPlan.plan,
      catalog.library,
      equipment,
      constraint,
    ).pipe(
      Effect.map((res) => ({ ok: true as const, res })),
      Effect.catchTag('AdjustmentError', (error) =>
        Effect.succeed({ ok: false as const, message: error.message }),
      ),
    );
    if (!adjusted.ok) {
      return jsonResponse({ error: 'adjustment-failed', message: adjusted.message }, 422);
    }

    const steps = Playback.compilePlaybackSteps(adjusted.res.plan, catalog.library);
    return jsonResponse({
      plan: adjusted.res.plan,
      steps,
      swaps: adjusted.res.swaps,
      warnings: adjusted.res.warnings,
    });
  }),
);

export const workoutRoutes = [
  catalogHandler,
  basePosesHandler,
  motionHandler,
  generateHandler,
  adjustHandler,
] as const;
