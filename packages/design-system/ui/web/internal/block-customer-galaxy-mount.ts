import { galaxyLayoutOf } from '@repo/design-system/ui/block-customer-galaxy-layout';
import type { AccountStatus } from '@repo/design-system/ui/block-customer-galaxy-options';
import * as BlockCustomerGalaxyScene from '@repo/design-system/ui/block-customer-galaxy-scene';
import type { GalaxyCamera, GalaxyDot } from '@repo/design-system/ui/block-customer-galaxy-scene';
import * as BlockCustomerGalaxyState from '@repo/design-system/ui/block-customer-galaxy-state';
import type { GalaxyWorld } from '@repo/design-system/ui/block-customer-galaxy-world';
import * as BlockTerrainPaint from '@repo/design-system/ui/web/internal/block-terrain-paint';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

/** How far a press may wander before it counts as a drag, in pixels. */
const SLOP = 4;

/**
 * The accounts each canvas draws, by its component id. The view sets them on
 * every render, so the canvas reads the caller's accounts without carrying
 * all of them in its arguments.
 */
const worlds = new Map<string, GalaxyWorld>();
export const setGalaxyWorld = (id: string, world: GalaxyWorld) => {
  worlds.set(id, world);
};
const EMPTY: GalaxyWorld = { accounts: [], groupings: [], all: '' };

/** The status roles a dot is painted in, resolved on the canvas. */
const STATUS_VAR: Readonly<globalThis.Record<AccountStatus, string>> = {
  healthy: 'var(--success-fg)',
  steady: 'var(--data-1-fill)',
  risk: 'var(--warning-fg)',
  leaving: 'var(--error-fg)',
};

const paint = (
  g: CanvasRenderingContext2D,
  dots: ReadonlyArray<GalaxyDot>,
  ring: { readonly x: number; readonly y: number; readonly r: number } | null,
  labels: ReadonlyArray<{ readonly text: string; readonly x: number; readonly y: number }>,
  ink: string,
  family: string,
  colors: Readonly<globalThis.Record<AccountStatus, string>>,
) => {
  for (const d of dots) {
    g.globalAlpha = d.alpha;
    g.fillStyle = colors[d.status];
    g.beginPath();
    g.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  if (ring !== null) {
    g.strokeStyle = ink;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    g.stroke();
  }
  g.font = `500 13px ${family}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = ink;
  for (const l of labels) {
    g.fillText(l.text, l.x, l.y);
  }
};

/**
 * Draws the cloud on its canvas, one dot at a time from far to near, and
 * turns the pointer into messages: drag turns it, a click flies into a
 * cluster or looks at an account, the wheel zooms while the canvas has focus.
 * The picture is a function of the arguments, so nothing here loops.
 */
export const customerGalaxyCanvas = Mount.makeStream(
  'BlockCustomerGalaxyCanvas',
  {
    args: {
      world: Schema.String,
      group: Schema.String,
      cluster: Schema.String,
      account: Schema.Number,
      yaw: Schema.Number,
      pitch: Schema.Number,
      zoom: Schema.Number,
    },
  },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockCustomerGalaxyState.BlockCustomerGalaxyMessage.Type>((queue) => {
      const send = (message: typeof BlockCustomerGalaxyState.BlockCustomerGalaxyMessage.Type) =>
        Queue.offerUnsafe(queue, message);
      return Effect.gen(function* () {
        const g = node instanceof HTMLCanvasElement ? node.getContext('2d') : null;
        if (!(node instanceof HTMLCanvasElement) || g === null) {
          return;
        }
        let cur: GalaxyCamera & { readonly world: string } = first;
        const world = () => worlds.get(cur.world) ?? EMPTY;
        let size = { width: 1, height: 1, dpr: 1 };
        let dots: ReadonlyArray<GalaxyDot> = [];
        const abort = new AbortController();
        const listen = { signal: abort.signal };

        const draw = () => {
          const scene = BlockCustomerGalaxyScene.galaxyScene(world(), cur, size.width, size.height);
          ({ dots } = scene);
          g.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
          g.clearRect(0, 0, size.width, size.height);
          paint(
            g,
            scene.dots,
            scene.ring,
            scene.labels,
            BlockTerrainPaint.cssColor(node, 'var(--fg)'),
            getComputedStyle(node).fontFamily,
            {
              healthy: BlockTerrainPaint.cssColor(node, STATUS_VAR.healthy),
              steady: BlockTerrainPaint.cssColor(node, STATUS_VAR.steady),
              risk: BlockTerrainPaint.cssColor(node, STATUS_VAR.risk),
              leaving: BlockTerrainPaint.cssColor(node, STATUS_VAR.leaving),
            },
          );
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
        const local = (event: PointerEvent) => {
          const rect = node.getBoundingClientRect();
          return { x: event.clientX - rect.left, y: event.clientY - rect.top };
        };

        let press: { x: number; y: number; moved: boolean } | null = null;
        let last = { x: 0, y: 0 };
        node.addEventListener(
          'pointerdown',
          (event) => {
            if (event.pointerType === 'mouse' && event.button !== 0) {
              return;
            }
            const p = local(event);
            press = { ...p, moved: false };
            last = p;
            node.setPointerCapture(event.pointerId);
            node.focus({ preventScroll: true });
          },
          listen,
        );
        node.addEventListener(
          'pointermove',
          (event) => {
            const p = local(event);
            node.style.cursor =
              press === null &&
              BlockCustomerGalaxyScene.galaxyPick(
                world(),
                dots,
                cur.cluster,
                cur.group,
                p.x,
                p.y,
              ) >= 0
                ? 'pointer'
                : '';
            if (press === null) {
              return;
            }
            if (!press.moved && Math.hypot(p.x - press.x, p.y - press.y) > SLOP) {
              press.moved = true;
            }
            if (press.moved) {
              send(
                BlockCustomerGalaxyState.BlockCustomerGalaxyMessage.Turned({
                  dyaw: (p.x - last.x) * 0.008,
                  dpitch: -(p.y - last.y) * 0.008,
                }),
              );
            }
            last = p;
          },
          listen,
        );
        const release = (event: PointerEvent, cancelled: boolean) => {
          const was = press;
          press = null;
          if (was === null || was.moved || cancelled) {
            return;
          }
          const p = local(event);
          const id = BlockCustomerGalaxyScene.galaxyPick(
            world(),
            dots,
            cur.cluster,
            cur.group,
            p.x,
            p.y,
          );
          if (id >= 0) {
            const layout = galaxyLayoutOf(world(), cur.group);
            const key = layout.clusters[layout.of[id] ?? 0]?.key ?? '';
            send(
              cur.cluster === key || layout.clusters.length === 1
                ? BlockCustomerGalaxyState.BlockCustomerGalaxyMessage.Pick({
                    account: id === cur.account ? -1 : id,
                  })
                : BlockCustomerGalaxyState.BlockCustomerGalaxyMessage.Fly({ cluster: key }),
            );
            return;
          }
          const key = BlockCustomerGalaxyScene.galaxyClusterAt(
            world(),
            cur,
            size.width,
            size.height,
            p.x,
            p.y,
          );
          if (key !== '' && key !== cur.cluster) {
            send(BlockCustomerGalaxyState.BlockCustomerGalaxyMessage.Fly({ cluster: key }));
          } else if (key === '' && (cur.cluster !== '' || cur.account >= 0)) {
            send(BlockCustomerGalaxyState.BlockCustomerGalaxyMessage.Back());
          }
        };
        node.addEventListener('pointerup', (event) => release(event, false), listen);
        node.addEventListener('pointercancel', (event) => release(event, true), listen);
        node.addEventListener(
          'wheel',
          (event) => {
            if (!(event.ctrlKey || event.metaKey || document.activeElement === node)) {
              return;
            }
            event.preventDefault();
            send(
              BlockCustomerGalaxyState.BlockCustomerGalaxyMessage.Zoom({
                dir: event.deltaY < 0 ? 'in' : 'out',
              }),
            );
          },
          { signal: abort.signal, passive: false },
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
