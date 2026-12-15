import * as Native from '@effect/ui-native/Native';
import { Effect, Option, Schema } from 'effect';
import { Command, Component, Renderer } from 'effect/ui';

export const chartTouchSurface = Native.ref('chart-touch-surface');
export const locateChartTouch = Command.make(
  'DesignSystemChart.point',
  { args: { x: Schema.Number, y: Schema.Number } },
  ({ x, y }) =>
    Effect.flatMap(
      Renderer.Refs.use((refs) => refs.lookup(chartTouchSurface)),
      (node) =>
        Native.Host.useSync((host) => {
          const rect = Option.isSome(node) ? host.measure(node.value) : undefined;
          return rect && rect.width > 0 && rect.height > 0
            ? {
                _tag: 'Located' as const,
                x: (x - rect.x) / rect.width,
                y: (y - rect.y) / rect.height,
              }
            : Component.noop;
        }),
    ),
);
