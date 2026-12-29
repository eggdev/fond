import type { ScreenCalloutLeader } from '@repo/workout/ui/art-stage-mesh-props';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import * as MuscleMap from '@repo/workout/ui/art-stage-muscle-map';
import type { MuscleActivationProfile } from '@repo/workout/ui/art-stage-muscles';
import * as Cut3dConfig from '@repo/workout/ui/kinetic-cut3d-config';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as Vec from '@repo/workout/ui/mannequin-vec';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Command, Mount, UiSchema } from 'effect/ui';

import * as LabConfig from '@/src/gallery-lab-kinetic-config';
import * as LabRender from '@/src/gallery-lab-kinetic-render';

const SAVED_PATH = 'apps/web/src/gallery-lab-kinetic-saved.json';

export const LabMessage = UiSchema.TaggedEnum({
  SelectedMode: { mode: Schema.Literals(Cut3dConfig.CUT3D_MODES) },
  SelectedExercise: { exerciseId: Schema.Literals(LabConfig.KINETIC_EXERCISES) },
  SelectedCameraView: { view: Schema.Literals(LabConfig.CAMERA_VIEWS) },
  AdjustedZoom: { delta: Schema.Number },
  ToggledAutoOrbit: {},
  ToggledDarkMode: {},
  ToggledPause: {},
  ToggledSlowMo: {},
  RolledSeed: {},
  ChangedKnob: { key: Schema.Literals(Cut3dConfig.CUT3D_KNOB_KEYS), value: Schema.Number },
  ClickedSave: {},
  SaveCompleted: { notice: Schema.String },
  RecalledConfig: { config: Cut3dConfig.KineticCut3dConfigSchema },
});

const CanvasMountArgs = {
  config: Cut3dConfig.KineticCut3dConfigSchema,
  exerciseId: Schema.Literals(LabConfig.KINETIC_EXERCISES),
  paused: Schema.Boolean,
  slowMo: Schema.Boolean,
  autoOrbit: Schema.Boolean,
  targetYawDeg: Schema.Number,
  targetPitchDeg: Schema.Number,
  zoom: Schema.Number,
  cameraNonce: Schema.Number,
  interactive: Schema.Boolean,
};

export const LabCanvasMount = Mount.makeStream(
  'KineticCut3dLabCanvas',
  { args: CanvasMountArgs },
  (node: unknown, initialArgs, changes) =>
    Stream.callback<typeof LabMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLCanvasElement)) {
          return;
        }
        const win = node.ownerDocument.defaultView;
        if (!win) {
          return;
        }
        let gl = node.getContext('webgl2', {
          antialias: true,
          alpha: false,
          depth: true,
          powerPreference: 'high-performance',
        });
        const fallbackCanvas = gl
          ? node.parentElement?.querySelector<HTMLCanvasElement>('[data-kinetic-fallback]')
          : node;

        let current = initialArgs;
        let disposed = false;
        let rafId: number | null = null;
        let lastTs: number | null = null;
        let elapsedS = 0.56;
        let yawDeg = initialArgs.targetYawDeg;
        let pitchDeg = initialArgs.targetPitchDeg;
        let springYawGoal = initialArgs.targetYawDeg;
        let springPitchGoal = initialArgs.targetPitchDeg;
        let manualOverride = false;
        let lastCameraNonce = initialArgs.cameraNonce;

        let drag: {
          id: number;
          startX: number;
          startY: number;
          startYaw: number;
          startPitch: number;
          moved: boolean;
        } | null = null;

        const root = node.closest('[data-kinetic-stage]');
        const telemetryEl = root?.querySelector('[data-kinetic-telemetry]');
        const calloutWrap = root?.querySelector<HTMLElement>('[data-kinetic-callout-wrap]');
        const calloutLine = root?.querySelector<SVGPathElement>('[data-kinetic-callout-line]');
        const calloutDot = root?.querySelector<SVGCircleElement>('[data-kinetic-callout-dot]');
        const calloutLabel = root?.querySelector<HTMLElement>('[data-kinetic-callout-label]');
        const mainMusclesEl = root?.querySelector<HTMLElement>('[data-kinetic-main-muscles]');
        const helpsMusclesEl = root?.querySelector<HTMLElement>('[data-kinetic-helps-muscles]');
        const silPaths = root
          ? [...root.querySelectorAll<SVGPathElement>('[data-muscle-sil]')]
          : [];
        const regPaths = root
          ? [...root.querySelectorAll<SVGPathElement>('[data-muscle-region]')]
          : [];

        const syncMuscleMap = (
          muscles: MuscleActivationProfile,
          darkMode: boolean,
          gain: number,
        ) => {
          if (!current.interactive || regPaths.length === 0) {
            return;
          }
          const snap = MuscleMap.evaluateMuscleMap(muscles, gain);
          const silFill = MuscleMap.silhouetteFillColor(darkMode);
          for (const p of silPaths) {
            p.setAttribute('fill', silFill);
          }
          for (const p of regPaths) {
            p.setAttribute(
              'fill',
              MuscleMap.resolveRegionFillColor(p.dataset['muscleRegion'], snap, darkMode),
            );
          }
          if (mainMusclesEl) {
            const txt =
              snap.mainLabels.length > 0 ? snap.mainLabels.join(', ') : 'Postural stabilizer';
            if (mainMusclesEl.textContent !== txt) {
              mainMusclesEl.textContent = txt;
            }
          }
          if (helpsMusclesEl) {
            const txt = snap.helpsLabels.length > 0 ? snap.helpsLabels.join(', ') : '—';
            if (helpsMusclesEl.textContent !== txt) {
              helpsMusclesEl.textContent = txt;
            }
          }
        };

        const syncCallout = (leader: ScreenCalloutLeader | null) => {
          if (
            !current.interactive ||
            !calloutWrap ||
            !calloutLine ||
            !calloutDot ||
            !calloutLabel
          ) {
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

        const drawFrame = () => {
          const dpr = Math.min(2, win.devicePixelRatio || 1);
          const rect = node.getBoundingClientRect();
          const w = Math.max(120, Math.round(rect.width || 360));
          const h = Math.max(120, Math.round(rect.height || 240));
          const pw = Math.round(w * dpr);
          const ph = Math.round(h * dpr);
          if (node.width !== pw || node.height !== ph) {
            node.width = pw;
            node.height = ph;
          }

          const sceneInput = {
            exerciseId: current.exerciseId,
            seconds: elapsedS,
            yawOffsetDeg: yawDeg,
            pitchDeg,
            zoom: current.zoom,
            width: w,
            height: h,
            dpr,
          };
          const calloutCb = current.interactive ? syncCallout : undefined;

          let phase =
            gl && !gl.isContextLost()
              ? LabRender.renderKinetic3dWebGl(gl, sceneInput, current.config, calloutCb)
              : null;

          if (phase === null) {
            gl = null;
            const ctx = fallbackCanvas?.getContext('2d');
            if (!fallbackCanvas || !ctx) {
              return;
            }
            if (fallbackCanvas.width !== pw || fallbackCanvas.height !== ph) {
              fallbackCanvas.width = pw;
              fallbackCanvas.height = ph;
            }
            fallbackCanvas.hidden = false;
            ctx.save();
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, w, h);
            phase = LabRender.renderKinetic3dVector(ctx, sceneInput, current.config, calloutCb);
            ctx.restore();
          }

          if (current.interactive && telemetryEl) {
            const nextText = `${phase.muscles.feelLabel} · ${phase.phaseLabel} · ${phase.breathCue}`;
            if (telemetryEl.textContent !== nextText) {
              telemetryEl.textContent = nextText;
            }
          }
          syncMuscleMap(phase.muscles, current.config.darkMode, current.config.tensionGain);
        };

        const stop = () => {
          if (rafId !== null) {
            win.cancelAnimationFrame(rafId);
            rafId = null;
          }
        };

        const start = () => {
          stop();
          if (disposed) {
            return;
          }
          drawFrame();
          if (current.paused && !current.autoOrbit) {
            return;
          }
          lastTs = null;
          const tick = (ts: number) => {
            if (disposed) {
              return;
            }
            const dt = lastTs === null ? 0 : Math.min(0.08, Math.max(0, (ts - lastTs) / 1000));
            lastTs = ts;
            if (!current.paused) {
              elapsedS += dt * (current.slowMo ? 0.5 : 1);
            }
            if (drag === null) {
              if (current.autoOrbit) {
                yawDeg = FigureGeometry.normalizeOrbitYaw(yawDeg + dt * 22);
                springYawGoal = yawDeg;
              } else if (!manualOverride) {
                const alpha = 1 - Math.exp(-dt * 11);
                yawDeg += StageMotion.shortestAngleDelta(yawDeg, springYawGoal) * alpha;
                pitchDeg += (springPitchGoal - pitchDeg) * alpha;
              }
            }
            drawFrame();
            rafId = win.requestAnimationFrame(tick);
          };
          rafId = win.requestAnimationFrame(tick);
        };

        const onPointerDown = (e: PointerEvent) => {
          if (!current.interactive || !e.isPrimary) {
            return;
          }
          drag = {
            id: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            startYaw: yawDeg,
            startPitch: pitchDeg,
            moved: false,
          };
          node.style.cursor = 'grabbing';
          try {
            node.setPointerCapture(e.pointerId);
          } catch {
            // Synthetic events may lack active pointer capture.
          }
        };
        const onPointerMove = (e: PointerEvent) => {
          if (!drag || drag.id !== e.pointerId) {
            return;
          }
          const dx = e.clientX - drag.startX;
          const dy = e.clientY - drag.startY;
          if (Math.hypot(dx, dy) > 5) {
            drag.moved = true;
          }
          if (drag.moved) {
            manualOverride = true;
            const w = Math.max(160, node.getBoundingClientRect().width || 360);
            yawDeg = FigureGeometry.orbitYaw(drag.startYaw, dx, w);
            pitchDeg = Vec.clamp(drag.startPitch + dy * 0.22, -22, 46);
            springYawGoal = yawDeg;
            springPitchGoal = pitchDeg;
            if (rafId === null) {
              drawFrame();
            }
          }
        };
        const onPointerUp = (e: PointerEvent) => {
          if (!drag || drag.id !== e.pointerId) {
            return;
          }
          const wasClick = !drag.moved;
          drag = null;
          node.style.cursor = 'grab';
          if (wasClick) {
            Queue.offerUnsafe(queue, LabMessage.RolledSeed());
          }
        };
        const onWheel = (e: WheelEvent) => {
          if (!current.interactive) {
            return;
          }
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.1 : -0.1;
          Queue.offerUnsafe(queue, LabMessage.AdjustedZoom({ delta }));
        };
        const onKeyDown = (e: KeyboardEvent) => {
          if (!current.interactive) {
            return;
          }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            manualOverride = true;
            yawDeg = FigureGeometry.normalizeOrbitYaw(yawDeg + (e.key === 'ArrowLeft' ? -15 : 15));
            springYawGoal = yawDeg;
            drawFrame();
          } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            manualOverride = true;
            pitchDeg = Vec.clamp(pitchDeg + (e.key === 'ArrowUp' ? 6 : -6), -22, 46);
            springPitchGoal = pitchDeg;
            drawFrame();
          } else if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            Queue.offerUnsafe(queue, LabMessage.RolledSeed());
          }
        };

        node.addEventListener('pointerdown', onPointerDown);
        node.addEventListener('pointermove', onPointerMove);
        node.addEventListener('pointerup', onPointerUp);
        node.addEventListener('pointercancel', onPointerUp);
        node.addEventListener('wheel', onWheel, { passive: false });
        node.addEventListener('keydown', onKeyDown);

        start();

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            disposed = true;
            stop();
            node.removeEventListener('pointerdown', onPointerDown);
            node.removeEventListener('pointermove', onPointerMove);
            node.removeEventListener('pointerup', onPointerUp);
            node.removeEventListener('pointercancel', onPointerUp);
            node.removeEventListener('wheel', onWheel);
            node.removeEventListener('keydown', onKeyDown);
          }),
        );

        yield* Stream.runForEach(changes, (nextArgs) =>
          Effect.sync(() => {
            const loopChanged =
              current.paused !== nextArgs.paused || current.autoOrbit !== nextArgs.autoOrbit;
            if (nextArgs.cameraNonce !== lastCameraNonce) {
              lastCameraNonce = nextArgs.cameraNonce;
              manualOverride = false;
              springYawGoal = nextArgs.targetYawDeg;
              springPitchGoal = nextArgs.targetPitchDeg;
              if (nextArgs.paused && !nextArgs.autoOrbit) {
                yawDeg = nextArgs.targetYawDeg;
                pitchDeg = nextArgs.targetPitchDeg;
              }
            }
            current = nextArgs;
            if (loopChanged) {
              start();
            } else {
              drawFrame();
            }
          }),
        );
      }),
    ),
);

export class SaveKineticConfig extends Command.Service<SaveKineticConfig>()(
  'lab/SaveKineticConfig',
  {
    args: { config: Cut3dConfig.KineticCut3dConfigSchema },
    success: Schema.String,
  },
) {
  static readonly layer = this.toLayer(
    Effect.succeed(({ config }) =>
      Effect.promise(async () => {
        const json = `${JSON.stringify(config, null, 2)}\n`;
        try {
          await globalThis.navigator?.clipboard?.writeText(json);
        } catch {
          // Clipboard may require focus in headless frames.
        }
        if (import.meta.hot) {
          import.meta.hot.send('fond:save-kinetic-taste', config);
          return `Wrote ${SAVED_PATH} + copied JSON`;
        }
        return `Copied config JSON (seed ${config.seed}) to clipboard`;
      }),
    ),
  );
}
