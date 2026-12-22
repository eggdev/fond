import type { MotionClip, StepMode, StepSide } from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import * as MannequinClips from '@repo/workout/ui/mannequin-clips';
import * as FigureRender from '@repo/workout/ui/mannequin-figure-render';
import type * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Schema } from 'effect';

const PreloadItemSchema = Schema.Struct({
  motionId: Schema.String,
  mode: Schema.Literals(['reps', 'pulse', 'hold', 'flow']),
  side: Schema.Literals(['both', 'alternating', 'left', 'right']),
  durationS: Schema.Number,
});

export const ArtStageMountArgs = {
  motionId: Schema.String,
  ghostMotionId: Schema.String,
  mode: Schema.Literals(['reps', 'pulse', 'hold', 'flow']),
  side: Schema.Literals(['both', 'alternating', 'left', 'right']),
  durationS: Schema.Number,
  variant: Schema.Literals(['sunlit', 'chrono', 'aura']),
  darkMode: Schema.Boolean,
  warmAura: Schema.Boolean,
  paused: Schema.Boolean,
  speedMultiplier: Schema.Number,
  preload: Schema.Array(PreloadItemSchema),
};

export type PreloadSpec = {
  readonly motionId: string;
  readonly mode: StepMode;
  readonly side: StepSide;
  readonly durationS: number;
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
): string {
  return `${motionId}:${mode}:${side}:${durationS}`;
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

export function loadArtClip(
  api: typeof WorkoutApi.WorkoutApi.Service,
  motionId: string,
  mode: StepMode,
  side: StepSide,
  durationS: number,
): Effect.Effect<CachedArtClip | null> {
  if (!motionId) {
    return Effect.succeed(null);
  }
  const key = cacheKeyFor(motionId, mode, side, durationS);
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
    specs.filter((s) => !artClipCache.has(cacheKeyFor(s.motionId, s.mode, s.side, s.durationS))),
    (s) => loadArtClip(api, s.motionId, s.mode, s.side, s.durationS),
    { concurrency: 3 },
  ).pipe(Effect.asVoid);
}
