import type { Update } from '@repo/application/ui/update';
import type {
  BasePoses,
  MotionClip,
  MotionFile,
  RideInput,
  StepMode,
} from '@repo/workout/types/mannequin-core';
import type { ClipFraming, SvgPrimitive } from '@repo/workout/types/mannequin-render';
import type { PlaybackStep } from '@repo/workout/types/workout';
import * as MannequinClips from '@repo/workout/ui/mannequin-clips';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as FigureRender from '@repo/workout/ui/mannequin-figure-render';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as MannequinSvg from '@repo/workout/ui/mannequin-svg';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Match, Schema, Stream } from 'effect';
import { Command, Component, Subscription, UiSchema } from 'effect/ui';

export const STAGE_WIDTH = 320;
export const STAGE_HEIGHT = 240;
const FRAME_MS = 66;
const EMPTY_BASE_POSES: BasePoses = {};

export type StageSize = 'compact' | 'default' | 'hero' | 'fullscreen';

const ROTATE_STEP_DEG = 90;

export type MannequinPathEntry = {
  readonly d: string;
  readonly fill: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly opacity: number;
};

type StageSide = 'both' | 'alternating' | 'left' | 'right';

type CachedClip = {
  readonly clip: MotionClip;
  readonly framing: ClipFraming;
};

const clipCache = new Map<string, CachedClip>();

function cacheClip(clipKey: string, clip: MotionClip): void {
  if (clipCache.size > 48) {
    const oldest = clipCache.keys().next().value;
    if (oldest !== undefined) {
      clipCache.delete(oldest);
    }
  }
  clipCache.set(clipKey, { clip, framing: FigureRender.computeClipFraming(clip) });
}

function fmt(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

function parseMatrixEllipse(transform: string): {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
} | null {
  const match = /^matrix\(([^)]+)\)$/u.exec(transform.trim());
  if (!match?.[1]) {
    return null;
  }
  const nums = match[1]
    .trim()
    .split(/[\s,]+/u)
    .map(Number);
  if (nums.length !== 6 || nums.some((n) => !Number.isFinite(n))) {
    return null;
  }
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = nums;
  const rx = Math.hypot(a, b);
  const ry = Math.hypot(c, d);
  if (rx <= 0.1 || ry <= 0.1) {
    return null;
  }
  return { cx: e, cy: f, rx, ry };
}

function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  return `M ${fmt(cx - rx)} ${fmt(cy)} a ${fmt(rx)} ${fmt(ry)} 0 1 0 ${fmt(2 * rx)} 0 a ${fmt(rx)} ${fmt(ry)} 0 1 0 ${fmt(-2 * rx)} 0`;
}

function polygonPointsToPath(points: string): string {
  const pairs = points
    .trim()
    .split(/\s+/u)
    .map((pair) => pair.split(','))
    .filter((parts) => parts.length === 2);
  if (pairs.length === 0) {
    return '';
  }
  return `${pairs
    .map((parts, idx) => `${idx === 0 ? 'M' : 'L'} ${parts[0] ?? '0'} ${parts[1] ?? '0'}`)
    .join(' ')} Z`;
}

function primitiveToPathEntry(prim: SvgPrimitive): MannequinPathEntry | null {
  return Match.value(prim).pipe(
    Match.discriminatorsExhaustive('tag')({
      line: (item): MannequinPathEntry => ({
        d: `M ${fmt(item.x1)} ${fmt(item.y1)} L ${fmt(item.x2)} ${fmt(item.y2)}`,
        fill: 'none',
        stroke: item.stroke,
        strokeWidth: item.strokeWidth,
        opacity: item.opacity ?? 1,
      }),
      circle: (item): MannequinPathEntry | null => {
        if (item.transform !== undefined) {
          const ellipse = parseMatrixEllipse(item.transform);
          if (!ellipse) {
            return null;
          }
          return {
            d: ellipsePath(ellipse.cx, ellipse.cy, ellipse.rx, ellipse.ry),
            fill: item.fill,
            stroke: 'none',
            strokeWidth: 0,
            opacity: item.opacity ?? 0.25,
          };
        }
        return {
          d: ellipsePath(item.cx, item.cy, item.r, item.r),
          fill: item.fill,
          stroke: 'none',
          strokeWidth: 0,
          opacity: item.opacity ?? 1,
        };
      },
      polygon: (item): MannequinPathEntry | null => {
        const d = polygonPointsToPath(item.points);
        if (!d) {
          return null;
        }
        return {
          d,
          fill: item.fill,
          stroke: item.stroke,
          strokeWidth: item.strokeWidth ?? 0,
          opacity: item.fillOpacity ?? item.strokeOpacity ?? 1,
        };
      },
      path: (item): MannequinPathEntry => ({
        d: item.d,
        fill: item.fill,
        stroke: item.stroke,
        strokeWidth: item.strokeWidth ?? 0,
        opacity: item.fillOpacity ?? item.strokeOpacity ?? 1,
      }),
    }),
  );
}

export function renderNativeMannequinPaths(
  clipKey: string,
  loadedKey: string | null,
  tick: number,
  yawDeg: number,
): ReadonlyArray<MannequinPathEntry> | null {
  if (loadedKey !== clipKey) {
    return null;
  }
  const cached = clipCache.get(clipKey);
  if (!cached) {
    return null;
  }
  const elapsedS = (tick * FRAME_MS) / 1000;
  const pose = cached.clip.poseAt(elapsedS);
  const scene = cached.clip.sceneAt(elapsedS);
  const frame = FigureRender.buildMannequinFrame({
    pose,
    yaw: yawDeg,
    scene,
    framing: cached.framing,
    width: STAGE_WIDTH,
    height: STAGE_HEIGHT,
    palette: FigureGeometry.DEFAULT_DARK_PALETTE,
    showFloor: true,
  });
  const primitives = MannequinSvg.renderFrameToSvgPrimitives(frame);
  const entries: MannequinPathEntry[] = [];
  for (const prim of primitives) {
    const entry = primitiveToPathEntry(prim);
    if (entry !== null) {
      entries.push(entry);
    }
  }
  return entries;
}

const LoadClipArgs = {
  clipKey: Schema.String,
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

export const PreloadClipSchema = Schema.Struct(LoadClipArgs);
type LoadClipInput = typeof PreloadClipSchema.Type;

function loadClipIntoCache(
  api: typeof WorkoutApi.WorkoutApi.Service,
  input: LoadClipInput,
): Effect.Effect<{ readonly clipKey: string; readonly loaded: boolean }> {
  if (clipCache.has(input.clipKey)) {
    return Effect.succeed({ clipKey: input.clipKey, loaded: true });
  }
  if (input.isRide) {
    const ride: RideInput = {
      type: input.rideType || 'flat',
      position: input.ridePosition || 'seated',
      cadence_rpm: [input.rideCadenceLo || 80, input.rideCadenceHi || 90],
      effort: input.rideEffort || 'moderate',
    };
    const rideMotion: MotionFile = {
      exercise_id: 'peloton-ride',
      cycle_s: 1,
      loop: 'cycle',
      generator: 'ride',
      camera: 'three_quarter',
    };
    cacheClip(input.clipKey, MannequinClips.createClip(rideMotion, EMPTY_BASE_POSES, { ride }));
    return Effect.succeed({ clipKey: input.clipKey, loaded: true });
  }
  if (!api.available || !input.motionId) {
    return Effect.succeed({ clipKey: input.clipKey, loaded: false });
  }
  return Effect.gen(function* () {
    const [basePoses, motion] = yield* Effect.all(
      [api.getBasePoses(), api.getMotion(input.motionId)],
      { concurrency: 'unbounded' },
    );
    if (!basePoses || !motion) {
      return { clipKey: input.clipKey, loaded: false };
    }
    const clip = MannequinClips.createClip(motion, basePoses, {
      mode: input.mode,
      side: input.side,
      durationS: input.durationS > 0 ? input.durationS : null,
    });
    cacheClip(input.clipKey, clip);
    return { clipKey: input.clipKey, loaded: true };
  });
}

export class LoadMannequinClipCommand extends Command.Service<LoadMannequinClipCommand>()(
  'workout/LoadNativeMannequinClip',
  {
    args: {
      ...LoadClipArgs,
      preload: Schema.Array(PreloadClipSchema),
    },
    success: Schema.Struct({ clipKey: Schema.String, loaded: Schema.Boolean }),
  },
) {
  static readonly layer = this.toLayer(
    Effect.map(
      WorkoutApi.WorkoutApi,
      (api) => (input) =>
        Effect.gen(function* () {
          const result = yield* loadClipIntoCache(api, input);
          const pending = input.preload.filter((item) => !clipCache.has(item.clipKey));
          if (pending.length > 0) {
            yield* Effect.forkDetach(
              Effect.forEach(pending, (item) => loadClipIntoCache(api, item), {
                concurrency: 3,
              }).pipe(Effect.asVoid),
            );
          }
          return result;
        }),
    ),
  );
}

export const stageCommandLayers = LoadMannequinClipCommand.layer;

export const StageProps = Schema.Struct({
  clipKey: Schema.String,
  title: Schema.String,
  motionId: Schema.String,
  mode: Schema.Literals(['reps', 'pulse', 'hold', 'flow']),
  side: Schema.Literals(['both', 'alternating', 'left', 'right']),
  durationS: Schema.Number,
  paused: Schema.Boolean,
  isRide: Schema.Boolean,
  rideType: Schema.String,
  ridePosition: Schema.String,
  rideCadenceLo: Schema.Number,
  rideCadenceHi: Schema.Number,
  rideEffort: Schema.String,
  preload: Schema.optional(Schema.Array(PreloadClipSchema)),
  compact: Schema.optional(Schema.Boolean),
  size: Schema.optional(Schema.Literals(['compact', 'default', 'hero', 'fullscreen'])),
  badgeLabel: Schema.optional(Schema.String),
});

export const StageModel = Schema.Struct({
  loadedKey: Schema.NullOr(Schema.String),
  loadFailed: Schema.Boolean,
  tick: Schema.Int,
  yawDeg: Schema.Number,
  dragStartYaw: Schema.NullOr(Schema.Number),
  dragStartDx: Schema.Number,
  hasCustomYaw: Schema.Boolean,
});

export const StageMessage = UiSchema.TaggedEnum({
  ClipLoaded: { clipKey: Schema.String, loaded: Schema.Boolean },
  Ticked: {},
  RotatedCamera: {},
  OrbitStarted: { startDx: Schema.Number },
  OrbitMoved: { dx: Schema.Number, width: Schema.Number },
  OrbitEnded: {},
});

export const stageDefinition = {
  name: 'NativeMannequinStage',
  props: StageProps,
  model: StageModel,
  message: StageMessage,
};

const Definition = Component.define(stageDefinition);
type Context = Update<typeof Definition>;

function defaultYawForClip(clipKey: string): number {
  const cached = clipCache.get(clipKey);
  if (!cached) {
    return Skeleton.CAMERA_YAW.three_quarter;
  }
  return Skeleton.CAMERA_YAW[cached.clip.camera] ?? Skeleton.CAMERA_YAW.three_quarter;
}

export const stageLogic = {
  init: Definition.init(($) => {
    const alreadyLoaded = clipCache.has($.props.clipKey);
    const preloadItems = ($.props.preload ?? []).filter((item) => !clipCache.has(item.clipKey));
    const base = $.set({
      loadedKey: alreadyLoaded ? $.props.clipKey : null,
      loadFailed: false,
      tick: 0,
      yawDeg: alreadyLoaded
        ? defaultYawForClip($.props.clipKey)
        : Skeleton.CAMERA_YAW.three_quarter,
      dragStartYaw: null,
      dragStartDx: 0,
      hasCustomYaw: false,
    });
    if (alreadyLoaded && preloadItems.length === 0) {
      return base;
    }
    return base.run(
      LoadMannequinClipCommand.make({
        clipKey: $.props.clipKey,
        motionId: $.props.motionId,
        mode: $.props.mode,
        side: $.props.side,
        durationS: $.props.durationS,
        isRide: $.props.isRide,
        rideType: $.props.rideType,
        ridePosition: $.props.ridePosition,
        rideCadenceLo: $.props.rideCadenceLo,
        rideCadenceHi: $.props.rideCadenceHi,
        rideEffort: $.props.rideEffort,
        preload: preloadItems,
      }).pipe(Command.map((res) => StageMessage.ClipLoaded(res))),
    );
  }),
  subscriptions: Definition.subscriptions(({ props, model }) => [
    !props.paused &&
      model.loadedKey === props.clipKey &&
      clipCache.has(props.clipKey) &&
      Subscription.make('native-mannequin-raf', props.clipKey, () =>
        Stream.tick(`${FRAME_MS} millis`).pipe(Stream.as(StageMessage.Ticked())),
      ),
  ]),
  update: {
    ClipLoaded: ($: Context, { clipKey, loaded }: typeof StageMessage.cases.ClipLoaded.Type) => {
      if (!loaded) {
        return $.evolve({ loadFailed: true });
      }
      if ($.model.loadedKey === clipKey) {
        return $.model;
      }
      return $.evolve({
        loadedKey: clipKey,
        loadFailed: false,
        tick: 0,
        yawDeg: $.model.hasCustomYaw ? $.model.yawDeg : defaultYawForClip(clipKey),
      });
    },
    Ticked: ($: Context) => $.evolve({ tick: $.model.tick + 1 }),
    RotatedCamera: ($: Context) =>
      $.evolve({
        yawDeg: FigureGeometry.normalizeOrbitYaw($.model.yawDeg + ROTATE_STEP_DEG),
        dragStartYaw: null,
        dragStartDx: 0,
        hasCustomYaw: true,
      }),
    OrbitStarted: ($: Context, { startDx }: typeof StageMessage.cases.OrbitStarted.Type) =>
      $.evolve({
        dragStartYaw: $.model.yawDeg,
        dragStartDx: startDx,
        hasCustomYaw: true,
      }),
    OrbitMoved: ($: Context, { dx, width }: typeof StageMessage.cases.OrbitMoved.Type) => {
      const baseYaw = $.model.dragStartYaw ?? $.model.yawDeg;
      return $.evolve({
        yawDeg: FigureGeometry.orbitYaw(baseYaw, dx - $.model.dragStartDx, width),
        hasCustomYaw: true,
      });
    },
    OrbitEnded: ($: Context) => $.evolve({ dragStartYaw: null, dragStartDx: 0 }),
  },
};

function stepModeFor(step: PlaybackStep): StepMode {
  if (step.blockKind === 'flow') {
    return 'flow';
  }
  if (step.blockKind === 'hold_sequence' || step.blockKind === 'cool_down') {
    return 'hold';
  }
  return 'reps';
}

function stepSideFor(step: PlaybackStep): StageSide {
  if (step.side === 'left' || step.side === 'right' || step.side === 'alternating') {
    return step.side;
  }
  return 'both';
}

function buildClipInput(step: PlaybackStep): LoadClipInput {
  const isRide = step.rideTarget !== undefined;
  const mode = stepModeFor(step);
  const side = stepSideFor(step);
  const rideType = step.rideTarget?.type ?? 'flat';
  const ridePosition = step.rideTarget?.position ?? 'seated';
  const rideCadenceLo = step.rideTarget?.cadenceRpm[0] ?? 80;
  const rideCadenceHi = step.rideTarget?.cadenceRpm[1] ?? 90;
  const rideEffort = step.rideTarget?.effort ?? 'moderate';
  const motionId = step.motionId ?? '';
  const clipKey = isRide
    ? `ride:${rideType}:${ridePosition}:${rideCadenceLo}:${rideCadenceHi}:${rideEffort}`
    : `motion:${motionId}:${mode}:${side}:${step.plannedSeconds}`;

  return {
    clipKey,
    motionId,
    mode,
    side,
    durationS: step.plannedSeconds,
    isRide,
    rideType,
    ridePosition,
    rideCadenceLo,
    rideCadenceHi,
    rideEffort,
  };
}

export function buildStageProps(
  step: PlaybackStep,
  paused: boolean,
  extras?: {
    readonly compact?: boolean;
    readonly size?: StageSize;
    readonly badgeLabel?: string;
    readonly preloadSteps?: ReadonlyArray<PlaybackStep>;
  },
): typeof StageProps.Type {
  const primary = buildClipInput(step);
  const preload =
    extras?.preloadSteps && extras.preloadSteps.length > 0
      ? extras.preloadSteps.map(buildClipInput).filter((item) => item.clipKey !== primary.clipKey)
      : undefined;

  return {
    ...primary,
    title: step.title,
    paused,
    ...(preload !== undefined && preload.length > 0 ? { preload } : {}),
    ...(extras?.compact === undefined ? {} : { compact: extras.compact }),
    ...(extras?.size === undefined ? {} : { size: extras.size }),
    ...(extras?.badgeLabel === undefined ? {} : { badgeLabel: extras.badgeLabel }),
  };
}
