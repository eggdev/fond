import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiInsightCardData from '@repo/design-system/ui/block-ai-insight-card-data';
import * as BlockAiInsightCardState from '@repo/design-system/ui/block-ai-insight-card-state';
import type { insightView } from '@repo/design-system/ui/block-ai-insight-card-state';
import { blockAiInsightCard as styles } from '@repo/design-system/ui/styles/block-ai-insight-card';
import * as InternalAgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { insightPlotTrack } from '@repo/design-system/ui/web/internal/block-ai-insight-card-mount';
import { blockAiInsightCardWeb as web } from '@repo/design-system/ui/web/internal/block-ai-insight-card.stylex';
import { Match } from 'effect';
import type { Html } from 'effect/ui/html';

type H = Html.H<typeof BlockAiInsightCardState.InsightMessage.Type>;
type View = ReturnType<typeof insightView>;

const BLUE = AgentKit.toneColors.blue.solid;
const MUTED = `color-mix(in oklch, var(--fg-muted) ${BlockAiInsightCardData.PREVIOUS_OPACITY * 100}%, transparent)`;
const plot = BlockAiInsightCardData.insightPlot(100, 100);
const FILL_ID = 'insight-card-fill';

const KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']);

const move = (key: string, shift: boolean, at: number): number => {
  const last = BlockAiInsightCardData.DAYS.length - 1;
  const from = at >= 0 ? at : last;
  const step = shift ? 4 : 1;
  return Match.value(key).pipe(
    Match.whenOr('ArrowLeft', 'ArrowDown', () => Math.max(0, from - step)),
    Match.whenOr('ArrowRight', 'ArrowUp', () => Math.min(last, from + step)),
    Match.when('Home', () => 0),
    Match.orElse(() => last),
  );
};

const series = (h: H) =>
  h.svg
    .attrs({ viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' })
    .class(InternalAgentKit.css(web.svg))
    .children(
      h.defs.children(
        h.linearGradient
          .attrs({ id: FILL_ID, x1: '0', x2: '0', y1: '0', y2: '1' })
          .children(
            h.stop.attrs({ offset: '0%', 'stop-color': BLUE, 'stop-opacity': '0.14' }),
            h.stop.attrs({ offset: '100%', 'stop-color': BLUE, 'stop-opacity': '0.1' }),
          ),
      ),
      h.path.key('area').attrs({ d: plot.area, fill: `url(#${FILL_ID})`, stroke: 'none' }),
      h.path.key('last').attrs({
        d: plot.lastLine,
        fill: 'none',
        stroke: MUTED,
        'stroke-width': '1.25',
        'stroke-dasharray': '3 3',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'vector-effect': 'non-scaling-stroke',
      }),
      h.path.key('this').attrs({
        d: plot.thisLine,
        fill: 'none',
        stroke: BLUE,
        'stroke-width': '1.75',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'vector-effect': 'non-scaling-stroke',
      }),
    );

export const percent = (n: number) => `${n}%`;

const markers = (h: H, v: View, tick: number) =>
  v.drivers.map((d, i) => {
    const done = v.done(i);
    const started = v.started(i) || BlockAiInsightCardData.wordsOf(tick, 1 + i * 2) > 0;
    return h.span
      .key(`marker-${i}`)
      .attr('aria-hidden', 'true')
      .class(
        InternalAgentKit.css(styles.marker, web.marker, !(v.open && started) && web.markerHidden),
      )
      .style({
        left: percent((plot.x(d.day) / 100) * 100),
        top: `calc(${plot.y(BlockAiInsightCardData.THIS_WEEK[d.day] ?? 0)}% - var(--spacing) * 4.5)`,
        ...(done
          ? { backgroundColor: BlockAiInsightCardData.driverColor(d), color: 'var(--bg)' }
          : {}),
      })
      .children(String(i + 1));
  });

const tooltip = (h: H, day: number) => {
  const x = plot.x(day);
  const row = (id: string, label: string, value: number, color: string, dashed: boolean) =>
    h.div
      .key(id)
      .class(InternalAgentKit.css(styles.tipRow))
      .children(
        h.span.class(InternalAgentKit.css(styles.tipLabel)).children(
          h.span
            .attr('aria-hidden', 'true')
            .class(InternalAgentKit.css(dashed ? styles.swatchDashed : styles.swatch))
            .style({ borderColor: color }),
          label,
        ),
        h.span.class(InternalAgentKit.css(styles.tipValue)).children(`${value} visits`),
      );
  return [
    h.span
      .key('crosshair')
      .attr('aria-hidden', 'true')
      .class(InternalAgentKit.css(web.crosshair))
      .style({
        left: percent(x),
        backgroundImage:
          'linear-gradient(to bottom, transparent, var(--fg-muted) 20%, var(--fg-muted) 80%, transparent)',
      }),
    h.span
      .key('dot-last')
      .attr('aria-hidden', 'true')
      .class(InternalAgentKit.css(web.dot))
      .style({
        left: percent(x),
        top: percent(plot.y(BlockAiInsightCardData.LAST_WEEK[day] ?? 0)),
        backgroundColor: MUTED,
        boxShadow: '0 0 0 2px var(--surface)',
      }),
    h.span
      .key('dot-this')
      .attr('aria-hidden', 'true')
      .class(InternalAgentKit.css(web.dot))
      .style({
        left: percent(x),
        top: percent(plot.y(BlockAiInsightCardData.THIS_WEEK[day] ?? 0)),
        backgroundColor: BLUE,
        boxShadow: `0 0 0 2px var(--surface), 0 0 0 5px ${AgentKit.toneColors.blue.dim}`,
      }),
    h.div
      .key('tip')
      .attr('role', 'presentation')
      .class(InternalAgentKit.css(styles.tip, web.tip))
      .style(x > 55 ? { right: `calc(${100 - x}% + 12px)` } : { left: `calc(${x}% + 12px)` })
      .children(
        h.p
          .class(InternalAgentKit.css(styles.tipTitle))
          .children(BlockAiInsightCardData.DAYS[day] ?? ''),
        h.div
          .class(InternalAgentKit.css(styles.tipRows))
          .children(
            row('this', 'This week', BlockAiInsightCardData.THIS_WEEK[day] ?? 0, BLUE, false),
            row('last', 'Last week', BlockAiInsightCardData.LAST_WEEK[day] ?? 0, MUTED, true),
          ),
      ),
  ];
};

const dayAlign = (i: number) => {
  if (i === 0) {
    return web.start;
  }
  return i === BlockAiInsightCardData.DAYS.length - 1 ? web.end : web.center;
};

export const chart = (h: H, v: View, tick: number, day: number) =>
  h.div
    .key('chart')
    .attrs({ role: 'application', tabindex: '0', 'aria-label': BlockAiInsightCardData.PLOT_LABEL })
    .class(InternalAgentKit.css(styles.chart, web.chart))
    .onMount(insightPlotTrack({}))
    .on(
      'focus',
      BlockAiInsightCardState.InsightMessage.Hovered({
        index: day < 0 ? BlockAiInsightCardData.DAYS.length - 1 : day,
      }),
    )
    .on('blur', BlockAiInsightCardState.InsightMessage.Hovered({ index: -1 }))
    .on(
      'keydown',
      ({ key, shift }) =>
        KEYS.has(key)
          ? BlockAiInsightCardState.InsightMessage.Hovered({ index: move(key, shift, day) })
          : undefined,
      { preventDefault: true },
    )
    .children(
      h.div
        .class(InternalAgentKit.css(styles.plot))
        .children(series(h), markers(h, v, tick), !(day < 0) && tooltip(h, day)),
      BlockAiInsightCardData.DAYS.map((label, i) =>
        h.span
          .key(`day-${label}`)
          .attr('aria-hidden', 'true')
          .class(InternalAgentKit.css(styles.dayLabel, dayAlign(i)))
          .style(
            i === 0 || i === BlockAiInsightCardData.DAYS.length - 1
              ? {}
              : { left: percent(plot.x(i)) },
          )
          .children(label),
      ),
      h.span
        .attr('aria-live', 'polite')
        .class(InternalAgentKit.srOnly)
        .children(day < 0 ? '' : BlockAiInsightCardData.dayAnnouncement(day)),
    );

export const legend = (h: H) =>
  h.div
    .attr('aria-hidden', 'true')
    .class(InternalAgentKit.css(styles.legend))
    .children(
      h.span
        .class(InternalAgentKit.css(styles.legendItem))
        .children(
          h.span.class(InternalAgentKit.css(styles.swatch)).style({ borderColor: BLUE }),
          'This week',
        ),
      h.span
        .class(InternalAgentKit.css(styles.legendItem))
        .children(
          h.span.class(InternalAgentKit.css(styles.swatchDashed)).style({ borderColor: MUTED }),
          'Last week',
        ),
    );
