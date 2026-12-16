import * as BlockActivityTerrainState from '@repo/design-system/ui/block-activity-terrain-state';
import * as BlockTerrainScene from '@repo/design-system/ui/block-terrain-scene';
import type { Hit } from '@repo/design-system/ui/block-terrain-scene';
import { terrainKeyMessage } from '@repo/design-system/ui/web/internal/block-terrain-keys';
import * as BlockTerrainPaint from '@repo/design-system/ui/web/internal/block-terrain-paint';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

const Cam = {
  yaw: Schema.Number,
  pitch: Schema.Number,
  zoom: Schema.Number,
  x: Schema.Number,
  y: Schema.Number,
};

/** How far a press may wander before it counts as a drag, in pixels. */
const SLOP = 4;

/**
 * Draws the terrain on its canvas and turns the pointer, the wheel and the
 * keys into messages. The picture is a function of the arguments: the Model
 * eases the view and the canvas draws whatever it is given, so nothing here
 * keeps a loop of its own.
 */
export const terrainCanvas = Mount.makeStream(
  'BlockActivityTerrainCanvas',
  {
    args: {
      counts: Schema.Array(Schema.Array(Schema.Number)),
      max: Schema.Number,
      peakHour: Schema.Number,
      open: Schema.Array(Schema.Tuple([Schema.Number, Schema.Number])),
      /** Short day names, Monday first, and the axis name of each hour. */
      days: Schema.Array(Schema.String),
      hours: Schema.Array(Schema.String),
      mode: Schema.Literals(['terrain', 'heatmap']),
      cell: Schema.String,
      flown: Schema.Boolean,
      flat: Schema.Number,
      ...Cam,
    },
  },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockActivityTerrainState.BlockActivityTerrainMessage.Type>((queue) => {
      const send = (message: typeof BlockActivityTerrainState.BlockActivityTerrainMessage.Type) =>
        Queue.offerUnsafe(queue, message);
      return Effect.gen(function* () {
        const g = node instanceof HTMLCanvasElement ? node.getContext('2d') : null;
        if (!(node instanceof HTMLCanvasElement) || g === null) {
          return;
        }
        let cur = first;
        let hits: ReadonlyArray<Hit> = [];
        let hover = '';
        let size = { width: 1, height: 1, dpr: 1 };
        const abort = new AbortController();
        const listen = { signal: abort.signal };

        const draw = () => {
          const scene = BlockTerrainScene.terrainScene({
            counts: cur.counts,
            max: cur.max,
            open: cur.open,
            paint: {
              stops: [1, 2, 3, 4, 5].map((n) =>
                BlockTerrainPaint.cssColor(node, `var(--data-scale-${n})`),
              ),
              dimTo: BlockTerrainPaint.cssColor(node, 'var(--surface)'),
              days: cur.days,
              hour: (hour) => cur.hours[hour] ?? '',
            },
            view: cur,
            flat: cur.flat,
            width: size.width,
            height: size.height,
            cell: cur.cell,
            dim: cur.flown && cur.mode === 'terrain',
          });
          ({ hits } = scene);
          const { dpr, width, height } = size;
          g.setTransform(dpr, 0, 0, dpr, 0, 0);
          g.clearRect(0, 0, width, height);
          BlockTerrainPaint.paintTerrain(g, scene, {
            fg: BlockTerrainPaint.cssColor(node, 'var(--fg)'),
            muted: BlockTerrainPaint.cssColor(node, 'var(--fg-muted)'),
            font: `400 14px ${getComputedStyle(node).fontFamily}`,
            dim: cur.flown && cur.mode === 'terrain',
          });
        };
        const measure = () => {
          const rect = node.getBoundingClientRect();
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          size = {
            width: Math.max(1, Math.round(rect.width)),
            height: Math.max(1, Math.round(rect.height)),
            dpr,
          };
          node.width = Math.round(size.width * dpr);
          node.height = Math.round(size.height * dpr);
          draw();
        };
        const local = (event: PointerEvent | WheelEvent) => {
          const rect = node.getBoundingClientRect();
          return { x: event.clientX - rect.left, y: event.clientY - rect.top };
        };
        const canRotate = () => cur.mode !== 'heatmap';

        const pointers = new Map<number, { x: number; y: number }>();
        let press: { x: number; y: number; moved: boolean } | null = null;
        let dragging = false;
        let pinch = 0;
        const spread = () => {
          const [a, b] = [...pointers.values()];
          return a === undefined || b === undefined ? 0 : Math.hypot(a.x - b.x, a.y - b.y);
        };

        node.addEventListener(
          'pointerdown',
          (event) => {
            if (event.pointerType === 'mouse' && event.button !== 0) {
              return;
            }
            const p = local(event);
            pointers.set(event.pointerId, p);
            node.setPointerCapture(event.pointerId);
            node.focus({ preventScroll: true });
            if (pointers.size === 1) {
              press = { x: p.x, y: p.y, moved: false };
            } else {
              pinch = spread();
              if (press !== null) {
                press.moved = true;
              }
            }
          },
          listen,
        );
        node.addEventListener(
          'pointermove',
          (event) => {
            const p = local(event);
            const prev = pointers.get(event.pointerId);
            if (prev === undefined) {
              const hit = BlockTerrainScene.pickCell(hits, p.x, p.y);
              const key = hit === null ? '' : BlockTerrainScene.cellKey(hit.day, hit.hour);
              if (key !== hover) {
                hover = key;
                send(
                  BlockActivityTerrainState.BlockActivityTerrainMessage.Highlight({ cell: key }),
                );
              }
              return;
            }
            pointers.set(event.pointerId, p);
            if (pointers.size >= 2) {
              const d = spread();
              if (pinch > 0 && d > 0) {
                send(
                  BlockActivityTerrainState.BlockActivityTerrainMessage.Pinch({
                    factor: d / pinch,
                  }),
                );
              }
              pinch = d;
              return;
            }
            if (press === null) {
              return;
            }
            if (!press.moved && Math.hypot(p.x - press.x, p.y - press.y) > SLOP) {
              press.moved = true;
              dragging = canRotate();
            }
            if (press.moved && dragging) {
              send(
                BlockActivityTerrainState.BlockActivityTerrainMessage.Turn({
                  dx: p.x - prev.x,
                  dy: p.y - prev.y,
                }),
              );
            }
          },
          listen,
        );
        const release = (event: PointerEvent, cancelled: boolean) => {
          if (!pointers.delete(event.pointerId)) {
            return;
          }
          if (pointers.size === 0) {
            const was = press;
            press = null;
            if (dragging) {
              dragging = false;
            } else if (was !== null && !was.moved && !cancelled) {
              const hit = BlockTerrainScene.pickCell(hits, was.x, was.y);
              if (hit === null) {
                if (cur.flown) {
                  send(BlockActivityTerrainState.BlockActivityTerrainMessage.Reset());
                }
              } else {
                const cell = BlockTerrainScene.cellKey(hit.day, hit.hour);
                send(
                  cur.mode === 'heatmap'
                    ? BlockActivityTerrainState.BlockActivityTerrainMessage.Highlight({ cell })
                    : BlockActivityTerrainState.BlockActivityTerrainMessage.FlyIn({ cell }),
                );
              }
            }
          }
          pinch = 0;
        };
        node.addEventListener('pointerup', (event) => release(event, false), listen);
        node.addEventListener('pointercancel', (event) => release(event, true), listen);
        node.addEventListener(
          'pointerleave',
          (event) => {
            if (!pointers.has(event.pointerId) && hover !== '') {
              hover = '';
              send(BlockActivityTerrainState.BlockActivityTerrainMessage.Highlight({ cell: '' }));
            }
          },
          listen,
        );
        node.addEventListener(
          'wheel',
          (event) => {
            // A plain wheel scrolls the page; a focused canvas or a pinch (ctrl) zooms.
            if (!(event.ctrlKey || event.metaKey || document.activeElement === node)) {
              return;
            }
            event.preventDefault();
            send(
              BlockActivityTerrainState.BlockActivityTerrainMessage.ZoomBy({
                factor: Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0016)),
              }),
            );
          },
          { signal: abort.signal, passive: false },
        );
        node.addEventListener(
          'keydown',
          (event) => {
            const message = terrainKeyMessage(cur, event);
            if (message !== undefined) {
              event.preventDefault();
              send(message);
            }
          },
          listen,
        );

        const observer = new ResizeObserver(measure);
        observer.observe(node);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            abort.abort();
            observer.disconnect();
          }),
        );
        measure();
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            cur = next;
            draw();
          }),
        );
      });
    }),
);
