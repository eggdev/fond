import type {
  BasePoses,
  MotionClip,
  MotionFile,
  RideInput,
  StepMode,
  StepSide,
} from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import * as MannequinBreath from '@repo/workout/ui/mannequin-breath';
import * as MannequinCanvas from '@repo/workout/ui/mannequin-canvas';
import * as MannequinClips from '@repo/workout/ui/mannequin-clips';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as FigureRender from '@repo/workout/ui/mannequin-figure-render';
import type * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Schema } from 'effect';

const EMPTY_BASE_POSES: BasePoses = {};

export const ClipSpecFields = {
  motionId: Schema.String,
  mode: Schema.Literals(['reps', 'pulse', 'hold', 'flow']),
  side: Schema.Literals(['both', 'alternating', 'left', 'right']),
  durationS: Schema.Number,
  isRide: Schema.Boolean,
  rideType: Schema.String,
  ridePosition: Schema.String,
  rideCadenceLo: Schema.Number,
  rideCadenceHi: Schema.Number,
  rideEffort: Schema.String,
};

export type ClipSpec = {
  readonly motionId: string;
  readonly mode: StepMode;
  readonly side: StepSide;
  readonly durationS: number;
  readonly isRide: boolean;
  readonly rideType: string;
  readonly ridePosition: string;
  readonly rideCadenceLo: number;
  readonly rideCadenceHi: number;
  readonly rideEffort: string;
};

export type CachedWebClip = {
  readonly clip: MotionClip;
  readonly framing: ClipFraming;
  readonly meta: MannequinBreath.ClipCoachingMeta;
};

export const webClipCache = new Map<string, CachedWebClip>();

function cacheWebClip(
  key: string,
  clip: MotionClip,
  isRide: boolean,
  motionId: string,
): CachedWebClip {
  if (webClipCache.size > 48) {
    const oldest = webClipCache.keys().next().value;
    if (oldest !== undefined) {
      webClipCache.delete(oldest);
    }
  }
  const entry: CachedWebClip = {
    clip,
    framing: FigureRender.computeClipFraming(clip),
    meta: MannequinBreath.analyzeClipCoaching(clip, { isRide, motionId }),
  };
  webClipCache.set(key, entry);
  return entry;
}

export function clipKeyOf(args: ClipSpec): string {
  return args.isRide
    ? `ride:${args.rideType}:${args.ridePosition}:${args.rideCadenceLo}:${args.rideCadenceHi}:${args.rideEffort}`
    : `motion:${args.motionId}:${args.mode}:${args.side}:${args.durationS}`;
}

export function resolveClip(
  api: typeof WorkoutApi.WorkoutApi.Service,
  args: ClipSpec,
): Effect.Effect<CachedWebClip | null> {
  const key = clipKeyOf(args);
  const existing = webClipCache.get(key);
  if (existing !== undefined) {
    return Effect.succeed(existing);
  }
  if (args.isRide) {
    const ride: RideInput = {
      type: args.rideType || 'flat',
      position: args.ridePosition || 'seated',
      cadence_rpm: [args.rideCadenceLo || 80, args.rideCadenceHi || 90],
      effort: args.rideEffort || 'moderate',
    };
    const rideMotion: MotionFile = {
      exercise_id: 'peloton-ride',
      cycle_s: 1,
      loop: 'cycle',
      generator: 'ride',
      camera: 'three_quarter',
    };
    return Effect.succeed(
      cacheWebClip(
        key,
        MannequinClips.createClip(rideMotion, EMPTY_BASE_POSES, { ride }),
        true,
        'peloton-ride',
      ),
    );
  }
  if (!args.motionId) {
    return Effect.succeed(null);
  }
  return Effect.gen(function* () {
    const [basePoses, motion] = yield* Effect.all(
      [api.getBasePoses(), api.getMotion(args.motionId)],
      { concurrency: 'unbounded' },
    );
    if (!basePoses || !motion) {
      return null;
    }
    return cacheWebClip(
      key,
      MannequinClips.createClip(motion, basePoses, {
        mode: args.mode,
        side: args.side,
        durationS: args.durationS > 0 ? args.durationS : null,
      }),
      false,
      args.motionId,
    );
  });
}

export function detectDarkDocument(doc: Document): boolean {
  const root = doc.documentElement;
  if (root.classList.contains('light') || root.dataset['theme'] === 'light') {
    return false;
  }
  if (root.classList.contains('dark') || root.dataset['theme'] === 'dark') {
    return true;
  }
  return true;
}

export function paint2DFallback(
  node: HTMLCanvasElement,
  ctx2D: CanvasRenderingContext2D,
  clip: MotionClip,
  framing: ClipFraming | null,
  seconds: number,
  yaw: number,
  width: number,
  height: number,
  dpr: number,
): void {
  const pixelW = Math.round(width * dpr);
  const pixelH = Math.round(height * dpr);
  if (node.width !== pixelW || node.height !== pixelH) {
    node.width = pixelW;
    node.height = pixelH;
  }
  ctx2D.save();
  ctx2D.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx2D.clearRect(0, 0, width, height);
  const frame = FigureRender.buildMannequinFrame({
    pose: clip.poseAt(seconds),
    yaw,
    scene: clip.sceneAt(seconds),
    framing: framing ?? undefined,
    width,
    height,
    palette: FigureGeometry.DEFAULT_DARK_PALETTE,
    showFloor: true,
  });
  MannequinCanvas.paintFrameToCanvas2D(ctx2D, frame);
  ctx2D.restore();
}
