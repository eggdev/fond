import * as StageClips from '@features/workout/model/art-stage-clips';
import type { CachedArtClip } from '@features/workout/model/art-stage-clips';
import * as StageCanvas from '@features/workout/model/stage-canvas';
import type { Pose } from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import type { ScreenCalloutLeader } from '@repo/workout/ui/art-stage-mesh-props';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import * as MuscleMap from '@repo/workout/ui/art-stage-muscle-map';
import type { MuscleActivationProfile } from '@repo/workout/ui/art-stage-muscles';
import * as ArtStageRender from '@repo/workout/ui/art-stage-render';
import * as StageWebGl from '@repo/workout/ui/art-stage-webgl';
import * as Cut3dConfig from '@repo/workout/ui/kinetic-cut3d-config';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect } from 'effect';
import { Component, Mount } from 'effect/ui';

const TRANSITION_DURATION_MS = 460;

type StageTransitionState = {
  readonly fromPose: Pose;
  readonly fromFraming: ClipFraming;
  readonly fromYaw: number;
  readonly toYaw: number;
  readonly startedAtMs: number;
  readonly durationMs: number;
};

function syncLiveCadence(
  clip: CachedArtClip['clip'],
  liveCadenceRpm: number | null | undefined,
  seconds: number,
) {
  if (!clip.ride || !clip.track) {
    return;
  }
  const liveRpm =
    liveCadenceRpm !== undefined && liveCadenceRpm !== null && liveCadenceRpm > 0
      ? liveCadenceRpm
      : null;
  clip.track.setLiveRpm(liveRpm, seconds);
}

function shouldRestartLoop(
  prev: { readonly paused: boolean; readonly darkMode: boolean; readonly speedMultiplier: number },
  next: { readonly paused: boolean; readonly darkMode: boolean; readonly speedMultiplier: number },
): boolean {
  return (
    prev.paused !== next.paused ||
    prev.darkMode !== next.darkMode ||
    prev.speedMultiplier !== next.speedMultiplier
  );
}

export const artStageCanvasMount = Mount.make(
  'WorkoutArtStageCanvas',
  { args: StageClips.ArtStageMountArgs },
  (node: unknown, initialArgs, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLCanvasElement)) {
        return Component.noop;
      }
      const win = node.ownerDocument.defaultView;
      if (!win) {
        return Component.noop;
      }
      let gl = node.getContext('webgl2', {
        antialias: true,
        alpha: false,
        depth: true,
        powerPreference: 'high-performance',
      });
      const fallback = gl
        ? node.parentElement?.querySelector<HTMLCanvasElement>('[data-stage-fallback]')
        : node;
      const api = yield* WorkoutApi.WorkoutApi;

      let disposed = false;
      let view = { visible: true, reduced: false };
      let currentArgs = initialArgs;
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
      const stageRoot = node.closest('[data-art-stage-root]') ?? node.parentElement;
      const retry = stageRoot?.querySelector<HTMLElement>('[data-stage-retry]');
      const textEl = stageRoot?.querySelector('[data-stage-telemetry-line]');
      const fillEl = stageRoot?.querySelector<HTMLElement>('[data-stage-phase-fill]');
      const calloutWrap = stageRoot?.querySelector<HTMLElement>('[data-stage-callout-wrap]');
      const calloutLine = stageRoot?.querySelector<SVGPathElement>('[data-stage-callout-line]');
      const calloutDot = stageRoot?.querySelector<SVGCircleElement>('[data-stage-callout-dot]');
      const calloutLabel = stageRoot?.querySelector<HTMLElement>('[data-stage-callout-label]');
      const silPaths = stageRoot
        ? [...stageRoot.querySelectorAll<SVGPathElement>('[data-stage-muscle-sil]')]
        : [];
      const regPaths = stageRoot
        ? [...stageRoot.querySelectorAll<SVGPathElement>('[data-stage-muscle-region]')]
        : [];

      const syncStageMuscleMap = (muscles: MuscleActivationProfile, darkMode: boolean) => {
        if (regPaths.length === 0) {
          return;
        }
        const snap = MuscleMap.evaluateMuscleMap(
          muscles,
          Cut3dConfig.HARVESTED_CUT3D_CONFIG.tensionGain,
        );
        const silFill = MuscleMap.silhouetteFillColor(darkMode);
        for (const p of silPaths) {
          p.setAttribute('fill', silFill);
        }
        for (const p of regPaths) {
          p.setAttribute(
            'fill',
            MuscleMap.resolveRegionFillColor(p.dataset['stageMuscleRegion'], snap, darkMode),
          );
        }
      };

      const syncCallout = (leader: ScreenCalloutLeader | null) => {
        if (!calloutWrap || !calloutLine || !calloutDot || !calloutLabel) {
          return;
        }
        if (!leader) {
          calloutWrap.hidden = true;
          return;
        }
        calloutWrap.hidden = false;
        const ax = leader.anchorX.toFixed(1);
        const ay = leader.anchorY.toFixed(1);
        const ex = leader.elbowX.toFixed(1);
        const ey = leader.elbowY.toFixed(1);
        const endX = leader.endX.toFixed(1);
        calloutLine.setAttribute('d', `M ${ax} ${ay} L ${ex} ${ey} L ${endX} ${ey}`);
        calloutDot.setAttribute('cx', ax);
        calloutDot.setAttribute('cy', ay);
        if (calloutLabel.textContent !== leader.label) {
          calloutLabel.textContent = leader.label;
        }
        calloutLabel.style.transform = `translate3d(${leader.labelX.toFixed(1)}px, ${leader.labelY.toFixed(1)}px, 0)`;
      };

      const syncHudTelemetry = ({ text, progress }: ReturnType<typeof StageCanvas.formReadout>) => {
        if (textEl && textEl.textContent !== text) {
          textEl.textContent = text;
        }
        if (fillEl) {
          fillEl.style.transform = `scaleX(${Math.max(0, Math.min(1, progress)).toFixed(3)})`;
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

      const drawAt = (seconds: number, nowMs: number) => {
        if (!active || disposed) {
          return;
        }
        const dpr = Math.min(2, win.devicePixelRatio || 1);
        const { width, height } = StageCanvas.resize(node, dpr);
        syncLiveCadence(active.clip, currentArgs.liveCadenceRpm, seconds);
        const trans = resolveTransitionFrame(active, nowMs);
        const scene = {
          clip: active.clip,
          framing: trans.framing,
          seconds,
          yaw: effectiveYaw(nowMs),
          width,
          height,
          variant: currentArgs.variant,
          darkMode: currentArgs.darkMode,
          warmAura: currentArgs.warmAura,
          ghostClip: ghost?.clip ?? null,
          ghostFraming: ghost?.framing ?? null,
          transitionFromPose: trans.pose,
          transitionProgress: trans.progress,
        };
        let phase =
          gl && !gl.isContextLost()
            ? StageWebGl.paintWebGlArtStage({ ...scene, gl, dpr, onCallout: syncCallout })
            : null;
        if (phase === null) {
          // A canvas that acquired WebGL cannot switch to a 2D context.
          gl = null;
          const ctx = fallback?.getContext('2d');
          if (!fallback || !ctx) {
            active = null;
            StageCanvas.show(node, 'error');
            return;
          }
          if (fallback.width !== node.width || fallback.height !== node.height) {
            fallback.width = node.width;
            fallback.height = node.height;
          }
          fallback.hidden = false;
          ctx.save();
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, width, height);
          phase = ArtStageRender.paintArtDirectedStage({
            ...scene,
            ctx,
            localizedMuscles: true,
            still: view.reduced || currentArgs.paused,
            onCallout: syncCallout,
          });
          ctx.restore();
        }
        node.dataset['stageRenderer'] = gl ? 'webgl2' : 'canvas2d';
        syncStageMuscleMap(phase.muscles, currentArgs.darkMode);
        syncHudTelemetry(
          StageCanvas.formReadout(active.clip, trans.progress < 1 ? null : phase, {
            paused: currentArgs.paused,
            reduced: view.reduced,
          }),
        );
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

      const syncReducedMotion = () => {
        if (
          win.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true &&
          !view.reduced
        ) {
          view = { ...view, reduced: true };
        }
      };

      const startLoop = () => {
        stopLoop();
        if (!active || disposed || !view.visible) {
          return;
        }
        syncReducedMotion();
        const nowPerf = win.performance.now();
        if (view.reduced || currentArgs.paused) {
          transition = null;
          yawVelocity = 0;
          if (view.reduced) {
            parallaxYaw = 0;
            elapsedS = StageClips.heroElapsedFor(active.clip);
          }
          drawAt(elapsedS, nowPerf);
          return;
        }
        lastFrameTs = null;
        const tick = (ts: number) => {
          if (disposed || !active) {
            rafId = null;
            return;
          }
          if (win.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true) {
            view = { ...view, reduced: true };
            startLoop();
            return;
          }
          const dt = lastFrameTs === null ? 0 : Math.max(0, (ts - lastFrameTs) / 1000);
          lastFrameTs = ts;

          const speed = Math.max(0.15, currentArgs.speedMultiplier || 1);
          elapsedS += dt * speed;
          if (drag === null && Math.abs(yawVelocity) > 0.2) {
            const decay = Math.exp(-dt * 5.8);
            userYawOffset += (yawVelocity * (1 - decay)) / 5.8;
            yawVelocity *= decay;
          } else if (drag === null) {
            yawVelocity = 0;
          }
          if (drag === null && transition === null) {
            parallaxYaw = Math.sin(ts * 0.00065) * 3.8;
          }

          drawAt(elapsedS, ts);
          rafId = win.requestAnimationFrame(tick);
        };
        drawAt(elapsedS, nowPerf);
        rafId = win.requestAnimationFrame(tick);
      };

      const activate = (loaded: CachedArtClip, previous: CachedArtClip | null) => {
        if (previous !== loaded) {
          const nextYaw =
            Skeleton.CAMERA_YAW[loaded.clip.camera] ?? Skeleton.CAMERA_YAW.three_quarter;
          if (previous && !view.reduced && !currentArgs.paused) {
            const nowMs = win.performance.now();
            transition = {
              fromPose: StageMotion.evaluateRefinedStageSample(previous.clip, elapsedS).pose,
              fromFraming: previous.framing,
              fromYaw: effectiveYaw(nowMs),
              toYaw: nextYaw,
              startedAtMs: nowMs,
              durationMs: TRANSITION_DURATION_MS,
            };
          } else {
            transition = null;
          }
          baseYaw = nextYaw;
          userYawOffset = 0;
          yawVelocity = 0;
          parallaxYaw = 0;
          elapsedS = StageClips.liveStartElapsedFor(loaded.clip);
        }
        active = loaded;
        ghost = null;
        startLoop();
      };

      const syncClip = (next: typeof initialArgs) =>
        Effect.gen(function* () {
          const prevArgs = currentArgs;
          const prevActive = active;
          const prevKey = StageClips.cacheKeyFor(prevArgs);
          const nextKey = StageClips.cacheKeyFor(next);
          currentArgs = next;

          if (prevActive !== null && prevKey === nextKey) {
            if (shouldRestartLoop(prevArgs, next)) {
              startLoop();
            }
            return;
          }

          const retrying = node.ownerDocument.activeElement === retry;
          const cachedMain = StageClips.getCachedArtClip(nextKey);
          if (cachedMain === undefined) {
            stopLoop();
            active = null;
            transition = null;
            syncCallout(null);
            StageCanvas.show(node, 'loading');
          }

          const loadedMain = yield* StageClips.loadArtClip(api, next);
          if (disposed) {
            return;
          }
          const restoreFocus =
            retrying && node.ownerDocument.activeElement === node.ownerDocument.body;
          if (!loadedMain) {
            syncCallout(null);
            StageCanvas.show(node, 'error');
            if (restoreFocus) {
              retry?.focus({ preventScroll: true });
            }
            return;
          }
          StageCanvas.show(node, 'ready');
          if (restoreFocus) {
            node.focus({ preventScroll: true });
          }

          activate(loadedMain, prevActive);
          if (next.preload.length > 0) {
            yield* Effect.forkScoped(StageClips.preloadSpecs(api, next.preload));
          }
          // The next movement is optional. Never delay the active demonstration for it.
          if (next.ghost) {
            ghost = yield* StageClips.loadArtClip(api, next.ghost);
            if (ghost && view.visible && (view.reduced || next.paused)) {
              drawAt(elapsedS, win.performance.now());
            }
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
          if (Math.abs(yawVelocity) > 0.5 && rafId === null && !view.reduced) {
            startLoop();
          }
        }
      };

      const unobserve = StageCanvas.observe(node, {
        onChange: (state) => {
          view = state;
          startLoop();
        },
        rotate: (delta) => {
          transition = null;
          yawVelocity = 0;
          userYawOffset = FigureGeometry.normalizeOrbitYaw(userYawOffset + delta);
          drawAt(elapsedS, win.performance.now());
        },
      });

      node.addEventListener('pointerdown', onPointerDown);
      node.addEventListener('pointermove', onPointerMove);
      node.addEventListener('pointerup', onPointerUp);
      node.addEventListener('pointercancel', onPointerUp);
      node.addEventListener('webglcontextlost', startLoop);

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          disposed = true;
          stopLoop();
          node.removeEventListener('pointerdown', onPointerDown);
          node.removeEventListener('pointermove', onPointerMove);
          node.removeEventListener('pointerup', onPointerUp);
          node.removeEventListener('pointercancel', onPointerUp);
          node.removeEventListener('webglcontextlost', startLoop);
          unobserve();
        }),
      );

      yield* StageCanvas.followSelection(retry, changes, syncClip);

      return Component.noop;
    }),
);
