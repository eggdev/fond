import * as Native from '@effect/ui-native/Native';
import type { LogoTraceLoaderOptions } from '@repo/design-system/ui/logo-trace-loader-options';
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
/** The view box is `-8 -8 736 736`. */
const ORIGIN = -8;
const EXTENT = 736;

const Control = Native.component({
  name: 'LogoTraceLoader',
  reads: Theme.nativeThemeReads,
  props: Schema.Struct({ loading: Schema.Boolean, size: Schema.Number }),
  model: SvgTraceState.TraceModel,
  message: SvgTraceState.TraceMessage,
}).make({
  init: SvgTraceState.traceInit,
  update: { Ticked: ($, tick) => $.evolve(SvgTraceState.traceTicked($.model, tick)) },
  subscriptions: ({ model, props }) =>
    SvgTraceState.traceSubscriptions(
      model,
      !SvgTraceMotion.logoSettled(props.loading, model.elapsedMs),
    ),
  view: (h, model) => {
    const { loading, size } = h.props;
    const { accentText } = h.reads.theme;
    const frame = SvgTraceMotion.logoFrame(loading, model.elapsedMs);
    const length = SvgTracePaths.LOGO_OUTLINE_LENGTH;
    return h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'progressbar')
      .prop('accessibilityLabel', loading ? 'Loading' : 'Loading complete')
      .prop('accessibilityState', { busy: loading })
      .prop('accessibilityLiveRegion', 'polite')
      .style({ ...svgTraces(h.reads.theme).loader.view, width: size, height: size })
      .children(
        ChartSvg.chartSurface
          .style({ width: size, height: size })
          .prop('minX', ORIGIN)
          .prop('minY', ORIGIN)
          .prop('vbWidth', EXTENT)
          .prop('vbHeight', EXTENT)
          .prop('bbWidth', size)
          .prop('bbHeight', size)
          .children(
            ChartSvg.chartPath
              .key('trace')
              .prop('d', SvgTracePaths.LOGO_OUTLINE)
              .prop('fill', 'none')
              .prop('stroke', accentText)
              .prop('strokeWidth', SvgTracePaths.LOGO_STROKE_WIDTH)
              .prop('strokeLinecap', ROUND)
              .prop('strokeLinejoin', ROUND)
              .prop('strokeDasharray', [frame.dash * length, (1 - frame.dash) * length])
              .prop('strokeDashoffset', frame.offset * length),
            frame.fill > 0 &&
              ChartSvg.chartPath
                .key('plate')
                .prop('d', SvgTracePaths.LOGO_OUTLINE)
                .prop('fill', accentText)
                .prop('fillOpacity', 0.14 * frame.fill),
            frame.fill > 0 &&
              SvgTracePaths.LOGO_DOT_LAYERS.map((layer) =>
                ChartSvg.chartPath
                  .key(`dots-${layer.opacity}`)
                  .prop('d', layer.d)
                  .prop('fill', accentText)
                  .prop('fillOpacity', layer.opacity * frame.fill),
              ),
          ),
      );
  },
});

/**
 * A loader that traces a logo's outline while `loading`, then closes it and fades the logo in.
 * The loader starts over each time `loading` changes.
 */
export function logoTraceLoader<M>(h: ThemedH<M>, options: LogoTraceLoaderOptions) {
  return Control(h, {
    key: `${options.key ?? 'logo-trace-loader'}-${options.loading ? 'loading' : 'loaded'}`,
    props: { loading: options.loading, size: options.size ?? SvgTracePaths.LOGO_DEFAULT_SIZE },
  });
}
