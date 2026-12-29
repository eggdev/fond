import type { MotionClip, MotionFile } from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import type { PlaybackStep } from '@repo/workout/types/workout';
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

const clipFields = {
  motionId: Schema.String,
  mode: Schema.Literals(['reps', 'pulse', 'hold', 'flow']),
  side: Schema.Literals(['both', 'alternating', 'left', 'right']),
  durationS: Schema.Number,
  ride: RideSpecSchema,
};
const ClipSpec = Schema.Struct(clipFields);
type StageClipSpec = typeof ClipSpec.Type;

export const ArtStageMountArgs = {
  ...clipFields,
  ghost: Schema.NullOr(ClipSpec),
  variant: Schema.Literals(['sunlit', 'chrono', 'aura']),
  darkMode: Schema.Boolean,
  warmAura: Schema.Boolean,
  paused: Schema.Boolean,
  speedMultiplier: Schema.Number,
  liveCadenceRpm: Schema.optional(Schema.NullOr(Schema.Number)),
  preload: Schema.Array(ClipSpec),
};

type StageRideArg = typeof RideSpecSchema.Type;

export type CachedArtClip = {
  readonly clip: MotionClip;
  readonly framing: ClipFraming;
};

const HERO_REP_PROGRESS = 0.26;
const LIVE_START_REP_PROGRESS = 0.92;
const artClipCache = new Map<string, CachedArtClip>();
const rideMotion: MotionFile = {
  exercise_id: 'peloton-ride',
  cycle_s: 1,
  loop: 'cycle',
  generator: 'ride',
  camera: 'three_quarter',
};

function stageModeFor(step: PlaybackStep): 'reps' | 'pulse' | 'hold' | 'flow' {
  if (
    step.blockKind === 'flow' ||
    step.blockKind === 'cool_down' ||
    step.blockKind === 'hold_sequence' ||
    step.blockKind === 'warm_up'
  ) {
    return 'flow';
  }
  return 'reps';
}

function stageRideFor(step: PlaybackStep): StageRideArg {
  if (step.rideTarget === undefined) {
    return null;
  }
  return {
    type: step.rideTarget.type,
    position: step.rideTarget.position,
    cadenceLo: step.rideTarget.cadenceRpm[0],
    cadenceHi: step.rideTarget.cadenceRpm[1],
    effort: step.rideTarget.effort,
  };
}

export function clipSpec(step: PlaybackStep): StageClipSpec {
  return {
    motionId: step.motionId ?? '',
    mode: stageModeFor(step),
    side: step.side ?? 'both',
    durationS: step.plannedSeconds,
    ride: stageRideFor(step),
  };
}

export function cacheKeyFor({ motionId, mode, side, durationS, ride }: StageClipSpec): string {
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
  const fraction = clip.playback === 'hold' ? 0.5 : HERO_REP_PROGRESS;
  return StageMotion.naturalCycleSeconds(clip) * fraction;
}

export function liveStartElapsedFor(clip: MotionClip): number {
  return StageMotion.naturalCycleSeconds(clip) * LIVE_START_REP_PROGRESS;
}

function cacheClip(key: string, clip: MotionClip) {
  if (artClipCache.size >= 48) {
    const oldest = artClipCache.keys().next().value;
    if (oldest !== undefined) {
      artClipCache.delete(oldest);
    }
  }
  const entry = { clip, framing: FigureRender.computeClipFraming(clip) };
  artClipCache.set(key, entry);
  return entry;
}

export function loadArtClip(
  api: typeof WorkoutApi.WorkoutApi.Service,
  spec: StageClipSpec,
): Effect.Effect<CachedArtClip | null> {
  const { motionId, mode, side, durationS, ride } = spec;
  const key = cacheKeyFor(spec);
  const existing = artClipCache.get(key);
  if (existing !== undefined) {
    return Effect.succeed(existing);
  }
  if (ride) {
    const clip = MannequinClips.createClip(
      rideMotion,
      {},
      {
        ride: {
          type: ride.type,
          position: ride.position,
          cadence_rpm: [ride.cadenceLo, ride.cadenceHi],
          effort: ride.effort,
        },
      },
    );
    return Effect.succeed(cacheClip(key, clip));
  }
  if (!motionId) {
    return Effect.succeed(null);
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
    });
    return cacheClip(key, clip);
  });
}

export function preloadSpecs(
  api: typeof WorkoutApi.WorkoutApi.Service,
  specs: ReadonlyArray<StageClipSpec>,
): Effect.Effect<void> {
  return Effect.forEach(
    specs.filter((spec) => !artClipCache.has(cacheKeyFor(spec))),
    (spec) => loadArtClip(api, spec),
    { concurrency: 3 },
  ).pipe(Effect.asVoid);
}
