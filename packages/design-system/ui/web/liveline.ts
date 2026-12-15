import { buildLivelineScene } from '@repo/design-system/ui/liveline-geometry';
import type { LivelineScene } from '@repo/design-system/ui/liveline-geometry';
import type { LivelineMomentum, LivelineOptions } from '@repo/design-system/ui/liveline-options';
import * as LivelineState from '@repo/design-system/ui/liveline-state';
import type { LivelineSharedPropsType } from '@repo/design-system/ui/liveline-state';
import { liveline as livelineStyles } from '@repo/design-system/ui/styles/liveline';
import { button } from '@repo/design-system/ui/web/button';
import { livelineWeb } from '@repo/design-system/ui/web/internal/liveline.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

type H = Html.H<typeof LivelineState.LivelineMessage.Type>;

function momentumDotColor(momentum: LivelineMomentum, fallback: string): string {
  if (momentum === 'up') {
    return 'var(--trend-up)';
  }
  if (momentum === 'down') {
    return 'var(--error-fg)';
  }
  return fallback;
}

function valueToneStyle(enabled: boolean, scene: LivelineScene) {
  if (!enabled || scene.status !== 'ready') {
    return false;
  }
  if (scene.momentum === 'up') {
    return livelineStyles.valueUp;
  }
  return scene.momentum === 'down' ? livelineStyles.valueDown : false;
}

function timeAnchor(index: number, total: number): string {
  if (index === 0) {
    return 'start';
  }
  return index === total - 1 ? 'end' : 'middle';
}

function renderSvgPlot(h: H, p: LivelineSharedPropsType, scene: LivelineScene, hoverIndex: number) {
  const stepHover = (delta: number) => {
    if (!p.scrub || scene.pointCount <= 0) {
      return;
    }
    const base = hoverIndex < 0 ? scene.pointCount - 1 : hoverIndex;
    const next = Math.max(0, Math.min(scene.pointCount - 1, base + delta));
    return LivelineState.LivelineMessage.HoverMoved({ index: next });
  };

  return h.svg
    .class(stylex.props(livelineWeb.svg).className)
    .attrs({
      viewBox: `0 0 ${scene.width} ${scene.height}`,
      role: 'img',
      'aria-label': p.label,
      tabindex: p.scrub && scene.status === 'ready' ? '0' : undefined,
    })
    .on('blur', LivelineState.LivelineMessage.HoverCleared())
    .on('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        return stepHover(-1);
      }
      if (e.key === 'ArrowRight') {
        return stepHover(1);
      }
      return e.key === 'Escape' ? LivelineState.LivelineMessage.HoverCleared() : undefined;
    })
    .children(
      h.defs.children(
        scene.traces.map((trace) =>
          h.linearGradient
            .key(`grad-${trace.id}`)
            .attrs({
              id: `ll-fill-${p.chartKey}-${trace.id}`,
              x1: '0',
              y1: '0',
              x2: '0',
              y2: '1',
            })
            .children(
              h.stop.attrs({ offset: '0%', 'stop-color': trace.color, 'stop-opacity': '0.18' }),
              h.stop.attrs({ offset: '100%', 'stop-color': trace.color, 'stop-opacity': '0' }),
            ),
        ),
      ),
      scene.status === 'loading' &&
        h.path.class(stylex.props(livelineWeb.loadingWave).className).attrs({
          d: scene.loadingWaveD,
          fill: 'none',
          stroke: p.color,
          'stroke-width': String(p.lineWidth),
          'stroke-linecap': 'round',
        }),
      scene.gridLines.map((line, i) =>
        h.g.key(`grid-${i}`).children(
          h.line.attrs({
            x1: String(scene.plotLeft),
            x2: String(scene.plotRight),
            y1: String(line.y),
            y2: String(line.y),
            stroke: 'var(--line)',
            'stroke-opacity': '0.5',
            'stroke-width': '1',
          }),
          h.svgText
            .attrs({
              x: String(scene.plotRight + 6),
              y: String(line.y + 3),
              fill: 'var(--fg-muted)',
              'font-size': '10',
              'font-family': 'var(--font-mono)',
            })
            .children(line.label),
        ),
      ),
      scene.timeLabels.map((item, i) =>
        h.svgText
          .key(`time-${i}`)
          .attrs({
            x: String(item.x),
            y: String(scene.height - 6),
            fill: 'var(--fg-muted)',
            'font-size': '10',
            'font-family': 'var(--font-mono)',
            'text-anchor': timeAnchor(i, scene.timeLabels.length),
          })
          .children(item.label),
      ),
      scene.reference &&
        h.g.key('reference').children(
          h.line.attrs({
            x1: String(scene.plotLeft),
            x2: String(scene.plotRight),
            y1: String(scene.reference.y),
            y2: String(scene.reference.y),
            stroke: 'var(--fg-muted)',
            'stroke-opacity': '0.55',
            'stroke-width': '1',
            'stroke-dasharray': '4 4',
          }),
          scene.reference.label &&
            h.svgText
              .attrs({
                x: String(scene.plotRight - 4),
                y: String(scene.reference.y - 4),
                fill: 'var(--fg-muted)',
                'font-size': '10',
                'font-family': 'var(--font-sans)',
                'text-anchor': 'end',
              })
              .children(scene.reference.label),
        ),
      scene.traces.map((trace) =>
        h.g.key(trace.id).children(
          trace.areaD &&
            h.path.attrs({
              d: trace.areaD,
              fill: `url(#ll-fill-${p.chartKey}-${trace.id})`,
              stroke: 'none',
            }),
          h.path.attrs({
            d: trace.lineD,
            fill: 'none',
            stroke: trace.color,
            'stroke-width': String(p.lineWidth),
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          }),
          p.pulse &&
            h.circle.class(stylex.props(livelineWeb.pulseDot).className).attrs({
              cx: String(trace.endX),
              cy: String(trace.endY),
              r: '4',
              fill: momentumDotColor(scene.momentum, trace.color),
            }),
          h.circle.attrs({
            cx: String(trace.endX),
            cy: String(trace.endY),
            r: '3',
            fill: momentumDotColor(scene.momentum, trace.color),
          }),
        ),
      ),
      scene.badge &&
        h.g.key('badge').children(
          h.rect.attrs({
            x: String(scene.badge.x),
            y: String(scene.badge.y - 9),
            width: '54',
            height: '18',
            rx: '4',
            fill: p.color,
          }),
          h.svgText
            .attrs({
              x: String(scene.badge.x + 27),
              y: String(scene.badge.y + 3),
              fill: 'var(--on-accent)',
              'font-size': '10',
              'font-family': 'var(--font-mono)',
              'text-anchor': 'middle',
            })
            .children(scene.badge.label),
        ),
      scene.hover &&
        h.g.key('hover').children(
          h.line.attrs({
            x1: String(scene.hover.x),
            x2: String(scene.hover.x),
            y1: String(scene.plotTop),
            y2: String(scene.plotBottom),
            stroke: 'var(--fg-muted)',
            'stroke-opacity': '0.5',
            'stroke-width': '1',
          }),
          h.circle.attrs({
            cx: String(scene.hover.x),
            cy: String(scene.hover.y),
            r: '4',
            fill: p.color,
            stroke: 'var(--bg)',
            'stroke-width': '1.5',
          }),
        ),
    );
}

const Control = Html.component({
  name: 'Liveline',
  props: LivelineState.LivelineSharedProps,
  model: LivelineState.LivelineModel,
  message: LivelineState.LivelineMessage,
  events: LivelineState.LivelineEvents,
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
        : h.div
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(livelineStyles.statusOverlay, livelineWeb.statusOverlay).className)
            .children(
              h.span
                .class(stylex.props(livelineStyles.statusText).className)
                .children(scene.status === 'loading' ? 'Loading…' : scene.emptyText),
            );

    return h.div
      .class(stylex.props(livelineStyles.root).className, p.className)
      .attrs({ 'data-liveline-state': scene.status })
      .children(
        (p.showValue || showToggles) &&
          h.div.class(stylex.props(livelineStyles.header).className).children(
            p.showValue &&
              h.span
                .attr('data-liveline-value', 'true')
                .class(
                  stylex.props(livelineStyles.value, valueToneStyle(p.valueMomentumColor, scene))
                    .className,
                )
                .children(scene.formattedValue),
            showToggles &&
              p.series &&
              h.div.class(stylex.props(livelineStyles.toggles).className).children(
                p.series.map((s) => {
                  const visible = !model.hidden.includes(s.id);
                  return button(h, {
                    label: s.label ?? s.id,
                    variant: visible ? 'secondary' : 'ghost',
                    size: 'sm',
                    onPress: LivelineState.LivelineMessage.SeriesToggled({ id: s.id }),
                  })
                    .key(s.id)
                    .attr('aria-pressed', visible ? 'true' : 'false');
                }),
              ),
          ),
        h.div
          .class(stylex.props(livelineStyles.plotBox).className)
          .children(renderSvgPlot(h, p, scene, model.hoverIndex), statusOverlay),
        scene.hover &&
          h.div
            .class(stylex.props(livelineStyles.hoverBar).className)
            .children(
              h.span
                .class(stylex.props(livelineStyles.hoverText).className)
                .children(scene.hover.label),
              h.span
                .class(stylex.props(livelineStyles.hoverMuted).className)
                .children(scene.hover.time),
            ),
      );
  },
});

/** Live line chart supporting loading, empty, reference line, momentum value and multi-series states. */
export const liveline = <M = never>(h: Html.H<M>, options: LivelineOptions<M> = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: LivelineState.normalizeLivelineProps(options, '#5e6ad2'),
    onEmit: {
      SeriesToggle: ({ id, visible }) => options.onSeriesToggle?.(id, visible),
    },
  });
