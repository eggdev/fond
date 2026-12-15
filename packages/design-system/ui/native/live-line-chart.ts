import * as Native from '@effect/ui-native/Native';
import type { LiveLineChartOptions } from '@repo/design-system/ui/live-line-chart-options';
import * as LiveLineChartState from '@repo/design-system/ui/live-line-chart-state';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import { chartsFinance } from '@repo/design-system/ui/native/styles/charts-finance';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
const roundCap = 1;

function circlePath(cx: number, cy: number, r: number): string {
  return `M ${(cx - r).toFixed(1)},${cy.toFixed(1)} a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 ${-r * 2},0`;
}

const Props = Schema.Struct({
  title: Schema.String,
  data: Schema.Array(Schema.Struct({ time: Schema.Number, value: Schema.Number })),
  value: Schema.Number,
  windowSeconds: Schema.Number,
  paused: Schema.Boolean,
  color: Schema.UndefinedOr(Schema.String),
  showPulse: Schema.Boolean,
});

const Message = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number, height: Schema.Number },
  Hovered: { index: Schema.Int },
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});

function stepIndex(index: number, action: string, count: number): number {
  if (count === 0) {
    return -1;
  }
  if (action === 'decrement') {
    return index <= 0 ? 0 : index - 1;
  }
  return Math.min(count - 1, index + 1);
}

const InnerLiveLine = Native.component({
  name: 'DesignSystemLiveLineChart',
  reads: Theme.nativeThemeReads,
  props: Props,
  model: Schema.Struct({ width: Schema.Number, height: Schema.Number, hovered: Schema.Int }),
  message: Message,
}).make({
  init: () => ({ width: 0, height: 0, hovered: -1 }),
  update: {
    Resized: ($, { width, height }) =>
      width > 0 && height > 0 && (width !== $.model.width || height !== $.model.height)
        ? $.evolve({ width, height })
        : $.model,
    Hovered: ($, { index }) => (index === $.model.hovered ? $.model : $.evolve({ hovered: index })),
    Touched: ($, { x, y }) => $.run(ChartTouch.locateChartTouch.make({ x, y })),
    Located: ($, { x }) => {
      const scene = LiveLineChartState.liveLineScene(
        {
          title: $.props.title,
          data: $.props.data,
          value: $.props.value,
          windowSeconds: $.props.windowSeconds,
          paused: $.props.paused,
          ...($.props.color ? { color: $.props.color } : {}),
          showPulse: $.props.showPulse,
        },
        $.model.width,
        $.model.height,
      );
      return $.evolve({
        hovered: LiveLineChartState.liveLineIndexAt(
          scene,
          x * scene.width - LiveLineChartState.liveLineMargin.left,
        ),
      });
    },
  },
  view: (h, model) => {
    const t = h.reads.theme;
    const reduced = t.reducedMotion === true;
    const s = chartsFinance(t);
    const scene = LiveLineChartState.liveLineScene(
      {
        title: h.props.title,
        data: h.props.data,
        value: h.props.value,
        windowSeconds: h.props.windowSeconds,
        paused: h.props.paused,
        ...(h.props.color ? { color: h.props.color } : {}),
        showPulse: h.props.showPulse,
      },
      model.width,
      model.height,
    );
    const active = model.hovered >= 0 ? (scene.points[model.hovered] ?? null) : null;

    return h.view.style(s.plot.view).children(
      h.view.style(s.liveHeader.view).children(
        h.view.style(s.liveStatus.view).children(
          h.view
            .style({
              ...s.liveBadge.view,
              ...(h.props.paused ? s.liveBadgePaused.view : {}),
            })
            .children(
              h.view.style({
                ...s.liveDot.view,
                ...(h.props.paused ? s.liveDotPaused.view : {}),
              }),
              h.text.style(s.liveStatusText.text).children(scene.statusLabel),
            ),
          h.text.style(s.tickText.text).children(`${h.props.windowSeconds}s window`),
        ),
        h.text.style(s.liveValue.text).children(active ? active.valueLabel : scene.latestLabel),
      ),
      h.view
        .style({ position: 'relative', width: '100%', aspectRatio: 2 })
        .on('layout', ({ layout }) =>
          Message.Resized({ width: layout.width, height: layout.height }),
        )
        .children(
          ...(model.width > 0
            ? [
                ChartSvg.chartSurface
                  .key('svg')
                  .style(fill)
                  .prop('minX', -LiveLineChartState.liveLineMargin.left)
                  .prop('minY', -LiveLineChartState.liveLineMargin.top)
                  .prop('vbWidth', scene.width)
                  .prop('vbHeight', scene.height)
                  .prop('bbWidth', '100%')
                  .prop('bbHeight', '100%')
                  .children(
                    ChartSvg.chartDefs.children(
                      ChartSvg.chartGradient('live-line-area', false, [
                        [0, scene.color, 0.28],
                        [1, scene.color, 0],
                      ]),
                    ),
                    ChartSvg.chartPath
                      .key('grid')
                      .prop(
                        'd',
                        scene.yTicks
                          .map(
                            (tick) =>
                              `M0,${tick.position.toFixed(1)} H${scene.innerWidth.toFixed(1)}`,
                          )
                          .join(' '),
                      )
                      .prop('fill', 'none')
                      .prop('stroke', t.line)
                      .prop('strokeWidth', 1)
                      .prop('strokeDasharray', [4, 4]),
                    ...(scene.areaPath
                      ? [
                          ChartSvg.chartPath
                            .key('area')
                            .prop('d', scene.areaPath)
                            .prop('fill', 'url(#live-line-area)'),
                        ]
                      : []),
                    ...(scene.linePath
                      ? [
                          ChartSvg.chartPath
                            .key('line')
                            .prop('d', scene.linePath)
                            .prop('fill', 'none')
                            .prop('stroke', scene.color)
                            .prop('strokeWidth', 2)
                            .prop('strokeLinecap', roundCap),
                        ]
                      : []),
                    ...(scene.head
                      ? [
                          ...(h.props.showPulse && !h.props.paused && !reduced
                            ? [
                                ChartSvg.chartPath
                                  .key('pulse')
                                  .prop('d', circlePath(scene.head.x, scene.head.y, 9))
                                  .prop('fill', scene.color)
                                  .prop('fillOpacity', 0.25),
                              ]
                            : []),
                          ChartSvg.chartPath
                            .key('head')
                            .prop('d', circlePath(scene.head.x, scene.head.y, 4))
                            .prop('fill', scene.color),
                        ]
                      : []),
                    ...(active
                      ? [
                          ChartSvg.chartPath
                            .key('crosshair')
                            .prop('d', `M${active.x.toFixed(1)},0 V${scene.innerHeight.toFixed(1)}`)
                            .prop('fill', 'none')
                            .prop('stroke', t.fgMuted)
                            .prop('strokeWidth', 1)
                            .prop('strokeDasharray', [3, 3]),
                          ChartSvg.chartPath
                            .key('active-dot')
                            .prop('d', circlePath(active.x, active.y, 5))
                            .prop('fill', scene.color),
                        ]
                      : []),
                  ),
                h.view
                  .key('axes')
                  .style(s.layer.view)
                  .children(
                    ...scene.yTicks.map((tick) =>
                      h.view
                        .key(`ytick-${tick.label}`)
                        .style({
                          ...s.yTick.view,
                          top: LiveLineChartState.liveLineMargin.top + tick.position,
                        })
                        .children(h.text.style(s.tickText.text).children(tick.label)),
                    ),
                    ...scene.xTicks.map((tick, idx) =>
                      h.view
                        .key(`xtick-${idx}`)
                        .style({
                          ...s.xTick.view,
                          left: LiveLineChartState.liveLineMargin.left + tick.position,
                        })
                        .children(h.text.style(s.tickText.text).children(tick.label)),
                    ),
                  ),
                ...(active
                  ? [
                      h.view
                        .key('tooltip')
                        .style({
                          ...s.tooltipAnchor.view,
                          left: Math.min(
                            Math.max(8, scene.width - 130),
                            LiveLineChartState.liveLineMargin.left + active.x + 10,
                          ),
                          top: LiveLineChartState.liveLineMargin.top,
                        })
                        .children(
                          h.view
                            .style(s.tooltipPanel.view)
                            .children(
                              h.view
                                .style(s.tooltipBody.view)
                                .children(
                                  h.view
                                    .style(s.tooltipRow.view)
                                    .children(
                                      h.text.style(s.tooltipLabel.text).children(active.timeLabel),
                                      h.text.style(s.tooltipValue.text).children(active.valueLabel),
                                    ),
                                ),
                            ),
                        ),
                    ]
                  : []),
              ]
            : []),
          h.view
            .key('touch')
            .ref(ChartTouch.chartTouchSurface)
            .style(fill)
            .prop('accessible', true)
            .prop('accessibilityRole', 'adjustable')
            .prop('accessibilityLabel', h.props.title)
            .prop('accessibilityValue', {
              text: active
                ? LiveLineChartState.liveLineSummary(active)
                : `${scene.latestLabel} (${scene.statusLabel})`,
            })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
            .on('press', ({ x, y }) => Message.Touched({ x, y }))
            .on('accessibilityAction', ({ actionName }) =>
              Message.Hovered({ index: stepIndex(model.hovered, actionName, scene.points.length) }),
            )
            .on('pointerMove', ({ offsetX }) =>
              Message.Hovered({
                index: LiveLineChartState.liveLineIndexAt(
                  scene,
                  offsetX - LiveLineChartState.liveLineMargin.left,
                ),
              }),
            )
            .on('pointerLeave', Message.Hovered({ index: -1 })),
        ),
    );
  },
});

/** Native Fabric-safe live-streaming line chart with pause state, window, and reduced-motion awareness. */
export function liveLineChart<M>(h: ThemedH<M>, options: LiveLineChartOptions) {
  return InnerLiveLine(h, {
    key: `live-line-${options.title}`,
    props: {
      title: options.title,
      data: options.data,
      value: options.value,
      windowSeconds: options.windowSeconds ?? 30,
      paused: options.paused === true,
      color: options.color,
      showPulse: options.showPulse ?? true,
    },
  });
}
