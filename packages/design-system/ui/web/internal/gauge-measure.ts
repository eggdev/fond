import * as GaugeLayout from '@repo/design-system/ui/gauge-layout';
import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'effect/ui';

/** Reports the size of the box a responsive gauge fills, as the source's parent-size box does. */
export const measureGauge = Mount.makeStream(
  'DesignSystemGaugeSize',
  { args: {} },
  (node: unknown) =>
    Stream.callback<typeof GaugeLayout.GaugeMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          if (!(node instanceof HTMLElement)) {
            return null;
          }
          const report = () => {
            const box = node.getBoundingClientRect();
            Queue.offerUnsafe(
              queue,
              GaugeLayout.GaugeMessage.Sized({ width: box.width, height: box.height }),
            );
          };
          const observer = new ResizeObserver(report);
          observer.observe(node);
          report();
          return () => observer.disconnect();
        }),
        (cleanup) => Effect.sync(() => cleanup?.()),
      ),
    ),
);
