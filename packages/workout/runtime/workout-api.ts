import type { BasePoses, MotionFile } from '@repo/workout/types/mannequin-core';
import * as WorkoutTypes from '@repo/workout/types/workout';
import * as Api from '@repo/workout/ui/workout-api';
import { Effect, Layer, Option, Schema } from 'effect';

const SwapSummarySchema = Schema.Struct({
  originalExerciseId: Schema.String,
  replacementExerciseId: Schema.NullOr(Schema.String),
  reason: Schema.String,
});

const GenerateOkSchema = Schema.Struct({
  plan: WorkoutTypes.SessionPlanSchema,
  steps: Schema.Array(WorkoutTypes.PlaybackStepSchema),
  swaps: Schema.optional(Schema.Array(SwapSummarySchema)),
  warnings: Schema.optional(Schema.Array(Schema.String)),
});

const ErrorBodySchema = Schema.Struct({
  error: Schema.optional(Schema.String),
  message: Schema.optional(Schema.String),
});

const decodeGenerateOk = Schema.decodeUnknownOption(GenerateOkSchema);
const decodeErrorBody = Schema.decodeUnknownOption(ErrorBodySchema);

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null && !globalThis.Array.isArray(value);
}

function isBasePoses(value: unknown): value is BasePoses {
  return isRecord(value);
}

function isMotionFile(value: unknown): value is MotionFile {
  return (
    isRecord(value) &&
    typeof value['exercise_id'] === 'string' &&
    typeof value['cycle_s'] === 'number' &&
    typeof value['loop'] === 'string'
  );
}

function urlFor(baseOrigin: string | undefined, routePath: string): string {
  if (!baseOrigin) {
    return routePath;
  }
  const clean = baseOrigin.endsWith('/') ? baseOrigin.slice(0, -1) : baseOrigin;
  return `${clean}${routePath}`;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

type AuthHeadersProvider = () => Readonly<globalThis.Record<string, string>>;

async function postWorkout(
  url: string,
  payload: unknown,
  fallbackMessage: string,
  getHeaders?: AuthHeadersProvider,
): Promise<Api.WorkoutGenerateResponse> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...getHeaders?.() },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    const raw = await readJson(response);
    if (!response.ok) {
      const parsedErr = decodeErrorBody(raw);
      const detail = Option.isSome(parsedErr)
        ? (parsedErr.value.message ?? parsedErr.value.error)
        : undefined;
      return { ok: false, message: detail ?? fallbackMessage };
    }
    const parsed = decodeGenerateOk(raw);
    if (Option.isNone(parsed)) {
      return { ok: false, message: fallbackMessage };
    }
    return {
      ok: true,
      plan: parsed.value.plan,
      steps: parsed.value.steps,
      swaps: parsed.value.swaps ?? [],
      warnings: parsed.value.warnings ?? [],
    };
  } catch {
    return { ok: false, message: fallbackMessage };
  }
}

let cachedBasePoses: BasePoses | null = null;
let inFlightBasePoses: Promise<BasePoses | null> | null = null;
const cachedMotions = new Map<string, MotionFile>();
const inFlightMotions = new Map<string, Promise<MotionFile | null>>();

function fetchBasePoses(url: string, getHeaders?: AuthHeadersProvider): Promise<BasePoses | null> {
  if (cachedBasePoses !== null) {
    return Promise.resolve(cachedBasePoses);
  }
  if (inFlightBasePoses !== null) {
    return inFlightBasePoses;
  }
  inFlightBasePoses = (async () => {
    try {
      const response = await fetch(url, {
        credentials: 'include',
        headers: getHeaders?.() ?? {},
      });
      if (!response.ok) {
        return null;
      }
      const raw = await readJson(response);
      const poses = isRecord(raw) && isBasePoses(raw['poses']) ? raw['poses'] : raw;
      if (isBasePoses(poses)) {
        cachedBasePoses = poses;
        return poses;
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlightBasePoses = null;
    }
  })();
  return inFlightBasePoses;
}

function fetchMotion(
  url: string,
  motionId: string,
  getHeaders?: AuthHeadersProvider,
): Promise<MotionFile | null> {
  const cached = cachedMotions.get(motionId);
  if (cached !== undefined) {
    return Promise.resolve(cached);
  }
  const existing = inFlightMotions.get(motionId);
  if (existing !== undefined) {
    return existing;
  }
  const pending = (async () => {
    try {
      const response = await fetch(url, {
        credentials: 'include',
        headers: getHeaders?.() ?? {},
      });
      if (!response.ok) {
        return null;
      }
      const raw = await readJson(response);
      if (!isMotionFile(raw)) {
        return null;
      }
      cachedMotions.set(motionId, raw);
      return raw;
    } catch {
      return null;
    } finally {
      inFlightMotions.delete(motionId);
    }
  })();
  inFlightMotions.set(motionId, pending);
  return pending;
}

/** Browser/native HTTP implementation of `WorkoutApi` backed by `/api/workout/*`. */
export function WorkoutApiWeb(origin?: string, getHeaders?: AuthHeadersProvider) {
  return Layer.succeed(Api.WorkoutApi)({
    available: true,
    generate: (input) =>
      Effect.promise(() =>
        postWorkout(
          urlFor(origin, '/api/workout/generate'),
          input,
          'Could not generate today’s workout. Check your connection and try again.',
          getHeaders,
        ),
      ),
    adjust: (input) =>
      Effect.promise(() =>
        postWorkout(
          urlFor(origin, '/api/workout/adjust'),
          input,
          'Could not adjust today’s workout. Check your connection and try again.',
          getHeaders,
        ),
      ),
    getBasePoses: () =>
      Effect.promise(() => fetchBasePoses(urlFor(origin, '/api/workout/base-poses'), getHeaders)),
    getMotion: (motionId) =>
      Effect.promise(() =>
        fetchMotion(
          urlFor(origin, `/api/workout/motion/${encodeURIComponent(motionId)}`),
          motionId,
          getHeaders,
        ),
      ),
  });
}
