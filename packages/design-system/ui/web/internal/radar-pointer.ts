import * as RadarChart from '@repo/design-system/ui/radar-chart';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

const away = RadarChart.RadarMessage.Hover({ index: -1, x: 0, y: 0 });
function leaveTo(queue: Queue.Enqueue<typeof RadarChart.RadarMessage.Type>) {
  return () => Queue.offerUnsafe(queue, away);
}

/** Turns the pointer over the plot into the axis it inspects. */
export const trackRadar = Mount.makeStream(
  'DesignSystemRadarPointer',
  { args: RadarChart.radarSpec.props.fields },
  (node: unknown, first, changes) =>
    Stream.callback<typeof RadarChart.RadarMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let props = first;
        const move = (event: PointerEvent) => {
          const scene = RadarChart.radarChartGeometry(props.name, props);
          const box = node.getBoundingClientRect();
          if (box.width === 0 || box.height === 0) {
            return;
          }
          const x = ((event.clientX - box.left) / box.width) * scene.width;
          const y = ((event.clientY - box.top) / box.height) * scene.height;
          Queue.offerUnsafe(
            queue,
            RadarChart.RadarMessage.Hover(RadarChart.radarHover(scene, x, y)),
          );
        };
        const leave = leaveTo(queue);
        node.addEventListener('pointermove', move);
        node.addEventListener('pointerdown', move);
        node.addEventListener('pointerleave', leave);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            node.removeEventListener('pointermove', move);
            node.removeEventListener('pointerdown', move);
            node.removeEventListener('pointerleave', leave);
          }),
        );
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            props = next;
          }),
        );
      }),
    ),
);

/** Reports the size of the tooltip card, which the flip beside the pointer needs. */
export const measureRadarTooltip = Mount.makeStream(
  'DesignSystemRadarTooltipSize',
  { args: { name: Schema.Literals(RadarChart.radarChartNames) } },
  (node: unknown, _first, changes) =>
    Stream.callback<typeof RadarChart.RadarMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const report = () =>
          Queue.offerUnsafe(
            queue,
            RadarChart.RadarMessage.Sized({ width: node.offsetWidth, height: node.offsetHeight }),
          );
        const observer = new ResizeObserver(report);
        observer.observe(node);
        report();
        yield* Effect.addFinalizer(() => Effect.sync(() => observer.disconnect()));
        yield* Stream.runDrain(changes);
      }),
    ),
);
