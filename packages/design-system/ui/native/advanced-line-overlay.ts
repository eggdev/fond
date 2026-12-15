import * as Native from '@effect/ui-native/Native';
import * as AdvancedLineOverlayOptions from '@repo/design-system/ui/advanced-line-overlay-options';
import type {
  AdvancedLineOverlayBrushOptions,
  AdvancedLineOverlayChartOptions,
  AdvancedLineOverlayLoadingOptions,
} from '@repo/design-system/ui/advanced-line-overlay-options';
import * as AdvancedLineOverlayScene from '@repo/design-system/ui/advanced-line-overlay-scene';
import { button } from '@repo/design-system/ui/native/button';
import * as AdvancedLineOverlayLayers from '@repo/design-system/ui/native/internal/advanced-line-overlay-layers';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import { advancedLineOverlay } from '@repo/design-system/ui/native/styles/advanced-line-overlay';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

function aspectNumber(aspect?: '2 / 1' | '3 / 1' | '5 / 1') {
  if (aspect === '3 / 1') {
    return 3;
  }
  return aspect === '5 / 1' ? 5 : 2;
}

const ChartMessage = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number, height: Schema.Number },
  Hovered: { index: Schema.Number },
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});

const ChartImpl = Native.component({
  name: 'AdvancedLineOverlayChart',
  props: AdvancedLineOverlayOptions.AdvancedLineOverlayChartPropsSchema,
  model: Schema.Struct({ width: Schema.Number, height: Schema.Number, hovered: Schema.Number }),
  message: ChartMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ width: 360, height: 180, hovered: -1 }),
  update: {
    Resized: ($, { width, height }) => $.evolve({ width, height }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
    Touched: ($, { x, y }) => $.run(ChartTouch.locateChartTouch.make({ x, y })),
    Located: ($, { x }) => {
      const scene = AdvancedLineOverlayScene.buildOverlayScene(
        $.props,
        $.model.width,
        $.model.height,
      );
      return $.evolve({
        hovered: AdvancedLineOverlayScene.overlayIndexAt(
          scene,
          x * scene.width - scene.margin.left,
        ),
      });
    },
  },
  view: (h, model) => {
    const t = h.reads.theme;
    const s = advancedLineOverlay(t);
    const ratio = aspectNumber(h.props.aspectRatio);
    const w = model.width || 360;
    const scene = AdvancedLineOverlayScene.buildOverlayScene(
      h.props,
      w,
      model.height || Math.round(w / ratio),
    );
    const interactive = h.props.interactive ?? true;
    const hover = interactive
      ? AdvancedLineOverlayScene.buildOverlayHover(scene, model.hovered)
      : null;
    const range = `${scene.labels[0] ?? ''} to ${scene.labels.at(-1) ?? ''}`;

    return h.view
      .style({ ...s.plot.view, aspectRatio: ratio })
      .on('layout', ({ layout }) =>
        ChartMessage.Resized({ width: layout.width, height: layout.height }),
      )
      .children(
        ChartSvg.chartSurface
          .key('surface')
          .style(fill)
          .prop('minX', -scene.margin.left)
          .prop('minY', -scene.margin.top)
          .prop('vbWidth', scene.width)
          .prop('vbHeight', scene.height)
          .prop('bbWidth', '100%')
          .prop('bbHeight', '100%')
          .children(AdvancedLineOverlayLayers.renderOverlayShapes(scene, hover, t)),
        scene.showXAxis &&
          h.view
            .key('x-axis')
            .style(s.layer.view)
            .children(
              scene.xTicks.map((tick) =>
                h.view
                  .key(`${tick.index}-${tick.label}`)
                  .style({ ...s.xTick.view, left: tick.x + scene.margin.left })
                  .children(h.text.style(s.tickText.text).children(tick.label)),
              ),
            ),
        scene.showYAxis &&
          h.view
            .key('y-axis')
            .style(s.layer.view)
            .children(
              scene.yTicks.map((tick) =>
                h.view
                  .key(String(tick.value))
                  .style({ ...s.yTick.view, top: tick.y + scene.margin.top - 8 })
                  .children(h.text.style(s.tickText.text).children(tick.label)),
              ),
            ),
        scene.series.some((sr) => sr.valueLabels.length > 0) &&
          h.view
            .key('value-labels')
            .style(s.layer.view)
            .children(
              scene.series.flatMap((sr) =>
                sr.valueLabels.map((lbl) =>
                  h.text
                    .key(`${sr.spec.key}-${lbl.index}`)
                    .style({
                      ...s.valueLabel.text,
                      left: Math.max(4, lbl.x + scene.margin.left - 16),
                      top: Math.max(2, lbl.y + scene.margin.top - 6),
                      opacity: lbl.opacity,
                    })
                    .children(lbl.text),
                ),
              ),
            ),
        hover &&
          h.view
            .key('tooltip')
            .style({
              ...s.tooltipBox.view,
              ...(hover.x > scene.innerWidth * 0.55 ? { left: 12 } : { right: 12 }),
            })
            .children(
              h.text.style(s.tooltipHeader.text).children(hover.title),
              ...hover.rows.map((row) =>
                h.view
                  .key(row.key)
                  .style(s.tooltipRow.view)
                  .children(
                    h.view
                      .style(s.tooltipName.view)
                      .children(
                        h.view.style({ ...s.tooltipDot.view, backgroundColor: row.color }),
                        h.text.style(s.tooltipLabel.text).children(row.label),
                      ),
                    h.text.style(s.tooltipValue.text).children(row.value),
                  ),
              ),
            ),
        interactive &&
          h.view
            .key('touch')
            .ref(ChartTouch.chartTouchSurface)
            .style(fill)
            .prop('accessible', true)
            .prop('accessibilityRole', 'adjustable')
            .prop('accessibilityLabel', h.props.title)
            .prop('accessibilityValue', { text: hover ? hover.summary : range })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
            .on('press', ({ x, y }) => ChartMessage.Touched({ x, y }))
            .on('accessibilityAction', ({ actionName }) => {
              const next =
                actionName === 'decrement'
                  ? Math.max(0, model.hovered <= 0 ? 0 : model.hovered - 1)
                  : Math.min(scene.xs.length - 1, model.hovered + 1);
              return ChartMessage.Hovered({ index: next });
            })
            .on('pointerMove', ({ offsetX }) =>
              ChartMessage.Hovered({
                index: AdvancedLineOverlayScene.overlayIndexAt(scene, offsetX - scene.margin.left),
              }),
            )
            .on('pointerLeave', ChartMessage.Hovered({ index: -1 })),
      );
  },
});

export function advancedLineOverlayChart<M>(
  h: ThemedH<M>,
  options: AdvancedLineOverlayChartOptions,
) {
  return ChartImpl(h, { key: options.title, props: options });
}

export function advancedLineOverlayLoading<M>(
  h: ThemedH<M>,
  options: AdvancedLineOverlayLoadingOptions = {},
) {
  const t = h.reads.theme;
  const s = advancedLineOverlay(t);
  const mode = options.loadingStyle ?? 'pulse';
  const label = options.label ?? 'Loading';
  const ratio = aspectNumber(options.aspectRatio);
  const skel = AdvancedLineOverlayScene.buildLoadingSkeleton(360, Math.round(360 / ratio));
  return h.view
    .key(options.key ?? `loading-${mode}`)
    .style({ ...s.plot.view, aspectRatio: ratio })
    .prop('accessible', true)
    .prop('accessibilityRole', 'progressbar')
    .prop('accessibilityLabel', options.title ?? label)
    .children(
      ChartSvg.chartSurface
        .key('loading-surface')
        .style(fill)
        .prop('minX', 0)
        .prop('minY', 0)
        .prop('vbWidth', skel.width)
        .prop('vbHeight', skel.height)
        .prop('bbWidth', '100%')
        .prop('bbHeight', '100%')
        .children(
          AdvancedLineOverlayLayers.strokePath('grid', skel.grid, t.line, 1, [4, 4]),
          ChartSvg.chartPath
            .key('area')
            .prop('d', skel.area)
            .prop('fill', t.surfaceRaised)
            .prop('fillOpacity', 0.65),
          AdvancedLineOverlayLayers.strokePath('line', skel.line, t.lineStrong, 2),
        ),
      h.view.style(s.loadingBadge.view).children(h.text.style(s.loadingText.text).children(label)),
    );
}

const BrushMessage = UiSchema.TaggedEnum({
  Shift: { delta: Schema.Number },
  Zoom: { delta: Schema.Number },
  Reset: {},
});

const BrushImpl = Native.component({
  name: 'AdvancedLineOverlayBrush',
  props: AdvancedLineOverlayOptions.AdvancedLineOverlayBrushPropsSchema,
  model: Schema.Struct({ start: Schema.Number, end: Schema.Number }),
  message: BrushMessage,
  reads: Theme.nativeThemeReads,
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
    const s = advancedLineOverlay(h.reads.theme);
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
      360,
      72,
    );
    const rangeText = stripScene.brush
      ? `${stripScene.brush.startLabel} – ${stripScene.brush.endLabel}`
      : '';
    return h.view.style(s.stack.view).children(
      advancedLineOverlayChart(h, {
        kind: 'line',
        title: h.props.title,
        data: h.props.data,
        series: h.props.series,
        aspectRatio: '2 / 1',
        rangeStart: start,
        rangeEnd: end,
      }),
      h.view.style(s.brushBar.view).children(
        h.text.style(s.brushRangeLabel.text).children(`Range: ${rangeText}`),
        h.view.style(s.brushActions.view).children(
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
  h: ThemedH<M>,
  options: AdvancedLineOverlayBrushOptions,
) {
  return BrushImpl(h, { key: options.title, props: options });
}
