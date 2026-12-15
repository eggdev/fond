import * as Native from '@effect/ui-native/Native';
import type { AppleHelloOptions } from '@repo/design-system/ui/apple-hello-options';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { svgTraces } from '@repo/design-system/ui/native/styles/svg-traces';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as SvgTraceMotion from '@repo/design-system/ui/svg-trace-motion';
import * as SvgTracePaths from '@repo/design-system/ui/svg-trace-paths';
import * as SvgTraceState from '@repo/design-system/ui/svg-trace-state';
import { Schema } from 'effect';

/** Fabric reads the cap and the join as integers: 1 is round. */
const ROUND = 1;
/** The greeting's view box is 638 x 200. */
const WIDTH = 638;
const HEIGHT = 200;

const Control = Native.component({
  name: 'AppleHello',
  reads: Theme.nativeThemeReads,
  props: Schema.Struct({ duration: Schema.Number, label: Schema.String }),
  model: SvgTraceState.TraceModel,
  message: SvgTraceState.TraceMessage,
}).make({
  init: SvgTraceState.traceInit,
  update: { Ticked: ($, tick) => $.evolve(SvgTraceState.traceTicked($.model, tick)) },
  subscriptions: ({ model, props }) =>
    SvgTraceState.traceSubscriptions(
      model,
      model.elapsedMs <
        SvgTraceMotion.traceSeconds(SvgTraceMotion.helloStrokes(props.duration)) * 1000,
    ),
  view: (h, model) => {
    const styles = svgTraces(h.reads.theme);
    return h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'image')
      .prop('accessibilityLabel', h.props.label)
      .style(styles.hello.view)
      .children(
        ChartSvg.chartSurface
          .style(styles.hello.view)
          .prop('vbWidth', WIDTH)
          .prop('vbHeight', HEIGHT)
          .prop('bbWidth', '100%')
          .prop('bbHeight', styles.hello.view.height)
          .children(
            SvgTraceMotion.helloStrokes(h.props.duration).map((stroke, index) => {
              const frame = SvgTraceMotion.nativeStroke(stroke, model.elapsedMs);
              return ChartSvg.chartPath
                .key(`stroke-${index}`)
                .prop('d', frame.d)
                .prop('fill', 'none')
                .prop('stroke', h.reads.theme.fg)
                .prop('strokeOpacity', frame.visible ? 1 : 0)
                .prop('strokeWidth', SvgTracePaths.HELLO_STROKE_WIDTH)
                .prop('strokeLinecap', ROUND)
                .prop('strokeLinejoin', ROUND)
                .prop('strokeDasharray', [...frame.dasharray])
                .prop('strokeDashoffset', frame.dashoffset);
            }),
          ),
      );
  },
});

/** A cursive "hello" that writes itself. Pass a new `replay` to draw again. */
export function appleHello<M>(h: ThemedH<M>, options: AppleHelloOptions = {}) {
  return Control(h, {
    key: `${options.key ?? 'apple-hello'}-${options.replay ?? 0}`,
    props: { duration: options.duration ?? 0.9, label: options.label ?? 'hello' },
  });
}
