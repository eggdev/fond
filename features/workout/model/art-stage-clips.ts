import type { MotionClip, RideInput, StepMode, StepSide } from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import * as MannequinClips from '@repo/workout/ui/mannequin-clips';
import * as FigureRender from '@repo/workout/ui/mannequin-figure-render';
import type * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Schema } from 'effect';

const RideSpecSchema = Schema.NullOr(
  Schema.Struct({
    type: Schema.String,
    position: Schema.String,
    cadenceLo: Schema.Number,
    cadenceHi: Schema.Number,
    effort: Schema.String,
  }),
);

const PreloadItemSchema = Schema.Struct({
  motionId: Schema.String,
  mode: Schema.Literals(['reps', 'pulse', 'hold', 'flow']),
  side: Schema.Literals(['both', 'alternating', 'left', 'right']),
  durationS: Schema.Number,
  ride: Schema.optional(RideSpecSchema),
});

export const ArtStageMountArgs = {
  motionId: Schema.String,
  ghostMotionId: Schema.String,
  mode: Schema.Literals(['reps', 'pulse', 'hold', 'flow']),
  side: Schema.Literals(['both', 'alternating', 'left', 'right']),
  durationS: Schema.Number,
  ride: RideSpecSchema,
  variant: Schema.Literals(['sunlit', 'chrono', 'aura']),
  darkMode: Schema.Boolean,
  warmAura: Schema.Boolean,
  paused: Schema.Boolean,
  speedMultiplier: Schema.Number,
  preload: Schema.Array(PreloadItemSchema),
};

export type StageRideArg = {
  readonly type: string;
  readonly position: string;
  readonly cadenceLo: number;
  readonly cadenceHi: number;
  readonly effort: string;
} | null;

export type PreloadSpec = {
  readonly motionId: string;
  readonly mode: StepMode;
  readonly side: StepSide;
  readonly durationS: number;
  readonly ride?: StageRideArg | undefined;
};

export type CachedArtClip = {
  readonly clip: MotionClip;
  readonly framing: ClipFraming;
};

const HERO_REP_PROGRESS = 0.26;
const LIVE_START_REP_PROGRESS = 0.92;
const artClipCache = new Map<string, CachedArtClip>();

export function cacheKeyFor(
  motionId: string,
  mode: StepMode,
  side: StepSide,
  durationS: number,
  ride: StageRideArg = null,
): string {
  const rideKey =
    ride === null
      ? ''
      : `:${ride.type}:${ride.position}:${ride.cadenceLo}-${ride.cadenceHi}:${ride.effort}`;
  return `${motionId}:${mode}:${side}:${durationS}${rideKey}`;
}

export function getCachedArtClip(key: string): CachedArtClip | undefined {
  return artClipCache.get(key);
}

export function heroElapsedFor(clip: MotionClip): number {
  return StageMotion.naturalCycleSeconds(clip) * HERO_REP_PROGRESS;
}

export function liveStartElapsedFor(clip: MotionClip): number {
  return StageMotion.naturalCycleSeconds(clip) * LIVE_START_REP_PROGRESS;
}

function toRideInput(ride: StageRideArg): RideInput | null {
  if (ride === null) {
    return null;
  }
  return {
    type: ride.type,
    position: ride.position,
    cadence_rpm: [ride.cadenceLo, ride.cadenceHi],
    effort: ride.effort,
  };
}

export function loadArtClip(
  api: typeof WorkoutApi.WorkoutApi.Service,
  motionId: string,
  mode: StepMode,
  side: StepSide,
  durationS: number,
  ride: StageRideArg = null,
): Effect.Effect<CachedArtClip | null> {
  if (!motionId) {
    return Effect.succeed(null);
  }
  const key = cacheKeyFor(motionId, mode, side, durationS, ride);
  const existing = artClipCache.get(key);
  if (existing !== undefined) {
    return Effect.succeed(existing);
  }
  return Effect.gen(function* () {
    const [basePoses, motion] = yield* Effect.all([api.getBasePoses(), api.getMotion(motionId)], {
      concurrency: 'unbounded',
    });
    if (!basePoses || !motion) {
      return null;
    }
    const clip = MannequinClips.createClip(motion, basePoses, {
      mode,
      side,
      durationS: durationS > 0 ? durationS : null,
      ride: toRideInput(ride),
    });
    const entry: CachedArtClip = {
      clip,
      framing: FigureRender.computeClipFraming(clip),
    };
    artClipCache.set(key, entry);
    return entry;
  });
}

export function preloadSpecs(
  api: typeof WorkoutApi.WorkoutApi.Service,
  specs: ReadonlyArray<PreloadSpec>,
): Effect.Effect<void> {
  return Effect.forEach(
    specs.filter(
      (s) =>
        !artClipCache.has(cacheKeyFor(s.motionId, s.mode, s.side, s.durationS, s.ride ?? null)),
    ),
    (s) => loadArtClip(api, s.motionId, s.mode, s.side, s.durationS, s.ride ?? null),
    { concurrency: 3 },
  ).pipe(Effect.asVoid);
}
