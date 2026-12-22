import * as StageClips from '@features/workout/model/art-stage-clips';
import type { CachedArtClip, PreloadSpec } from '@features/workout/model/art-stage-clips';
import type { Pose } from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import type { ArtStageVariant } from '@repo/workout/ui/art-stage-env';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import * as ArtStageRender from '@repo/workout/ui/art-stage-render';
import * as StageWebGl from '@repo/workout/ui/art-stage-webgl';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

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

type ArtMountInput = PreloadSpec & {
  readonly ghostMotionId: string;
  readonly variant: ArtStageVariant;
  readonly darkMode: boolean;
  readonly warmAura: boolean;
  readonly paused: boolean;
  readonly speedMultiplier: number;
  readonly preload: ReadonlyArray<PreloadSpec>;
};

type StageTransitionState = {
  readonly fromPose: Pose;
  readonly fromFraming: ClipFraming;
  readonly fromYaw: number;
  readonly toYaw: number;
  readonly startedAtMs: number;
  readonly durationMs: number;
};

const TRANSITION_DURATION_MS = 460;

export const artStageCanvasMount = Mount.make(
  'WorkoutArtStageCanvas',
  { args: ArtStageMountArgs },
  (node: unknown, initialArgs, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLCanvasElement)) {
        return Component.noop;
      }
      const win = node.ownerDocument.defaultView;
      if (!win) {
        return Component.noop;
      }
      const gl = node.getContext('webgl2', {
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      const ctx2d = gl === null ? node.getContext('2d') : null;
      if (!gl && !ctx2d) {
        return Component.noop;
      }
      const api = yield* WorkoutApi.WorkoutApi;

      let disposed = false;
      let currentArgs: ArtMountInput = initialArgs;
      let active: CachedArtClip | null = null;
      let ghost: CachedArtClip | null = null;
      let baseYaw = Skeleton.CAMERA_YAW.three_quarter;
      let userYawOffset = 0;
      let yawVelocity = 0;
      let parallaxYaw = 0;
      let rafId: number | null = null;
      let lastFrameTs: number | null = null;
      let elapsedS = 0.92;
      let transition: StageTransitionState | null = null;
      let lastPhaseText = '';
      let lastBreathText = '';

      const reducedMotionQuery =
        typeof win.matchMedia === 'function'
          ? win.matchMedia('(prefers-reduced-motion: reduce)')
          : null;

      const getStageRoot = () => node.closest('[data-art-stage-root]') ?? node.parentElement;
      const setSpinnerVisible = (visible: boolean) => {
        const spinnerEl = getStageRoot()?.querySelector('[data-stage-spinner]');
        if (spinnerEl) {
          spinnerEl.toggleAttribute('hidden', !visible);
        }
      };

      const syncHudTelemetry = (phaseLabel: string, breathCue: string, progress01: number) => {
        const stageRoot = getStageRoot();
        if (!stageRoot) {
          return;
        }
        if (phaseLabel !== lastPhaseText) {
          const phaseEl = stageRoot.querySelector('[data-stage-phase-label]');
          if (phaseEl) {
            phaseEl.textContent = phaseLabel;
            lastPhaseText = phaseLabel;
          }
        }
        if (breathCue !== lastBreathText) {
          const breathEl = stageRoot.querySelector('[data-stage-breath-label]');
          if (breathEl) {
            breathEl.textContent = breathCue;
            lastBreathText = breathCue;
          }
        }
        const fillEl = stageRoot.querySelector('[data-stage-phase-fill]');
        if (fillEl instanceof HTMLElement) {
          fillEl.style.transformOrigin = 'left center';
          fillEl.style.transform = `scaleX(${Math.max(0.03, Math.min(1, progress01)).toFixed(3)})`;
        }
      };

      const effectiveYaw = (nowMs: number): number => {
        if (transition !== null) {
          const p = Math.min(1, (nowMs - transition.startedAtMs) / transition.durationMs);
          const eased = 1 - (1 - p) ** 3;
          return (
            transition.fromYaw +
            StageMotion.shortestAngleDelta(transition.fromYaw, transition.toYaw) * eased
          );
        }
        return baseYaw + userYawOffset + parallaxYaw;
      };

      const resolveTransitionFrame = (activeItem: CachedArtClip, nowMs: number) => {
        if (transition === null) {
          return { progress: 1, pose: null, framing: activeItem.framing };
        }
        const progress = Math.min(
          1,
          Math.max(0, (nowMs - transition.startedAtMs) / transition.durationMs),
        );
        const pose = transition.fromPose;
        const framing = StageMotion.lerpFraming(
          transition.fromFraming,
          activeItem.framing,
          progress,
        );
        if (progress >= 1) {
          transition = null;
        }
        return { progress, pose, framing };
      };

      const renderFallback2d = (
        activeItem: CachedArtClip,
        framing: ClipFraming | null,
        seconds: number,
        yawNow: number,
        width: number,
        height: number,
        dpr: number,
        transPose: Pose | null,
        transProgress: number,
      ) => {
        if (ctx2d === null) {
          return null;
        }
        ctx2d.save();
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx2d.clearRect(0, 0, width, height);
        const phase = ArtStageRender.paintArtDirectedStage({
          ctx: ctx2d,
          clip: activeItem.clip,
          framing,
          seconds,
          yaw: yawNow,
          width,
          height,
          variant: currentArgs.variant,
          darkMode: currentArgs.darkMode,
          warmAura: currentArgs.warmAura,
          ghostClip: ghost?.clip ?? null,
          ghostFraming: ghost?.framing ?? null,
          transitionFromPose: transPose,
          transitionProgress: transProgress,
        });
        ctx2d.restore();
        return phase;
      };

      const drawAt = (seconds: number, nowMs: number) => {
        if (!active || disposed) {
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

        const trans = resolveTransitionFrame(active, nowMs);
        const yawNow = effectiveYaw(nowMs);
        const glPhase =
          gl === null
            ? null
            : StageWebGl.paintWebGlArtStage({
                gl,
                clip: active.clip,
                framing: trans.framing,
                seconds,
                yaw: yawNow,
                width,
                height,
                dpr,
                variant: currentArgs.variant,
                darkMode: currentArgs.darkMode,
                warmAura: currentArgs.warmAura,
                ghostClip: ghost?.clip ?? null,
                ghostFraming: ghost?.framing ?? null,
                transitionFromPose: trans.pose,
                transitionProgress: trans.progress,
              });
        const phase =
          glPhase ??
          renderFallback2d(
            active,
            trans.framing,
            seconds,
            yawNow,
            width,
            height,
            dpr,
            trans.pose,
            trans.progress,
          );
        node.dataset['stageRenderer'] = glPhase === null ? 'canvas2d' : 'webgl2';
        if (phase !== null) {
          syncHudTelemetry(phase.phaseLabel, phase.breathCue, phase.repProgress);
        }
      };

      const stopLoop = () => {
        if (rafId !== null) {
          win.cancelAnimationFrame(rafId);
          rafId = null;
        }
      };

      let drag: {
        readonly id: number;
        readonly startX: number;
        readonly startOffset: number;
        lastX: number;
        lastMs: number;
      } | null = null;

      const startLoop = () => {
        stopLoop();
        if (!active || disposed) {
          return;
        }
        const nowPerf = win.performance.now();
        if (reducedMotionQuery?.matches === true) {
          transition = null;
          parallaxYaw = 0;
          yawVelocity = 0;
          elapsedS = StageClips.heroElapsedFor(active.clip);
          drawAt(elapsedS, nowPerf);
          return;
        }
        if (currentArgs.paused && transition === null && Math.abs(yawVelocity) < 0.5) {
          drawAt(elapsedS, nowPerf);
          return;
        }
        lastFrameTs = null;
        const tick = (ts: number) => {
          if (disposed || !active) {
            rafId = null;
            return;
          }
          const dt =
            lastFrameTs === null ? 0 : Math.min(0.05, Math.max(0, (ts - lastFrameTs) / 1000));
          lastFrameTs = ts;

          if (!currentArgs.paused) {
            const speed = Math.max(0.15, currentArgs.speedMultiplier || 1);
            elapsedS += dt * speed;
          }
          if (drag === null && Math.abs(yawVelocity) > 0.2) {
            userYawOffset += yawVelocity * dt;
            yawVelocity *= Math.exp(-dt * 5.8);
          } else if (drag === null) {
            yawVelocity = 0;
          }
          if (drag === null && !currentArgs.paused && transition === null) {
            parallaxYaw = Math.sin(ts * 0.00065) * 3.8;
          }

          drawAt(elapsedS, ts);
          if (currentArgs.paused && transition === null && Math.abs(yawVelocity) <= 0.2) {
            rafId = null;
            return;
          }
          rafId = win.requestAnimationFrame(tick);
        };
        rafId = win.requestAnimationFrame(tick);
      };

      const syncClip = (next: ArtMountInput) =>
        Effect.gen(function* () {
          const prevActive = active;
          const prevKey = currentArgs
            ? StageClips.cacheKeyFor(
                currentArgs.motionId,
                currentArgs.mode,
                currentArgs.side,
                currentArgs.durationS,
              )
            : '';
          const nextKey = StageClips.cacheKeyFor(
            next.motionId,
            next.mode,
            next.side,
            next.durationS,
          );
          currentArgs = next;

          const cachedMain = StageClips.getCachedArtClip(nextKey);
          if (cachedMain === undefined && prevActive === null) {
            setSpinnerVisible(true);
          }

          const [loadedMain, loadedGhost] = yield* Effect.all(
            [
              StageClips.loadArtClip(api, next.motionId, next.mode, next.side, next.durationS),
              StageClips.loadArtClip(api, next.ghostMotionId, 'reps', 'both', 45),
            ],
            { concurrency: 2 },
          );
          if (disposed || currentArgs.motionId !== next.motionId) {
            return;
          }
          setSpinnerVisible(false);

          const changedMotion = prevActive !== null && prevKey !== nextKey && loadedMain !== null;
          const nowMs = win.performance.now();
          if (changedMotion && prevActive && loadedMain && reducedMotionQuery?.matches !== true) {
            const prevPose = StageMotion.evaluateRefinedStageSample(prevActive.clip, elapsedS).pose;
            const prevYaw = effectiveYaw(nowMs);
            const nextBaseYaw =
              Skeleton.CAMERA_YAW[loadedMain.clip.camera] ?? Skeleton.CAMERA_YAW.three_quarter;
            transition = {
              fromPose: prevPose,
              fromFraming: prevActive.framing,
              fromYaw: prevYaw,
              toYaw: nextBaseYaw,
              startedAtMs: nowMs,
              durationMs: TRANSITION_DURATION_MS,
            };
            baseYaw = nextBaseYaw;
            userYawOffset = 0;
            yawVelocity = 0;
            parallaxYaw = 0;
            elapsedS = StageClips.liveStartElapsedFor(loadedMain.clip);
          } else if ((changedMotion || prevActive === null) && loadedMain !== null) {
            baseYaw =
              Skeleton.CAMERA_YAW[loadedMain.clip.camera] ?? Skeleton.CAMERA_YAW.three_quarter;
            userYawOffset = 0;
            elapsedS = StageClips.liveStartElapsedFor(loadedMain.clip);
          }

          active = loadedMain;
          ghost = loadedGhost;
          if (loadedMain) {
            startLoop();
          }
          if (next.preload.length > 0) {
            yield* Effect.forkScoped(StageClips.preloadSpecs(api, next.preload));
          }
        });

      const onPointerDown = (event: PointerEvent) => {
        if (!event.isPrimary) {
          return;
        }
        transition = null;
        yawVelocity = 0;
        drag = {
          id: event.pointerId,
          startX: event.clientX,
          startOffset: userYawOffset,
          lastX: event.clientX,
          lastMs: win.performance.now(),
        };
        node.style.cursor = 'grabbing';
        try {
          node.setPointerCapture(event.pointerId);
        } catch {
          // Synthetic pointer events may omit an active pointer id.
        }
      };
      const onPointerMove = (event: PointerEvent) => {
        if (drag === null || drag.id !== event.pointerId) {
          return;
        }
        const nowMs = win.performance.now();
        const width = Math.max(120, node.getBoundingClientRect().width || 320);
        const nextOffset = FigureGeometry.orbitYaw(
          drag.startOffset,
          event.clientX - drag.startX,
          width,
        );
        const dtS = Math.max(0.008, (nowMs - drag.lastMs) / 1000);
        const stepDeg = FigureGeometry.orbitYaw(0, event.clientX - drag.lastX, width);
        yawVelocity = yawVelocity * 0.4 + (stepDeg / dtS) * 0.6;
        drag.lastX = event.clientX;
        drag.lastMs = nowMs;
        userYawOffset = nextOffset;
        if (rafId === null) {
          drawAt(elapsedS, nowMs);
        }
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
            // Ignore synthetic release errors.
          }
          if (
            Math.abs(yawVelocity) > 0.5 &&
            rafId === null &&
            reducedMotionQuery?.matches !== true
          ) {
            startLoop();
          }
        }
      };

      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
          return;
        }
        event.preventDefault();
        const delta = event.key === 'ArrowLeft' ? -15 : 15;
        userYawOffset = FigureGeometry.normalizeOrbitYaw(userYawOffset + delta);
        drawAt(elapsedS, win.performance.now());
      };

      node.addEventListener('pointerdown', onPointerDown);
      node.addEventListener('pointermove', onPointerMove);
      node.addEventListener('pointerup', onPointerUp);
      node.addEventListener('pointercancel', onPointerUp);
      node.addEventListener('keydown', onKeyDown);
      reducedMotionQuery?.addEventListener('change', startLoop);

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          disposed = true;
          stopLoop();
          node.removeEventListener('pointerdown', onPointerDown);
          node.removeEventListener('pointermove', onPointerMove);
          node.removeEventListener('pointerup', onPointerUp);
          node.removeEventListener('pointercancel', onPointerUp);
          node.removeEventListener('keydown', onKeyDown);
          reducedMotionQuery?.removeEventListener('change', startLoop);
        }),
      );

      yield* syncClip(initialArgs);
      yield* Effect.forkScoped(Stream.runForEach(changes, (next) => syncClip(next)));

      return Component.noop;
    }),
);
