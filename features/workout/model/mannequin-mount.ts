import * as ClipCache from '@features/workout/model/mannequin-clip-cache';
import type { ClipSpec } from '@features/workout/model/mannequin-clip-cache';
import type { CoachCharacterConfig } from '@repo/workout/types/coach-character';
import type { MotionClip } from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import type { Coach3DRenderer } from '@repo/workout/ui/coach-3d-renderer';
import * as CoachStorage from '@repo/workout/ui/coach-character-storage';
import type * as MannequinBreath from '@repo/workout/ui/mannequin-breath';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

const PreloadClipSpecSchema = Schema.Struct(ClipCache.ClipSpecFields);

export const MannequinMountArgs = {
  ...ClipCache.ClipSpecFields,
  paused: Schema.Boolean,
  preload: Schema.Array(PreloadClipSpecSchema),
};

type MountInput = ClipSpec & {
  readonly paused: boolean;
  readonly preload: ReadonlyArray<ClipSpec>;
};

async function load3DRenderer(
  canvas: HTMLCanvasElement,
  config: CoachCharacterConfig,
  isDark: boolean,
): Promise<Coach3DRenderer | null> {
  try {
    const mod = await import('@repo/workout/ui/coach-3d-renderer');
    return new mod.Coach3DRenderer(canvas, config, isDark);
  } catch {
    return null;
  }
}

function updateBreathDom(
  stageContainer: Element | null,
  breath: MannequinBreath.BreathSnapshot,
): void {
  if (!stageContainer) {
    return;
  }
  const labelEl = stageContainer.querySelector('[data-stage-breath-label]');
  if (labelEl) {
    labelEl.textContent = breath.label;
  }
  const fillEl = stageContainer.querySelector<HTMLElement>('[data-stage-breath-fill]');
  if (fillEl) {
    fillEl.style.width = `${Math.round(breath.fill * 100)}%`;
    fillEl.dataset['phase'] = breath.phase;
  }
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
      if (!win) {
        return Component.noop;
      }
      const api = yield* WorkoutApi.WorkoutApi;

      let disposed = false;
      let currentArgs: MountInput = initialArgs;
      let currentKey = '';
      let activeClip: MotionClip | null = null;
      let activeFraming: ClipFraming | null = null;
      let activeMeta: MannequinBreath.ClipCoachingMeta | null = null;
      let yaw = Skeleton.CAMERA_YAW.three_quarter;
      let pitch = 13;
      let rafId: number | null = null;
      let startTs: number | null = null;
      let elapsedS = 0;

      const supportsWebGL2 = typeof win.WebGL2RenderingContext === 'function';
      let renderer3D: Coach3DRenderer | null = null;
      let ctx2D: CanvasRenderingContext2D | null = supportsWebGL2 ? null : node.getContext('2d');
      if (!supportsWebGL2 && !ctx2D) {
        return Component.noop;
      }

      const reducedMotionQuery =
        typeof win.matchMedia === 'function'
          ? win.matchMedia('(prefers-reduced-motion: reduce)')
          : null;
      const stageContainer = node.closest('[data-stage-root]') ?? node.parentElement;

      const drawAt = (seconds: number) => {
        if (!activeClip || disposed) {
          return;
        }
        const rect = node.getBoundingClientRect();
        const width = Math.max(240, Math.round(rect.width || 360));
        const height = Math.max(200, Math.round(rect.height || 300));
        if (renderer3D && activeMeta) {
          renderer3D.resize(width, height);
          const { breath } = renderer3D.renderFrame(activeClip, activeMeta, seconds, yaw, pitch);
          updateBreathDom(stageContainer, breath);
          return;
        }
        if (!ctx2D) {
          return;
        }
        ClipCache.paint2DFallback(
          node,
          ctx2D,
          activeClip,
          activeFraming,
          seconds,
          yaw,
          width,
          height,
          Math.min(2, win.devicePixelRatio || 1),
        );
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
          drawAt(reduced ? (activeClip.keyTimes[0] ?? 0.4) : elapsedS);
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

      if (supportsWebGL2) {
        yield* Effect.forkScoped(
          Effect.promise(() =>
            load3DRenderer(
              node,
              CoachStorage.loadCoachCharacter(),
              ClipCache.detectDarkDocument(node.ownerDocument),
            ),
          ).pipe(
            Effect.tap((created) =>
              Effect.sync(() => {
                if (disposed) {
                  created?.dispose();
                  return;
                }
                if (created) {
                  renderer3D = created;
                } else {
                  ctx2D = node.getContext('2d');
                }
                if (activeClip) {
                  startLoop();
                }
              }),
            ),
          ),
        );
      }

      const setSpinnerVisible = (visible: boolean) => {
        const spinnerEl = node.parentElement?.querySelector('[data-stage-spinner]');
        if (spinnerEl) {
          spinnerEl.toggleAttribute('hidden', !visible);
        }
      };

      const preloadUpcoming = (specs: ReadonlyArray<ClipSpec>): Effect.Effect<void> => {
        const missing = specs.filter(
          (spec) => !ClipCache.webClipCache.has(ClipCache.clipKeyOf(spec)),
        );
        if (missing.length === 0) {
          return Effect.void;
        }
        return Effect.forEach(missing, (spec) => ClipCache.resolveClip(api, spec), {
          concurrency: 3,
        }).pipe(Effect.asVoid);
      };

      const loadForArgs = (next: MountInput) =>
        Effect.gen(function* () {
          const nextKey = ClipCache.clipKeyOf(next);
          if (nextKey === currentKey && activeClip !== null) {
            setSpinnerVisible(false);
            startLoop();
            yield* Effect.forkScoped(preloadUpcoming(next.preload));
            return;
          }
          currentKey = nextKey;
          elapsedS = 0;
          const cached = ClipCache.webClipCache.get(nextKey);
          if (cached !== undefined) {
            setSpinnerVisible(false);
            activeClip = cached.clip;
            activeFraming = cached.framing;
            activeMeta = cached.meta;
            yaw = Skeleton.CAMERA_YAW[cached.clip.camera] ?? Skeleton.CAMERA_YAW.three_quarter;
            pitch = 13;
            startLoop();
            yield* Effect.forkScoped(preloadUpcoming(next.preload));
            return;
          }
          stopLoop();
          ctx2D?.clearRect(0, 0, node.width, node.height);
          setSpinnerVisible(true);
          const resolved = yield* ClipCache.resolveClip(api, next);
          if (disposed || ClipCache.clipKeyOf(currentArgs) !== nextKey) {
            return;
          }
          setSpinnerVisible(false);
          activeClip = resolved?.clip ?? null;
          activeFraming = resolved?.framing ?? null;
          activeMeta = resolved?.meta ?? null;
          if (resolved) {
            yaw = Skeleton.CAMERA_YAW[resolved.clip.camera] ?? Skeleton.CAMERA_YAW.three_quarter;
            pitch = 13;
            startLoop();
          } else {
            stopLoop();
            ctx2D?.clearRect(0, 0, node.width, node.height);
          }
          yield* Effect.forkScoped(preloadUpcoming(next.preload));
        });

      let drag: {
        readonly id: number;
        readonly startX: number;
        readonly startY: number;
        readonly startYaw: number;
        readonly startPitch: number;
      } | null = null;
      const onPointerDown = (event: PointerEvent) => {
        if (!event.isPrimary) {
          return;
        }
        drag = {
          id: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          startYaw: yaw,
          startPitch: pitch,
        };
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
        const rect = node.getBoundingClientRect();
        const width = Math.max(120, rect.width || 320);
        const height = Math.max(120, rect.height || 260);
        yaw = FigureGeometry.orbitYaw(drag.startYaw, event.clientX - drag.startX, width);
        pitch = Math.max(
          -2,
          Math.min(44, drag.startPitch + ((event.clientY - drag.startY) / height) * 52),
        );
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

      const unsubCoach = CoachStorage.subscribeCoachCharacter((nextCoach) => {
        renderer3D?.applyConfig(nextCoach);
        if (activeClip) {
          drawAt(elapsedS);
        }
      });

      const themeObserver =
        typeof MutationObserver === 'function'
          ? new MutationObserver(() => {
              renderer3D?.setTheme(ClipCache.detectDarkDocument(node.ownerDocument));
            })
          : null;
      themeObserver?.observe(node.ownerDocument.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'data-theme'],
      });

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
          unsubCoach();
          themeObserver?.disconnect();
          resizeObserver?.disconnect();
          node.removeEventListener('pointerdown', onPointerDown);
          node.removeEventListener('pointermove', onPointerMove);
          node.removeEventListener('pointerup', onPointerUp);
          node.removeEventListener('pointercancel', onPointerUp);
          renderer3D?.dispose();
          renderer3D = null;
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
