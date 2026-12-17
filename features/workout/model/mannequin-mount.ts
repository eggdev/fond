import type {
  BasePoses,
  MotionClip,
  MotionFile,
  RideInput,
  StepMode,
  StepSide,
} from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import * as MannequinCanvas from '@repo/workout/ui/mannequin-canvas';
import * as MannequinClips from '@repo/workout/ui/mannequin-clips';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as FigureRender from '@repo/workout/ui/mannequin-figure-render';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

const EMPTY_BASE_POSES: BasePoses = {};

const ClipSpecFields = {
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

const PreloadClipSpecSchema = Schema.Struct(ClipSpecFields);

export const MannequinMountArgs = {
  ...ClipSpecFields,
  paused: Schema.Boolean,
  preload: Schema.Array(PreloadClipSpecSchema),
};

type ClipSpec = {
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

type MountInput = ClipSpec & {
  readonly paused: boolean;
  readonly preload: ReadonlyArray<ClipSpec>;
};

type CachedWebClip = {
  readonly clip: MotionClip;
  readonly framing: ClipFraming;
};

const webClipCache = new Map<string, CachedWebClip>();

function cacheWebClip(key: string, clip: MotionClip): CachedWebClip {
  if (webClipCache.size > 48) {
    const oldest = webClipCache.keys().next().value;
    if (oldest !== undefined) {
      webClipCache.delete(oldest);
    }
  }
  const entry: CachedWebClip = { clip, framing: FigureRender.computeClipFraming(clip) };
  webClipCache.set(key, entry);
  return entry;
}

function clipKeyOf(args: ClipSpec): string {
  return args.isRide
    ? `ride:${args.rideType}:${args.ridePosition}:${args.rideCadenceLo}:${args.rideCadenceHi}:${args.rideEffort}`
    : `motion:${args.motionId}:${args.mode}:${args.side}:${args.durationS}`;
}

function resolveClip(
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
      cacheWebClip(key, MannequinClips.createClip(rideMotion, EMPTY_BASE_POSES, { ride })),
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
    );
  });
}

export const mannequinCanvasMount = Mount.make(
  'WorkoutMannequinCanvas',
  { args: MannequinMountArgs },
  (node: unknown, initialArgs, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLCanvasElement)) {
        return Component.noop;
      }
      const win = node.ownerDocument.defaultView;
      const ctx = node.getContext('2d');
      if (!win || !ctx) {
        return Component.noop;
      }
      const api = yield* WorkoutApi.WorkoutApi;

      let disposed = false;
      let currentArgs: MountInput = initialArgs;
      let currentKey = '';
      let activeClip: MotionClip | null = null;
      let activeFraming: ClipFraming | null = null;
      let yaw = Skeleton.CAMERA_YAW.three_quarter;
      let rafId: number | null = null;
      let startTs: number | null = null;
      let elapsedS = 0;

      const reducedMotionQuery =
        typeof win.matchMedia === 'function'
          ? win.matchMedia('(prefers-reduced-motion: reduce)')
          : null;

      const drawAt = (seconds: number) => {
        if (!activeClip || disposed) {
          return;
        }
        const rect = node.getBoundingClientRect();
        const width = Math.max(240, Math.round(rect.width || 360));
        const height = Math.max(200, Math.round(rect.height || 300));
        const dpr = Math.min(2, win.devicePixelRatio || 1);
        const pixelW = Math.round(width * dpr);
        const pixelH = Math.round(height * dpr);
        if (node.width !== pixelW || node.height !== pixelH) {
          node.width = pixelW;
          node.height = pixelH;
        }
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const pose = activeClip.poseAt(seconds);
        const scene = activeClip.sceneAt(seconds);
        const frame = FigureRender.buildMannequinFrame({
          pose,
          yaw,
          scene,
          framing: activeFraming ?? undefined,
          width,
          height,
          palette: FigureGeometry.DEFAULT_DARK_PALETTE,
          showFloor: true,
        });
        MannequinCanvas.paintFrameToCanvas2D(ctx, frame);
        ctx.restore();
      };

      const stopLoop = () => {
        if (rafId !== null) {
          win.cancelAnimationFrame(rafId);
          rafId = null;
        }
      };

      const startLoop = () => {
        stopLoop();
        if (!activeClip || disposed) {
          return;
        }
        const reduced = reducedMotionQuery?.matches === true;
        if (reduced || currentArgs.paused) {
          const stillT = activeClip.keyTimes[0] ?? 0.4;
          drawAt(reduced ? stillT : elapsedS);
          return;
        }
        startTs = null;
        const baseElapsed = elapsedS;
        const stepFrame = (ts: number) => {
          if (disposed || !activeClip || currentArgs.paused) {
            rafId = null;
            return;
          }
          if (startTs === null) {
            startTs = ts;
          }
          elapsedS = baseElapsed + (ts - startTs) / 1000;
          drawAt(elapsedS);
          rafId = win.requestAnimationFrame(stepFrame);
        };
        rafId = win.requestAnimationFrame(stepFrame);
      };

      const setSpinnerVisible = (visible: boolean) => {
        const spinnerEl = node.parentElement?.querySelector('[data-stage-spinner]');
        if (spinnerEl) {
          spinnerEl.toggleAttribute('hidden', !visible);
        }
      };

      const preloadUpcoming = (specs: ReadonlyArray<ClipSpec>): Effect.Effect<void> => {
        const missing = specs.filter((spec) => !webClipCache.has(clipKeyOf(spec)));
        if (missing.length === 0) {
          return Effect.void;
        }
        return Effect.forEach(missing, (spec) => resolveClip(api, spec), {
          concurrency: 3,
        }).pipe(Effect.asVoid);
      };

      const loadForArgs = (next: MountInput) =>
        Effect.gen(function* () {
          const nextKey = clipKeyOf(next);
          if (nextKey === currentKey && activeClip !== null) {
            setSpinnerVisible(false);
            startLoop();
            yield* Effect.forkScoped(preloadUpcoming(next.preload));
            return;
          }
          currentKey = nextKey;
          elapsedS = 0;
          const cached = webClipCache.get(nextKey);
          if (cached !== undefined) {
            setSpinnerVisible(false);
            activeClip = cached.clip;
            activeFraming = cached.framing;
            yaw = Skeleton.CAMERA_YAW[cached.clip.camera] ?? Skeleton.CAMERA_YAW.three_quarter;
            startLoop();
            yield* Effect.forkScoped(preloadUpcoming(next.preload));
            return;
          }
          stopLoop();
          ctx.clearRect(0, 0, node.width, node.height);
          setSpinnerVisible(true);
          const resolved = yield* resolveClip(api, next);
          if (disposed || clipKeyOf(currentArgs) !== nextKey) {
            return;
          }
          setSpinnerVisible(false);
          activeClip = resolved?.clip ?? null;
          activeFraming = resolved?.framing ?? null;
          if (resolved) {
            yaw = Skeleton.CAMERA_YAW[resolved.clip.camera] ?? Skeleton.CAMERA_YAW.three_quarter;
            startLoop();
          } else {
            stopLoop();
            ctx.clearRect(0, 0, node.width, node.height);
          }
          yield* Effect.forkScoped(preloadUpcoming(next.preload));
        });

      let drag: { readonly id: number; readonly startX: number; readonly startYaw: number } | null =
        null;
      const onPointerDown = (event: PointerEvent) => {
        if (!event.isPrimary) {
          return;
        }
        drag = { id: event.pointerId, startX: event.clientX, startYaw: yaw };
        node.style.cursor = 'grabbing';
        try {
          node.setPointerCapture(event.pointerId);
        } catch {
          // Synthetic pointer events in tests may not have an active pointer id.
        }
      };
      const onPointerMove = (event: PointerEvent) => {
        if (drag === null || drag.id !== event.pointerId) {
          return;
        }
        const width = Math.max(120, node.getBoundingClientRect().width || 320);
        yaw = FigureGeometry.orbitYaw(drag.startYaw, event.clientX - drag.startX, width);
        drawAt(elapsedS);
      };
      const onPointerUp = (event: PointerEvent) => {
        if (drag?.id === event.pointerId) {
          drag = null;
          node.style.cursor = 'grab';
          try {
            if (node.hasPointerCapture(event.pointerId)) {
              node.releasePointerCapture(event.pointerId);
            }
          } catch {
            // Ignore capture release errors on synthetic pointer events.
          }
        }
      };

      node.addEventListener('pointerdown', onPointerDown);
      node.addEventListener('pointermove', onPointerMove);
      node.addEventListener('pointerup', onPointerUp);
      node.addEventListener('pointercancel', onPointerUp);

      const resizeObserver =
        typeof ResizeObserver === 'function'
          ? new ResizeObserver(() => {
              if (activeClip) {
                drawAt(elapsedS);
              }
            })
          : null;
      resizeObserver?.observe(node);

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          disposed = true;
          stopLoop();
          resizeObserver?.disconnect();
          node.removeEventListener('pointerdown', onPointerDown);
          node.removeEventListener('pointermove', onPointerMove);
          node.removeEventListener('pointerup', onPointerUp);
          node.removeEventListener('pointercancel', onPointerUp);
        }),
      );

      yield* loadForArgs(initialArgs);

      yield* Stream.runForEach(changes, (next) =>
        Effect.gen(function* () {
          currentArgs = next;
          yield* loadForArgs(next);
        }),
      );

      return Component.noop;
    }).pipe(Effect.scoped),
);

export const audioCoachMount = Mount.make(
  'WorkoutAudioCoach',
  {
    args: {
      cueKey: Schema.String,
      text: Schema.String,
      enabled: Schema.Boolean,
    },
  },
  (node: unknown, initialArgs, changes) =>
    Effect.gen(function* () {
      const win = node instanceof HTMLElement ? node.ownerDocument.defaultView : null;
      let lastKey = '';

      const speak = (next: {
        readonly cueKey: string;
        readonly text: string;
        readonly enabled: boolean;
      }) => {
        if (!next.enabled || !next.text || next.cueKey === lastKey) {
          return;
        }
        lastKey = next.cueKey;
        if (
          !win ||
          !('speechSynthesis' in win) ||
          typeof win.SpeechSynthesisUtterance !== 'function'
        ) {
          return;
        }
        try {
          win.speechSynthesis.cancel();
          const utterance = new win.SpeechSynthesisUtterance(next.text);
          utterance.rate = 1.02;
          win.speechSynthesis.speak(utterance);
        } catch {
          // Headless browsers or muted environments silently skip speech output.
        }
      };

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          if (win && 'speechSynthesis' in win) {
            try {
              win.speechSynthesis.cancel();
            } catch {
              // Ignore cleanup errors on unsupported hosts.
            }
          }
        }),
      );

      speak(initialArgs);

      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (!next.enabled && win && 'speechSynthesis' in win) {
            try {
              win.speechSynthesis.cancel();
            } catch {
              // Ignore cancel errors when muting.
            }
          }
          speak(next);
        }),
      );

      return Component.noop;
    }).pipe(Effect.scoped),
);
