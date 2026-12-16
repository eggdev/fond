import * as GaugeLayout from '@repo/design-system/ui/gauge-layout';
import type { GaugeMessage, GaugeModelType } from '@repo/design-system/ui/gauge-layout';
import type { GaugeOptions } from '@repo/design-system/ui/gauge-options';
import { measureGauge } from '@repo/design-system/ui/web/internal/gauge-measure';
import { gaugeBody } from '@repo/design-system/ui/web/internal/gauge-plot';
import { gauge as gaugeConfig } from '@repo/design-system/ui/web/internal/gauge-styles';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

type H = Html.H<typeof GaugeMessage.Type>;

/** The box a responsive gauge fills, and the layer over it that the page measures. */
function measured(h: H, body: ReturnType<typeof gaugeBody<typeof GaugeMessage.Type>> | undefined) {
  return h.div
    .class(stylex.props(gaugeConfig.measure).className)
    .children(
      body === undefined
        ? h.div.class(stylex.props(gaugeConfig.measured).className).onMount(measureGauge({}))
        : h.div
            .class(stylex.props(gaugeConfig.measured).className)
            .onMount(measureGauge({}))
            .children(body),
    );
}

function responsive(h: H, options: GaugeOptions, model: GaugeModelType) {
  const size = GaugeLayout.gaugeResponsiveSize(options, model);
  const body = size && gaugeBody(h, options, size);
  if (options.orientation === 'linear') {
    return h.div.class(stylex.props(gaugeConfig.fluidTrack).className, options.className).children(
      h.div
        .class(stylex.props(gaugeConfig.trackFrame).className)
        .style({
          height: `${GaugeLayout.gaugeTrackHeight(options)}px`,
          minWidth: `${GaugeLayout.gaugeMinWidth(options)}px`,
        })
        .children(measured(h, body)),
    );
  }
  return h.div
    .class(stylex.props(gaugeConfig.fluid).className, options.className)
    .style({ minWidth: `${GaugeLayout.gaugeMinWidth(options)}px` })
    .children(
      h.div.class(stylex.props(gaugeConfig.arcFrame).className).children(measured(h, body)),
    );
}

const Shell = Html.component(GaugeLayout.gaugeSpec).make({
  ...GaugeLayout.gaugeBehavior,
  view: (h, model) => responsive(h, h.props.options, model),
});

/**
 * A notched arc or linear gauge. Give an arc a width and a height, or a linear gauge a width, to
 * pin its box. Otherwise it fills its parent, as the source does, and `key` must be unique on the
 * page because that gauge measures itself.
 */
export function gauge<M>(h: Html.H<M>, options: GaugeOptions) {
  const mode = GaugeLayout.gaugeMode(options);
  if (mode === 'arc') {
    return h.div
      .class(stylex.props(gaugeConfig.pinned).className, options.className)
      .children(gaugeBody(h, options, { width: options.width ?? 0, height: options.height ?? 0 }));
  }
  if (mode === 'linear') {
    return h.div
      .class(stylex.props(gaugeConfig.fluid).className, options.className)
      .style({ width: `${options.width}px` })
      .children(
        gaugeBody(h, options, {
          width: options.width ?? 0,
          height: GaugeLayout.gaugeTrackHeight(options),
        }),
      );
  }
  return Shell(h, { key: options.key ?? 'gauge', props: { options } });
}
