import * as CartesianState from '@repo/design-system/ui/cartesian-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

/** Reports the plot's size, the widths of its texts and the pointer to the chart. */
export const observeChart = Mount.makeStream(
  'DesignSystemChartSurface',
  { args: { texts: Schema.Array(Schema.String) } },
  (node: HTMLElement, { texts }) =>
    Stream.callback<typeof CartesianState.CartesianMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const measure = node.ownerDocument.createElement('canvas').getContext('2d');
          const size = () => {
            const r = node.getBoundingClientRect();
            const style = getComputedStyle(node);
            if (measure) {
              measure.font = `${style.fontSize} ${style.fontFamily}`;
            }
            const widths = Object.fromEntries(
              texts.map((t) => [t, measure?.measureText(t).width ?? t.length * 6.8]),
            );
            Queue.offerUnsafe(
              queue,
              CartesianState.CartesianMessage.Resize({ width: r.width, height: r.height, widths }),
            );
          };
          const point = (event: PointerEvent) => {
            const r = node.getBoundingClientRect();
            Queue.offerUnsafe(
              queue,
              CartesianState.CartesianMessage.Pointer({
                x: event.clientX - r.left,
                y: event.clientY - r.top,
              }),
            );
          };
          const resize = new ResizeObserver(size);
          resize.observe(node);
          size();
          node.ownerDocument.fonts.addEventListener('loadingdone', size);
          node.addEventListener('pointermove', point);
          node.addEventListener('pointerdown', point);
          return () => {
            resize.disconnect();
            node.ownerDocument.fonts.removeEventListener('loadingdone', size);
            node.removeEventListener('pointermove', point);
            node.removeEventListener('pointerdown', point);
          };
        }),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
);

/** Reports the drawn tooltip's box, so the chart can flip it inside the plot. */
export const measureChartTip = Mount.makeStream(
  'DesignSystemChartTipSize',
  { args: {} },
  (node: HTMLElement) =>
    Stream.callback<typeof CartesianState.CartesianMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const size = () =>
            Queue.offerUnsafe(
              queue,
              CartesianState.CartesianMessage.TipSize({
                width: node.offsetWidth,
                height: node.offsetHeight,
              }),
            );
          const resize = new ResizeObserver(size);
          resize.observe(node);
          size();
          return () => resize.disconnect();
        }),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
);

/** Whether the viewer asked the system for less motion. */
export const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
