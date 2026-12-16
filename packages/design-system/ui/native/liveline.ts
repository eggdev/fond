import * as Native from '@effect/ui-native/Native';
import { buildLivelineScene } from '@repo/design-system/ui/liveline-geometry';
import type { LivelineScene } from '@repo/design-system/ui/liveline-geometry';
import type { LivelineOptions } from '@repo/design-system/ui/liveline-options';
import * as LivelineState from '@repo/design-system/ui/liveline-state';
import type { LivelineSharedPropsType } from '@repo/design-system/ui/liveline-state';
import { button } from '@repo/design-system/ui/native/button';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { liveline as livelineStyles } from '@repo/design-system/ui/native/styles/liveline';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as OrbsState from '@repo/design-system/ui/orbs-state';

function nativeValueTone(
  enabled: boolean,
  scene: LivelineScene,
  s: ReturnType<typeof livelineStyles>,
) {
  if (!enabled || scene.status !== 'ready') {
    return {};
  }
  if (scene.momentum === 'up') {
    return s.valueUp.text;
  }
  return scene.momentum === 'down' ? s.valueDown.text : {};
}

function nativeDotColor(
  momentum: LivelineScene['momentum'],
  trendUp: string,
  errorFg: string,
  fallback: string,
): string {
  if (momentum === 'up') {
    return trendUp;
  }
  return momentum === 'down' ? errorFg : fallback;
}

function renderNativePlot(
  p: LivelineSharedPropsType,
  scene: LivelineScene,
  theme: {
    readonly line: string;
    readonly fgMuted: string;
    readonly fg: string;
    readonly trendUp: string;
    readonly errorFg: string;
  },
) {
  return ChartSvg.chartSurface
    .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
    .prop('vbWidth', scene.width)
    .prop('vbHeight', scene.height)
    .prop('bbWidth', '100%')
    .prop('bbHeight', '100%')
    .children(
      ChartSvg.chartDefs.children(
        scene.traces.map((trace) =>
          ChartSvg.chartGradient(`ll-fill-${p.chartKey}-${trace.id}`, false, [
            [0, trace.color, 0.22],
            [1, trace.color, 0],
          ]),
        ),
      ),
      scene.status === 'loading' &&
        ChartSvg.chartPath
          .key('loading-wave')
          .prop('d', scene.loadingWaveD)
          .prop('fill', 'none')
          .prop('stroke', p.color)
          .prop('strokeOpacity', 0.45)
          .prop('strokeWidth', p.lineWidth),
      scene.gridLines.map((line, i) =>
        ChartSvg.chartPath
          .key(`grid-line-${i}`)
          .prop('d', `M ${scene.plotLeft},${line.y} L ${scene.plotRight},${line.y}`)
          .prop('fill', 'none')
          .prop('stroke', theme.line)
          .prop('strokeOpacity', 0.5)
          .prop('strokeWidth', 1),
      ),
      scene.gridLines.map((line, i) =>
        ChartSvg.chartText(
          scene.plotRight + 6,
          line.y + 3,
          line.label,
          theme.fgMuted,
          'start',
          10,
        ).key(`grid-lbl-${i}`),
      ),
      scene.reference &&
        ChartSvg.chartPath
          .key('ref-line')
          .prop(
            'd',
            `M ${scene.plotLeft},${scene.reference.y} L ${scene.plotRight},${scene.reference.y}`,
          )
          .prop('fill', 'none')
          .prop('stroke', theme.fgMuted)
          .prop('strokeOpacity', 0.55)
          .prop('strokeWidth', 1)
          .prop('strokeDasharray', [4, 4]),
      scene.reference?.label !== undefined &&
        scene.reference.label !== '' &&
        ChartSvg.chartText(
          scene.plotRight - 4,
          scene.reference.y - 4,
          scene.reference.label,
          theme.fgMuted,
          'end',
          10,
        ).key('ref-label'),
      scene.traces.flatMap((trace) => [
        trace.areaD
          ? ChartSvg.chartPath
              .key(`area-${trace.id}`)
              .prop('d', trace.areaD)
              .prop('fill', `url(#ll-fill-${p.chartKey}-${trace.id})`)
              .prop('stroke', 'none')
          : null,
        ChartSvg.chartPath
          .key(`line-${trace.id}`)
          .prop('d', trace.lineD)
          .prop('fill', 'none')
          .prop('stroke', trace.color)
          .prop('strokeWidth', p.lineWidth),
        ChartSvg.chartPath
          .key(`dot-${trace.id}`)
          .prop('d', OrbsState.orbCirclePath(trace.endX, trace.endY, 3.2))
          .prop('fill', nativeDotColor(scene.momentum, theme.trendUp, theme.errorFg, trace.color)),
      ]),
      scene.badge &&
        ChartSvg.chartText(
          scene.badge.x + 2,
          scene.badge.y + 3,
          scene.badge.label,
          theme.fg,
          'start',
          10,
          '600',
        ).key('badge-text'),
    );
}

const Control = Native.component({
  name: 'Liveline',
  props: LivelineState.LivelineSharedProps,
  model: LivelineState.LivelineModel,
  message: LivelineState.LivelineMessage,
  events: LivelineState.LivelineEvents,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ hidden: [], hoverIndex: -1 }),
  update: {
    SeriesToggled: ($, { id }) => {
      const series = $.props.series ?? [];
      const res = LivelineState.toggleHiddenSeries(
        $.model.hidden,
        series.map((item) => item.id),
        id,
      );
      if (!res.changed) {
        return $.model;
      }
      return $.evolve({ hidden: [...res.next] }).emit(
        LivelineState.LivelineEvents.SeriesToggle({ id, visible: res.visible }),
      );
    },
    HoverMoved: ($, { index }) => $.evolve({ hoverIndex: index }),
    HoverCleared: ($) => $.evolve({ hoverIndex: -1 }),
  },
  view: (h, model) => {
    const p = h.props;
    const t = h.reads.theme;
    const s = livelineStyles(t);
    const scene = buildLivelineScene({
      data: p.data,
      value: p.value,
      series: p.series,
      hidden: model.hidden,
      color: p.color,
      grid: p.grid,
      badge: p.badge,
      fill: p.fill,
      momentum: p.momentum,
      loading: p.loading,
      emptyText: p.emptyText,
      exaggerate: p.exaggerate,
      referenceLine: p.referenceLine,
      formatValue: p.formatValue,
      formatTime: p.formatTime,
      padding: p.padding,
      hoverIndex: model.hoverIndex,
    });
    const showToggles = Boolean(p.series && p.series.length > 1);
    const statusOverlay =
      scene.status === 'ready'
        ? null
        : h.view
            .prop('accessible', true)
            .prop('role', 'status')
            .style(s.statusOverlay.view)
            .children(
              h.text
                .style(s.statusText.text)
                .children(scene.status === 'loading' ? 'Loading…' : scene.emptyText),
            );

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', p.label)
      .style(s.root.view)
      .children(
        (p.showValue || showToggles) &&
          h.view.style(s.header.view).children(
            p.showValue &&
              h.text
                .style({ ...s.value.text, ...nativeValueTone(p.valueMomentumColor, scene, s) })
                .children(scene.formattedValue),
            showToggles &&
              p.series &&
              h.view.style(s.toggles.view).children(
                p.series.map((item) => {
                  const visible = !model.hidden.includes(item.id);
                  return button(h, {
                    label: item.label ?? item.id,
                    variant: visible ? 'secondary' : 'ghost',
                    size: 'sm',
                    onPress: LivelineState.LivelineMessage.SeriesToggled({ id: item.id }),
                  })
                    .key(item.id)
                    .prop('accessibilityState', { selected: visible });
                }),
              ),
          ),
        h.view
          .style({ ...s.plotBox.view, height: 150 })
          .children(renderNativePlot(p, scene, t), statusOverlay),
      );
  },
});

/** Live line chart supporting loading, empty, reference line, momentum value and multi-series states. */
export const liveline = <M = never>(h: ThemedH<M>, options: LivelineOptions<M> = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: LivelineState.normalizeLivelineProps(options, h.reads.theme.accent),
    onEmit: {
      SeriesToggle: ({ id, visible }) => options.onSeriesToggle?.(id, visible),
    },
  });
