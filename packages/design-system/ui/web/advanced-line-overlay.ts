import * as AdvancedLineOverlayOptions from '@repo/design-system/ui/advanced-line-overlay-options';
import type {
  AdvancedLineOverlayBrushOptions,
  AdvancedLineOverlayChartOptions,
  AdvancedLineOverlayLoadingOptions,
} from '@repo/design-system/ui/advanced-line-overlay-options';
import * as AdvancedLineOverlayScene from '@repo/design-system/ui/advanced-line-overlay-scene';
import { advancedLineOverlay as styles } from '@repo/design-system/ui/styles/advanced-line-overlay';
import { button } from '@repo/design-system/ui/web/button';
import * as AdvancedLineOverlayLayers from '@repo/design-system/ui/web/internal/advanced-line-overlay-layers';
import { overlayMotion } from '@repo/design-system/ui/web/internal/advanced-line-overlay.stylex';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

function dimensionsFor(aspect?: '2 / 1' | '3 / 1' | '5 / 1') {
  if (aspect === '3 / 1') {
    return { width: 600, height: 200, style: overlayMotion.aspect3 };
  }
  if (aspect === '5 / 1') {
    return { width: 600, height: 120, style: overlayMotion.aspect5 };
  }
  return { width: 600, height: 300, style: overlayMotion.aspect2 };
}

function keyToMessage(key: string) {
  if (key === 'ArrowRight') {
    return AdvancedLineOverlayLayers.OverlayChartMessage.Step({ delta: 1 });
  }
  if (key === 'ArrowLeft') {
    return AdvancedLineOverlayLayers.OverlayChartMessage.Step({ delta: -1 });
  }
  if (key === 'Home') {
    return AdvancedLineOverlayLayers.OverlayChartMessage.Edge({ end: false });
  }
  if (key === 'End') {
    return AdvancedLineOverlayLayers.OverlayChartMessage.Edge({ end: true });
  }
  if (key === 'Escape') {
    return AdvancedLineOverlayLayers.OverlayChartMessage.Hovered({ index: -1 });
  }
  return null;
}

const ChartImpl = Html.component({
  name: 'AdvancedLineOverlayChart',
  props: AdvancedLineOverlayOptions.AdvancedLineOverlayChartPropsSchema,
  model: Schema.Struct({ hovered: Schema.Number }),
  message: AdvancedLineOverlayLayers.OverlayChartMessage,
}).make({
  init: () => ({ hovered: -1 }),
  update: {
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
    Step: ($, { delta }) => {
      const len = $.props.data.length;
      if (len === 0) {
        return $.evolve({ hovered: -1 });
      }
      if ($.model.hovered < 0) {
        return $.evolve({ hovered: delta > 0 ? 0 : len - 1 });
      }
      return $.evolve({ hovered: Math.max(0, Math.min(len - 1, $.model.hovered + delta)) });
    },
    Edge: ($, { end }) => {
      const len = $.props.data.length;
      if (len === 0) {
        return $.evolve({ hovered: -1 });
      }
      return $.evolve({ hovered: end ? len - 1 : 0 });
    },
  },
  view: (h, model) => {
    const dim = dimensionsFor(h.props.aspectRatio);
    const scene = AdvancedLineOverlayScene.buildOverlayScene(h.props, dim.width, dim.height);
    const interactive = h.props.interactive ?? true;
    const hover = interactive
      ? AdvancedLineOverlayScene.buildOverlayHover(scene, model.hovered)
      : null;
    const id = h.id('overlay-chart');
    return h.div
      .class(stylex.props(styles.plot, dim.style, interactive && overlayMotion.focusable).className)
      .attrs({
        role: interactive ? 'application' : 'img',
        tabindex: interactive ? '0' : undefined,
        'aria-label': hover ? `${h.props.title}. ${hover.summary}` : h.props.title,
      })
      .on('keydown', (e) => (interactive ? (keyToMessage(e.key) ?? undefined) : undefined))
      .children(
        AdvancedLineOverlayLayers.renderSvgPlot(h, scene, hover, interactive, id),
        scene.showXAxis &&
          h.div
            .key('x-axis')
            .class(stylex.props(styles.layer).className)
            .children(
              scene.xTicks.map((tick) =>
                h.div
                  .key(`${tick.index}-${tick.label}`)
                  .class(stylex.props(styles.xTick).className)
                  .style({ left: `${((tick.x + scene.margin.left) / scene.width) * 100}%` })
                  .children(
                    h.span.class(stylex.props(styles.tickText).className).children(tick.label),
                  ),
              ),
            ),
        scene.showYAxis &&
          h.div
            .key('y-axis')
            .class(stylex.props(styles.layer).className)
            .children(
              scene.yTicks.map((tick) =>
                h.div
                  .key(String(tick.value))
                  .class(stylex.props(styles.yTick, overlayMotion.yCenter).className)
                  .style({ top: `${((tick.y + scene.margin.top) / scene.height) * 100}%` })
                  .children(
                    h.span.class(stylex.props(styles.tickText).className).children(tick.label),
                  ),
              ),
            ),
        scene.series.some((s) => s.valueLabels.length > 0) &&
          h.div
            .key('value-labels')
            .class(stylex.props(styles.layer).className)
            .children(
              scene.series.flatMap((s) =>
                s.valueLabels.map((lbl) =>
                  h.span
                    .key(`${s.spec.key}-${lbl.index}`)
                    .class(stylex.props(styles.valueLabel, overlayMotion.valueCenter).className)
                    .style({
                      left: `${((lbl.x + scene.margin.left) / scene.width) * 100}%`,
                      top: `${((lbl.y + scene.margin.top) / scene.height) * 100}%`,
                      opacity: String(lbl.opacity),
                    })
                    .children(lbl.text),
                ),
              ),
            ),
        hover && AdvancedLineOverlayLayers.tooltipLayer(h, scene, hover),
      );
  },
});

export function advancedLineOverlayChart<M>(
  h: Html.H<M>,
  options: AdvancedLineOverlayChartOptions,
) {
  return ChartImpl(h, { key: options.title, props: options });
}

export function advancedLineOverlayLoading<M>(
  h: Html.H<M>,
  options: AdvancedLineOverlayLoadingOptions = {},
) {
  const mode = options.loadingStyle ?? 'pulse';
  const label = options.label ?? 'Loading';
  const dim = dimensionsFor(options.aspectRatio);
  const skel = AdvancedLineOverlayScene.buildLoadingSkeleton(dim.width, dim.height);
  return h.div
    .key(options.key ?? `loading-${mode}`)
    .class(stylex.props(styles.plot, dim.style).className)
    .attrs({
      role: 'status',
      'aria-busy': 'true',
      'aria-label': options.title ?? label,
      'data-loading-style': mode,
    })
    .children(
      h.svg
        .class(stylex.props(overlayMotion.svg, mode === 'pulse' && overlayMotion.pulse).className)
        .attrs({ 'aria-hidden': 'true', viewBox: `0 0 ${skel.width} ${skel.height}` })
        .children(
          h.path.attrs({
            d: skel.grid,
            fill: 'none',
            stroke: 'var(--line)',
            'stroke-width': '1',
            'stroke-dasharray': '4,4',
          }),
          h.path.attrs({ d: skel.area, fill: 'var(--surface-raised)', 'fill-opacity': '0.65' }),
          h.path.attrs({
            d: skel.line,
            fill: 'none',
            stroke: 'var(--line-strong)',
            'stroke-width': '2',
            'stroke-linecap': 'round',
          }),
        ),
      mode === 'sweep' &&
        h.div
          .class(stylex.props(overlayMotion.sweepTrack).className)
          .children(h.div.class(stylex.props(overlayMotion.sweepBeam).className)),
      h.div
        .class(stylex.props(styles.loadingBadge).className)
        .children(h.span.class(stylex.props(styles.loadingText).className).children(label)),
    );
}

const BrushMessage = UiSchema.TaggedEnum({
  Shift: { delta: Schema.Number },
  Zoom: { delta: Schema.Number },
  Reset: {},
});

const BrushImpl = Html.component({
  name: 'AdvancedLineOverlayBrush',
  props: AdvancedLineOverlayOptions.AdvancedLineOverlayBrushPropsSchema,
  model: Schema.Struct({ start: Schema.Number, end: Schema.Number }),
  message: BrushMessage,
}).make({
  init: () => ({ start: -1, end: -1 }),
  update: {
    Shift: ($, { delta }) => {
      const curStart = $.model.start < 0 ? $.props.initialStart : $.model.start;
      const curEnd = $.model.end < 0 ? $.props.initialEnd : $.model.end;
      const span = curEnd - curStart;
      const start = Math.max(0, Math.min($.props.data.length - 1 - span, curStart + delta));
      return $.evolve({ start, end: start + span });
    },
    Zoom: ($, { delta }) => {
      const curStart = $.model.start < 0 ? $.props.initialStart : $.model.start;
      const curEnd = $.model.end < 0 ? $.props.initialEnd : $.model.end;
      const nextStart = Math.max(0, curStart + delta);
      const nextEnd = Math.min($.props.data.length - 1, curEnd - delta);
      return nextEnd - nextStart < 6 ? $.evolve({}) : $.evolve({ start: nextStart, end: nextEnd });
    },
    Reset: ($) => $.evolve({ start: $.props.initialStart, end: $.props.initialEnd }),
  },
  view: (h, model) => {
    const start = model.start < 0 ? h.props.initialStart : model.start;
    const end = model.end < 0 ? h.props.initialEnd : model.end;
    const brushOpts = { startIndex: start, endIndex: end, pattern: h.props.pattern ?? 'solid' };
    const stripScene = AdvancedLineOverlayScene.buildOverlayScene(
      {
        kind: 'area',
        title: h.props.title,
        data: h.props.data,
        series: h.props.series,
        showGrid: false,
        showXAxis: false,
        showYAxis: false,
        interactive: false,
        brush: brushOpts,
      },
      600,
      120,
    );
    const rangeText = stripScene.brush
      ? `${stripScene.brush.startLabel} – ${stripScene.brush.endLabel}`
      : '';
    return h.div.class(stylex.props(styles.stack).className).children(
      advancedLineOverlayChart(h, {
        kind: 'line',
        title: h.props.title,
        data: h.props.data,
        series: h.props.series,
        aspectRatio: '2 / 1',
        rangeStart: start,
        rangeEnd: end,
      }),
      h.div.class(stylex.props(styles.brushBar).className).children(
        h.span
          .class(stylex.props(styles.brushRangeLabel).className)
          .children(`Range: ${rangeText}`),
        h.div.class(stylex.props(styles.brushActions).className).children(
          button(h, {
            size: 'sm',
            variant: 'secondary',
            label: 'Earlier',
            onPress: BrushMessage.Shift({ delta: -8 }),
          }),
          button(h, {
            size: 'sm',
            variant: 'secondary',
            label: 'Later',
            onPress: BrushMessage.Shift({ delta: 8 }),
          }),
          button(h, {
            size: 'sm',
            variant: 'secondary',
            label: 'Zoom in',
            onPress: BrushMessage.Zoom({ delta: 5 }),
          }),
          button(h, {
            size: 'sm',
            variant: 'ghost',
            label: 'Reset',
            onPress: BrushMessage.Reset(),
          }),
        ),
      ),
      advancedLineOverlayChart(h, {
        kind: 'area',
        title: `${h.props.title} brush strip`,
        data: h.props.data,
        series: h.props.series,
        aspectRatio: '5 / 1',
        showGrid: false,
        showXAxis: false,
        showYAxis: false,
        interactive: false,
        brush: brushOpts,
      }),
    );
  },
});

export function advancedLineOverlayBrush<M>(
  h: Html.H<M>,
  options: AdvancedLineOverlayBrushOptions,
) {
  return BrushImpl(h, { key: options.title, props: options });
}
