import * as BlockSemanticZoomState from '@repo/design-system/ui/block-semantic-zoom-state';
import type { Cam } from '@repo/design-system/ui/block-semantic-zoom-state';
import * as BlockSemanticZoomWorld from '@repo/design-system/ui/block-semantic-zoom-world';
import * as BlockSemanticZoomRegistry from '@repo/design-system/ui/web/internal/block-semantic-zoom-registry';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export const SemanticZoomCamera = Mount.makeStream(
  'BlockSemanticZoomCamera',
  { args: { world: Schema.String } },
  (root: unknown, first) =>
    Stream.callback<typeof BlockSemanticZoomState.BlockSemanticZoomMessage.Type>((queue) =>
      Effect.gen(function* () {
        const found = BlockSemanticZoomRegistry.semanticWorldById(first.world);
        if (!(root instanceof HTMLElement) || found === undefined) {
          return;
        }
        const w = found;
        const app = root.querySelector<HTMLElement>('[data-map]');
        const svg = app?.querySelector<SVGSVGElement>('svg');
        const readout = root.querySelector<HTMLElement>('[data-zoom-label]');
        if (!app || !svg || !readout) {
          return;
        }

        const lods = [...svg.querySelectorAll<SVGElement>('[data-lod]')].map((el) => ({
          el,
          kind: el.dataset['lod'] ?? '',
          unit: Number(el.dataset['u'] ?? 0),
        }));

        let cam: Cam = { x: 0, y: 0, w: BlockSemanticZoomWorld.WORLD_W };
        let target = cam;
        let selected = 'team-0';
        let focus = 'root';
        let touring = false;
        let rafId: number | undefined;
        let tourTimer: ReturnType<typeof setTimeout> | undefined;
        let idleTimer: ReturnType<typeof setTimeout> | undefined;
        let width = svg.getBoundingClientRect().width || 706;

        const publish = () => {
          Queue.offerUnsafe(
            queue,
            BlockSemanticZoomState.BlockSemanticZoomMessage.State({
              selected,
              focus,
              zoom: BlockSemanticZoomState.zoomText(cam),
              touring,
            }),
          );
        };

        const paint = () => {
          const ppu = width / cam.w;
          for (const l of lods) {
            const o = BlockSemanticZoomState.lodOpacity(l.kind, l.unit, ppu);
            l.el.style.opacity = String(o);
            if (l.kind === 'tasks') {
              l.el.style.display = o > 0 ? '' : 'none';
            }
          }
          readout.textContent = BlockSemanticZoomState.zoomText(cam);
        };

        const show = (next: Cam) => {
          cam = next;
          svg.setAttribute(
            'viewBox',
            `${next.x} ${next.y} ${next.w} ${next.w * BlockSemanticZoomWorld.ASPECT}`,
          );
          paint();
        };

        const stopFlight = () => {
          if (rafId !== undefined) {
            cancelAnimationFrame(rafId);
            rafId = undefined;
          }
          target = cam;
        };

        const fly = (to: Cam, duration = BlockSemanticZoomState.FLIGHT) => {
          stopFlight();
          const end = BlockSemanticZoomState.limitCam(to);
          target = end;
          const reduced =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (reduced || duration <= 0 || typeof requestAnimationFrame === 'undefined') {
            show(end);
            publish();
            return;
          }
          const from = cam;
          const a = BlockSemanticZoomState.centerOf(from);
          const b = BlockSemanticZoomState.centerOf(end);
          const lw0 = Math.log(from.w);
          const lw1 = Math.log(end.w);
          let start: number | undefined;
          const tick = (now: number) => {
            start ??= now;
            const raw = Math.min(1, (now - start) / (duration * 1000));
            const t = easeInOutCubic(raw);
            const span = Math.exp(lw0 + (lw1 - lw0) * t);
            const step = BlockSemanticZoomState.camAt(
              a.x + (b.x - a.x) * t,
              a.y + (b.y - a.y) * t,
              span,
            );
            show(raw >= 1 ? end : BlockSemanticZoomState.limitCam(step));
            if (raw < 1) {
              rafId = requestAnimationFrame(tick);
            } else {
              rafId = undefined;
              publish();
            }
          };
          rafId = requestAnimationFrame(tick);
        };

        const flyInto = (id: string, cameFrom?: string) => {
          const n = w.mapNode(id);
          if (n.kind === 'task' && n.parent !== null) {
            focus = n.parent;
            selected = id;
          } else {
            focus = id;
            selected =
              cameFrom !== undefined && n.children.includes(cameFrom)
                ? cameFrom
                : (n.children[0] ?? id);
          }
          fly(BlockSemanticZoomState.frameOf(w, id));
          publish();
        };

        const flyOut = () => {
          if (focus === 'root') {
            if (target.w !== BlockSemanticZoomWorld.WORLD_W || target.x !== 0 || target.y !== 0) {
              flyInto('root', BlockSemanticZoomState.ancestorAt(w, selected, 1));
            }
            return;
          }
          const { parent } = w.mapNode(focus);
          if (parent !== null) {
            flyInto(parent, focus);
          }
        };

        const zoomBy = (factor: number) =>
          fly(BlockSemanticZoomState.zoomAt(target, factor, 0.5, 0.5));

        const stopTour = () => {
          if (tourTimer !== undefined) {
            clearTimeout(tourTimer);
            tourTimer = undefined;
          }
          if (touring) {
            touring = false;
            publish();
          }
        };

        const tourStep = (i: number) => {
          if (i >= BlockSemanticZoomState.TOUR.length) {
            stopTour();
            return;
          }
          const id = BlockSemanticZoomState.TOUR[i];
          if (id) {
            flyInto(id);
          }
          tourTimer = setTimeout(() => tourStep(i + 1), BlockSemanticZoomState.DWELL_MS);
        };

        const startTour = () => {
          stopTour();
          touring = true;
          tourStep(0);
        };

        const ARROW_DIRS: Readonly<globalThis.Record<string, readonly [number, number]>> = {
          ArrowRight: [1, 0],
          ArrowLeft: [-1, 0],
          ArrowDown: [0, 1],
          ArrowUp: [0, -1],
        };
        const moveSelection = (key: string) => {
          const [dx, dy] = ARROW_DIRS[key] ?? [0, 0];
          const best = BlockSemanticZoomState.findSiblingNode(w, selected, dx, dy);
          if (best === undefined) {
            return;
          }
          selected = best.id;
          const view = { w: target.w, h: target.w * BlockSemanticZoomWorld.ASPECT };
          const inside =
            best.x >= target.x &&
            best.y >= target.y &&
            best.x + best.w <= target.x + view.w &&
            best.y + best.h <= target.y + view.h;
          if (!inside) {
            fly(
              BlockSemanticZoomState.camAt(best.x + best.w / 2, best.y + best.h / 2, target.w),
              0.4,
            );
          }
          publish();
        };

        const onKeyDown = (event: KeyboardEvent) => {
          if (event.target !== app || event.altKey || event.ctrlKey || event.metaKey) {
            return;
          }
          const { key } = event;
          let handled = true;
          if (key === '+' || key === '=') {
            zoomBy(BlockSemanticZoomState.STEP);
          } else if (key === '-' || key === '_') {
            zoomBy(1 / BlockSemanticZoomState.STEP);
          } else if (key === 'Home') {
            flyInto('root', BlockSemanticZoomState.ancestorAt(w, selected, 1));
          } else if (key === 'Escape') {
            flyOut();
          } else if (key === 'Enter' || key === ' ') {
            flyInto(selected);
          } else if (key.startsWith('Arrow')) {
            moveSelection(key);
          } else {
            handled = false;
          }
          if (!handled) {
            return;
          }
          event.preventDefault();
          stopTour();
        };

        const onClick = (event: MouseEvent) => {
          const targetEl = event.target instanceof Element ? event.target : null;
          const btn = targetEl?.closest<HTMLElement>('[data-cmd]');
          if (!btn || !root.contains(btn)) {
            return;
          }
          const { cmd, id } = btn.dataset;
          if (cmd === 'tour') {
            startTour();
            return;
          }
          stopTour();
          if (cmd === 'zoomIn') {
            zoomBy(BlockSemanticZoomState.STEP);
          } else if (cmd === 'zoomOut') {
            zoomBy(1 / BlockSemanticZoomState.STEP);
          } else if (cmd === 'go') {
            if (!id) {
              return;
            }
            const next = w.pathTo(focus).find((n) => n.parent === id)?.id;
            flyInto(id, next);
            requestAnimationFrame(() => {
              if (!btn.isConnected) {
                app.focus({ preventScroll: true });
              }
            });
          }
        };

        const onWheel = (event: WheelEvent) => {
          event.preventDefault();
          stopTour();
          stopFlight();
          const rect = svg.getBoundingClientRect();
          let dy = event.deltaY;
          if (event.deltaMode === 1) {
            dy = event.deltaY * 16;
          } else if (event.deltaMode === 2) {
            dy = event.deltaY * 100;
          }
          const factor = Math.exp(-dy * (event.ctrlKey ? 0.01 : 0.0015));
          show(
            BlockSemanticZoomState.limitCam(
              BlockSemanticZoomState.zoomAt(
                cam,
                factor,
                (event.clientX - rect.left) / (rect.width || 1),
                (event.clientY - rect.top) / (rect.height || 1),
              ),
            ),
          );
          target = cam;
          clearTimeout(idleTimer);
          idleTimer = setTimeout(publish, 180);
        };

        const pointers = new Map<number, { x: number; y: number }>();
        let press: { x: number; y: number; id: string | null; moved: boolean } | null = null;

        const onPointerDown = (event: PointerEvent) => {
          if (event.pointerType === 'mouse' && event.button !== 0) {
            return;
          }
          const targetEl = event.target instanceof Element ? event.target : null;
          if (targetEl?.closest('[data-zoom-controls]') !== null) {
            return;
          }
          stopTour();
          stopFlight();
          pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
          const nodeEl = targetEl?.closest<HTMLElement>('[data-node]');
          press =
            pointers.size === 1
              ? {
                  x: event.clientX,
                  y: event.clientY,
                  id: nodeEl?.dataset['node'] ?? null,
                  moved: false,
                }
              : null;
        };

        const onPointerMove = (event: PointerEvent) => {
          const before = pointers.get(event.pointerId);
          if (before === undefined || press === null) {
            return;
          }
          const rect = svg.getBoundingClientRect();
          pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
          if (!press.moved && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 4) {
            press.moved = true;
            app.dataset['dragging'] = '';
          }
          if (press.moved) {
            const unit = cam.w / (rect.width || 1);
            show(
              BlockSemanticZoomState.limitCam({
                x: cam.x - (event.clientX - before.x) * unit,
                y: cam.y - (event.clientY - before.y) * unit,
                w: cam.w,
              }),
            );
            target = cam;
          }
        };

        const onPointerEnd = (event: PointerEvent) => {
          if (!pointers.delete(event.pointerId)) {
            return;
          }
          const tap =
            press !== null && !press.moved && press.id !== null && event.type === 'pointerup'
              ? press.id
              : null;
          const dragged = press?.moved === true;
          press = null;
          delete app.dataset['dragging'];
          if (tap !== null) {
            flyInto(tap);
          } else if (dragged) {
            publish();
          }
        };

        const resize =
          typeof ResizeObserver === 'undefined'
            ? null
            : new ResizeObserver(() => {
                width = svg.getBoundingClientRect().width || width;
                paint();
              });
        resize?.observe(svg);
        app.addEventListener('keydown', onKeyDown);
        app.addEventListener('wheel', onWheel, { passive: false });
        app.addEventListener('pointerdown', onPointerDown);
        app.addEventListener('pointermove', onPointerMove);
        app.addEventListener('pointerup', onPointerEnd);
        app.addEventListener('pointercancel', onPointerEnd);
        root.addEventListener('click', onClick);
        show(cam);
        publish();

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            resize?.disconnect();
            app.removeEventListener('keydown', onKeyDown);
            app.removeEventListener('wheel', onWheel);
            app.removeEventListener('pointerdown', onPointerDown);
            app.removeEventListener('pointermove', onPointerMove);
            app.removeEventListener('pointerup', onPointerEnd);
            app.removeEventListener('pointercancel', onPointerEnd);
            root.removeEventListener('click', onClick);
            stopFlight();
            clearTimeout(tourTimer);
            clearTimeout(idleTimer);
          }),
        );
      }),
    ),
);
