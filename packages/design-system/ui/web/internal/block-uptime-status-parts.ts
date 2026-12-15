import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { Status } from '@repo/design-system/ui/block-colors';
import type { UptimeData } from '@repo/design-system/ui/block-uptime-status-dataset';
import * as BlockUptimeStatusFormat from '@repo/design-system/ui/block-uptime-status-format';
import type { PlacedIncident } from '@repo/design-system/ui/block-uptime-status-format';
import type { UptimeService } from '@repo/design-system/ui/block-uptime-status-options';
import * as BlockUptimeStatusState from '@repo/design-system/ui/block-uptime-status-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockUptimeStatusMount from '@repo/design-system/ui/web/internal/block-uptime-status-mount';
import { blockUptimeStatusWeb as web } from '@repo/design-system/ui/web/internal/block-uptime-status.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ArrowLeft, CircleCheck, CircleX, TriangleAlert } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const CHART_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End']);
const STATUS_ICONS = { good: CircleCheck, watch: TriangleAlert, risk: CircleX } as const;
const STATUS_INK = { good: web.inkGood, watch: web.inkWatch, risk: web.inkRisk } as const;

export function tipTransform(leftPct: number): string {
  if (leftPct < 15) {
    return 'translate(-12px, calc(-100% - 10px))';
  }
  if (leftPct > 85) {
    return 'translate(calc(-100% + 12px), calc(-100% - 10px))';
  }
  return 'translate(-50%, calc(-100% - 10px))';
}

export function statusMark<M>(
  h: Html.H<M>,
  status: Status,
  size: number,
  extra?: stylex.StyleXStyles,
) {
  return h.span
    .attr('aria-hidden', 'true')
    .class(css(web.statusMark, STATUS_INK[status], extra))
    .children(icon(h, { icon: STATUS_ICONS[status], size }));
}

type H = Html.H<typeof BlockUptimeStatusState.BlockUptimeStatusMessage.Type>;

export function renderResponsePane(
  h: H,
  d: UptimeData,
  args: {
    readonly service: UptimeService;
    readonly series: ReadonlyArray<number>;
    readonly domainLow: number;
    readonly domainHigh: number;
    readonly ticks: ReadonlyArray<number>;
    readonly avgMs: number;
    readonly chartAt: number;
    readonly chartValue: number | undefined;
    readonly chartWord: string;
  },
) {
  const { service, series, domainLow, domainHigh, ticks, avgMs, chartAt, chartValue, chartWord } =
    args;
  const { stroke, fill, xOf, yOf } = BlockUptimeStatusFormat.responsePaths(
    series,
    domainLow,
    domainHigh,
    100,
    100,
  );

  return h.div
    .key('response')
    .class(css(web.responsePane))
    .children(
      h.h3.class(css(web.sectionHeading)).children(d.labels.responseTime),
      h.p
        .class(css(web.avgLine))
        .children(
          ...BlockUptimeStatusFormat.averagedParts(d.labels.averaged, service.name).map((part) =>
            part === '{ms}' ? rollingNumber(h, { key: 'avg', text: d.count(avgMs) }) : part,
          ),
        ),
      h.div.class(css(web.chartRow)).children(
        h.div
          .attr('aria-hidden', 'true')
          .class(css(web.yAxis))
          .children(
            ticks.map((t, k) =>
              h.span
                .key(`tick-${k}`)
                .class(css(web.yTick))
                .style({ top: `${(k / 3) * 100}%` })
                .children(d.count(t)),
            ),
          ),
        h.div.class(css(web.plotCol)).children(
          h.div
            .key('plot')
            .attrs({
              role: 'application',
              tabindex: '0',
              'aria-roledescription': d.labels.chartRole,
              'aria-label': BlockAnalytics.fill(d.labels.chartHelp, { service: service.name }),
            })
            .class(css(web.plot))
            .onMount(BlockUptimeStatusMount.uptimeChartTrack({ points: series.length }))
            .on('focus', BlockUptimeStatusState.BlockUptimeStatusMessage.ChartFocused())
            .on('blur', BlockUptimeStatusState.BlockUptimeStatusMessage.ChartBlurred())
            .on(
              'keydown',
              ({ key }) =>
                CHART_KEYS.has(key)
                  ? BlockUptimeStatusState.BlockUptimeStatusMessage.ChartKey({ key })
                  : undefined,
              { preventDefault: true },
            )
            .children(
              ...[0, 1, 2, 3].map((k) =>
                h.div
                  .key(`grid-${k}`)
                  .attr('aria-hidden', 'true')
                  .class(css(web.gridLine))
                  .style({ top: `${(k / 3) * 100}%` }),
              ),
              h.svg
                .key('svg')
                .attrs({
                  viewBox: '0 0 100 100',
                  preserveAspectRatio: 'none',
                  'aria-hidden': 'true',
                  class: css(web.svg),
                })
                .children(
                  h.path.key('fill').attrs({
                    d: fill,
                    fill: 'var(--data-1-fill)',
                    'fill-opacity': '0.12',
                  }),
                  h.path.key('line').attrs({
                    d: stroke,
                    fill: 'none',
                    stroke: 'var(--data-1-ink)',
                    'stroke-width': '1.5',
                    'stroke-linejoin': 'round',
                    'vector-effect': 'non-scaling-stroke',
                  }),
                ),
              chartAt >= 0 &&
                chartValue !== undefined &&
                h.div
                  .key('cursor')
                  .attr('aria-hidden', 'true')
                  .class(css(web.cursor))
                  .style({ left: `${xOf(chartAt)}%` }),
              chartAt >= 0 &&
                chartValue !== undefined &&
                h.span
                  .key('dot')
                  .attr('aria-hidden', 'true')
                  .class(css(web.dot))
                  .style({
                    left: `${xOf(chartAt)}%`,
                    top: `${yOf(chartValue)}%`,
                    backgroundColor: 'var(--data-1-ink)',
                  }),
              chartAt >= 0 &&
                chartValue !== undefined &&
                h.div
                  .key('tip')
                  .attr('role', 'presentation')
                  .class(css(web.tip))
                  .style({
                    width: '144px',
                    left: `${xOf(chartAt)}%`,
                    top: `${yOf(chartValue)}%`,
                    transform: tipTransform(xOf(chartAt)),
                  })
                  .children(
                    h.p.class(css(web.tipSmall)).children(d.pointTime(chartAt).long),
                    h.p
                      .class(css(web.tipMain, blockChromeWeb.tabular))
                      .children(`${d.count(chartValue)} ms`),
                  ),
            ),
          h.div
            .attr('aria-hidden', 'true')
            .class(css(web.times))
            .children(
              h.span.key('t0').class(css(web.timeStart)).children(d.pointTime(0).long),
              h.span
                .key('t1')
                .class(css(web.timeMid))
                .style({ left: `${xOf(BlockUptimeStatusFormat.midPoint(series.length))}%` })
                .children(d.pointTime(BlockUptimeStatusFormat.midPoint(series.length)).clock),
              h.span
                .key('t2')
                .class(css(web.timeEnd))
                .children(d.pointTime(series.length - 1).clock),
            ),
        ),
      ),
      h.p
        .key('chart-status')
        .attr('role', 'status')
        .class(css(blockChromeWeb.srOnly))
        .children(chartWord),
    );
}

export function renderIncidentsPane(
  h: H,
  d: UptimeData,
  args: {
    readonly listed: ReadonlyArray<PlacedIncident>;
    readonly opened: PlacedIncident | undefined;
    readonly selected: number;
    readonly lastOpen: string;
    readonly returned: number;
  },
) {
  const { listed, opened, selected, lastOpen, returned } = args;

  const listRow = (inc: PlacedIncident) =>
    h.button
      .key(`inc-${inc.id}`)
      .attr('type', 'button')
      .class(css(web.incRow))
      .onMount(BlockUptimeStatusMount.uptimeFocusOn({ seq: lastOpen === inc.id ? returned : 0 }))
      .on('click', BlockUptimeStatusState.BlockUptimeStatusMessage.OpenedIncident({ id: inc.id }))
      .children(
        h.span
          .class(css(web.incLead))
          .children(
            h.span.class(css(web.incTitle, blockChromeWeb.truncate)).children(inc.title),
            h.span
              .class(css(web.incMeta))
              .children(`${d.incidentDateText(inc)}, ${d.serviceByIndex(inc.service).name}`),
          ),
        h.span
          .class(css(web.incRight))
          .children(
            h.span
              .class(css(web.incStatus))
              .children(statusMark(h, inc.status, 14), d.statusLabel[inc.status]),
            h.span.class(css(web.incMeta)).children(d.minutes(inc.minutes)),
          ),
      );

  const detailRow = (label: string, value: string) =>
    h.div
      .key(`detail-${label}`)
      .class(css(web.detailRow))
      .children(
        h.dt.class(css(web.detailDt)).children(label),
        h.dd.class(css(web.detailDd)).children(value),
      );

  return h.div
    .key('incidents')
    .class(css(web.incidentsPane))
    .children(
      opened === undefined
        ? h.div
            .key('list')
            .children(
              h.h3.class(css(web.sectionHeading)).children(d.labels.incidents),
              listed.length === 0
                ? h.p
                    .class(css(web.detailEffect))
                    .children(BlockAnalytics.fill(d.labels.noIncidents, { days: String(d.days) }))
                : h.div.class(css(web.incList)).children(listed.map(listRow)),
            )
        : h.div.key('detail').children(
            h.button
              .attr('type', 'button')
              .class(
                css(
                  blockChrome.button,
                  blockChrome.h8,
                  blockChrome.outline,
                  blockChromeWeb.interactive,
                  blockChromeWeb.hoverFill,
                ),
              )
              .onMount(BlockUptimeStatusMount.uptimeFocusOn({ seq: 1 }))
              .on('click', BlockUptimeStatusState.BlockUptimeStatusMessage.ClosedIncident())
              .children(icon(h, { icon: ArrowLeft, size: 16 }), d.labels.allIncidents),
            h.h3
              .class(css(web.detailTitle))
              .children(statusMark(h, opened.status, 16), opened.title),
            h.p.class(css(web.detailEffect)).children(opened.effect),
            h.dl
              .class(css(web.detailDl))
              .children(
                detailRow(d.labels.service, d.serviceByIndex(opened.service).name),
                detailRow(d.labels.date, d.incidentDateText(opened)),
                detailRow(d.labels.started, d.clockOf(opened.started)),
                detailRow(
                  d.labels.resolved,
                  opened.ongoing === true
                    ? d.labels.ongoing
                    : d.clockOf(BlockUptimeStatusFormat.clockAdd(opened.started, opened.minutes)),
                ),
                detailRow(d.labels.length, d.minutes(opened.minutes)),
                detailRow(d.labels.statusWord, d.statusLabel[opened.status]),
              ),
            opened.service !== selected &&
              h.button
                .attr('type', 'button')
                .class(
                  css(
                    blockChrome.button,
                    blockChrome.h8,
                    blockChrome.ghost,
                    web.showChartBtn,
                    blockChromeWeb.interactive,
                    blockChromeWeb.hoverFill,
                  ),
                )
                .on(
                  'click',
                  BlockUptimeStatusState.BlockUptimeStatusMessage.ShownInChart({
                    index: opened.service,
                  }),
                )
                .children(
                  BlockAnalytics.fill(d.labels.showInChart, {
                    service: d.serviceByIndex(opened.service).name,
                  }),
                ),
          ),
    );
}
