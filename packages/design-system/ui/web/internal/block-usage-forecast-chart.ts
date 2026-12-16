import * as BlockUsageForecastData from '@repo/design-system/ui/block-usage-forecast-data';
import type { ForecastRow, UsageDef } from '@repo/design-system/ui/block-usage-forecast-data';
import * as BlockUsageForecastState from '@repo/design-system/ui/block-usage-forecast-state';
import type { UsageText, UsageView } from '@repo/design-system/ui/block-usage-forecast-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockUsageForecastMount from '@repo/design-system/ui/web/internal/block-usage-forecast-mount';
import { blockUsageForecastWeb as web } from '@repo/design-system/ui/web/internal/block-usage-forecast.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { GripVertical } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const PLOT_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']);
const HANDLE_KEYS = new Set([
  'ArrowUp',
  'ArrowRight',
  'ArrowDown',
  'ArrowLeft',
  'PageUp',
  'PageDown',
  'Home',
  'End',
]);

function handleBudgetKey(
  usage: UsageDef,
  budget: number,
  key: string,
  shift: boolean,
): typeof BlockUsageForecastState.BlockUsageForecastMessage.Type | undefined {
  const big = usage.step * 5;
  const step = shift ? big : usage.step;
  if (key === 'ArrowUp' || key === 'ArrowRight') {
    return BlockUsageForecastState.BlockUsageForecastMessage.SetBudget({ value: budget + step });
  }
  if (key === 'ArrowDown' || key === 'ArrowLeft') {
    return BlockUsageForecastState.BlockUsageForecastMessage.SetBudget({ value: budget - step });
  }
  if (key === 'PageUp') {
    return BlockUsageForecastState.BlockUsageForecastMessage.SetBudget({ value: budget + big });
  }
  if (key === 'PageDown') {
    return BlockUsageForecastState.BlockUsageForecastMessage.SetBudget({ value: budget - big });
  }
  if (key === 'Home') {
    return BlockUsageForecastState.BlockUsageForecastMessage.SetBudget({ value: usage.step });
  }
  if (key === 'End') {
    return BlockUsageForecastState.BlockUsageForecastMessage.SetBudget({ value: usage.top });
  }
  return undefined;
}

function handlePlotKey(
  activeIndex: number,
  days: number,
  key: string,
  shift: boolean,
): typeof BlockUsageForecastState.BlockUsageForecastMessage.Type | undefined {
  const at = activeIndex >= 0 ? activeIndex : days - 1;
  const step = shift ? 4 : 1;
  if (key === 'ArrowLeft' || key === 'ArrowDown') {
    return BlockUsageForecastState.BlockUsageForecastMessage.FocusedDay({
      index: BlockUsageForecastData.clamp(at - step, 0, days - 1),
    });
  }
  if (key === 'ArrowRight' || key === 'ArrowUp') {
    return BlockUsageForecastState.BlockUsageForecastMessage.FocusedDay({
      index: BlockUsageForecastData.clamp(at + step, 0, days - 1),
    });
  }
  if (key === 'Home') {
    return BlockUsageForecastState.BlockUsageForecastMessage.FocusedDay({ index: 0 });
  }
  if (key === 'End') {
    return BlockUsageForecastState.BlockUsageForecastMessage.FocusedDay({ index: days - 1 });
  }
  return undefined;
}

function renderForecastTooltip(
  h: Html.H<typeof BlockUsageForecastState.BlockUsageForecastMessage.Type>,
  t: UsageText,
  usage: UsageDef,
  budget: number,
  activeRow: ForecastRow,
  activeX: number,
) {
  const activeGap = budget - activeRow.y;
  return h.div
    .key('tip')
    .attr('role', 'presentation')
    .class(css(web.tip))
    .style(activeX > 55 ? { left: '12px' } : { right: '12px' })
    .children(
      h.p
        .class(css(web.tipTitle))
        .children(
          `${t.longDay(activeRow.date)}${activeRow.forecast ? `, ${t.labels.forecastDay}` : ''}`,
        ),
      h.div
        .class(css(web.tipRows))
        .children(
          h.div
            .class(css(web.tipRow))
            .children(
              h.span
                .class(css(web.tipLabel))
                .children(
                  h.span.class(css(web.tipSwatch, activeRow.forecast && web.tipSwatchDashed)),
                  activeRow.forecast ? t.labels.forecast : t.labels.usedSoFar,
                ),
              h.span.class(css(web.tipVal)).children(`${t.int(activeRow.y)} ${usage.unit}`),
            ),
          activeRow.forecast &&
            h.div
              .class(css(web.tipRow))
              .children(
                h.span.class(css(web.tipLabel)).children(t.labels.range),
                h.span
                  .class(css(web.tipVal))
                  .children(`${t.int(activeRow.low)} ${t.labels.to} ${t.int(activeRow.high)}`),
              ),
          h.div
            .class(css(web.tipRow))
            .children(
              h.span.class(css(web.tipLabel)).children(t.labels.shareOfBudget),
              h.span
                .class(css(web.tipVal))
                .children(t.pct(budget === 0 ? 0 : (activeRow.y / budget) * 100)),
            ),
        ),
      h.p
        .class(css(web.tipFooter))
        .children(
          activeGap >= 0
            ? `${t.int(activeGap)} ${usage.unit} ${t.labels.underBudget}`
            : `${t.int(-activeGap)} ${usage.unit} ${t.labels.overBudget}`,
        ),
    );
}

/** Interactive SVG forecast chart, draggable budget slider handle and hover tooltip. */
export function renderForecastChart(
  h: Html.H<typeof BlockUsageForecastState.BlockUsageForecastMessage.Type>,
  v: UsageView,
  pending: boolean,
  /** The id of the failed-save note when this meter's last save failed: the handle takes the error border and points at it. */
  errorId?: string,
) {
  const { t, usage, rows, today, budget, crossing, ticks, activeIndex, activeRow, handleText } = v;
  const days = rows.length;
  const geom = BlockUsageForecastData.buildForecastGeometry(
    rows,
    usage.top,
    budget,
    crossing,
    today,
    100,
    100,
  );
  const gradientId = h.id(`usage-forecast-fill-${usage.id}`);
  const firstDate = rows[0]?.date ?? v.lastDate;
  const todayDate = rows[today - 1]?.date ?? v.lastDate;
  const { lastDate } = v;
  const todayPct = ((today - 1) / Math.max(1, days - 1)) * 100;
  const budgetTopPct = (1 - budget / usage.top) * 100;
  const activeX = activeIndex >= 0 ? geom.xAtIndex(activeIndex) : 0;
  const activeY = activeRow === undefined ? 0 : geom.yAtValue(activeRow.y);
  const chartAnnouncement =
    activeRow === undefined
      ? ''
      : `${t.longDay(activeRow.date)}: ${t.int(activeRow.y)} ${usage.unit}${activeRow.forecast ? `, ${t.labels.forecastDay}` : ''}`;

  return h.div.class(css(web.chartShell)).children(
    h.div
      .attr('aria-hidden', 'true')
      .class(css(web.yAxis))
      .children(
        ticks.map((tick) =>
          h.span
            .key(`y-${tick}`)
            .class(css(web.yTick))
            .style({ top: `${(1 - tick / usage.top) * 100}%` })
            .children(t.short(tick)),
        ),
      ),
    h.div.class(css(web.plotCol)).children(
      h.div
        .key('plot')
        .attrs({
          role: 'application',
          tabindex: '0',
          'aria-label': `${t.labels.usageByDay}, ${t.monthDay(firstDate)} ${t.labels.to} ${t.monthDay(lastDate)}. ${t.labels.chartHelp}`,
        })
        .class(css(web.plot))
        .onMount(BlockUsageForecastMount.forecastPlotTrack({ days }))
        .on(
          'focus',
          BlockUsageForecastState.BlockUsageForecastMessage.FocusedDay({ index: days - 1 }),
        )
        .on('blur', BlockUsageForecastState.BlockUsageForecastMessage.BlurredChart())
        .on(
          'keydown',
          ({ key, shift }) =>
            PLOT_KEYS.has(key) ? handlePlotKey(activeIndex, days, key, shift) : undefined,
          { preventDefault: true },
        )
        .children(
          h.svg
            .attrs({
              viewBox: '0 0 100 100',
              preserveAspectRatio: 'none',
              'aria-hidden': 'true',
              class: css(web.svg),
            })
            .children(
              h.defs.children(
                h.linearGradient
                  .attrs({ id: gradientId, x1: '0', x2: '0', y1: '0', y2: '1' })
                  .children(
                    h.stop.attrs({
                      offset: '0%',
                      'stop-color': 'var(--data-1-fill)',
                      'stop-opacity': '0.2',
                    }),
                    h.stop.attrs({
                      offset: '100%',
                      'stop-color': 'var(--data-1-fill)',
                      'stop-opacity': '0.1',
                    }),
                  ),
              ),
              ...ticks.map((tick) =>
                h.line.key(`grid-${tick}`).attrs({
                  x1: '0',
                  x2: '100',
                  y1: String(geom.yAtValue(tick)),
                  y2: String(geom.yAtValue(tick)),
                  stroke: 'var(--line)',
                  'stroke-opacity': '0.7',
                  'stroke-width': '1',
                  'vector-effect': 'non-scaling-stroke',
                }),
              ),
              h.path
                .key('fill')
                .attrs({ d: geom.pastFill, fill: `url(#${gradientId})`, stroke: 'none' }),
              h.path.key('band').attrs({
                d: geom.bandPath,
                fill: 'var(--data-1-fill)',
                'fill-opacity': '0.2',
                stroke: 'none',
              }),
              h.path.key('past').attrs({
                d: geom.pastLine,
                fill: 'none',
                stroke: 'var(--data-1-ink)',
                'stroke-width': '1.75',
                'stroke-linejoin': 'round',
                'vector-effect': 'non-scaling-stroke',
              }),
              h.path.key('future').attrs({
                d: geom.futureLine,
                fill: 'none',
                stroke: 'var(--data-1-ink)',
                'stroke-width': '1.75',
                'stroke-dasharray': '5 3',
                'vector-effect': 'non-scaling-stroke',
              }),
              h.line.key('today').attrs({
                x1: String(geom.xToday),
                x2: String(geom.xToday),
                y1: '0',
                y2: String(geom.base),
                stroke: 'var(--fg)',
                'stroke-opacity': '0.7',
                'stroke-width': '1',
                'vector-effect': 'non-scaling-stroke',
              }),
              h.line.key('budget').attrs({
                x1: '0',
                x2: '100',
                y1: String(geom.yBudget),
                y2: String(geom.yBudget),
                stroke: 'var(--fg)',
                'stroke-opacity': '0.85',
                'stroke-width': '1',
                'stroke-dasharray': '2 3',
                'vector-effect': 'non-scaling-stroke',
              }),
              geom.mark !== null &&
                h.line.key('drop').attrs({
                  x1: String(geom.mark.x),
                  x2: String(geom.mark.x),
                  y1: String(geom.mark.y),
                  y2: String(geom.base),
                  stroke: 'var(--fg)',
                  'stroke-opacity': '0.7',
                  'stroke-width': '1',
                  'stroke-dasharray': '2 3',
                  'vector-effect': 'non-scaling-stroke',
                }),
            ),
          geom.mark !== null &&
            h.span
              .key('cross-dot')
              .attr('aria-hidden', 'true')
              .class(css(web.hoverDot))
              .style({
                left: `${geom.mark.x}%`,
                top: `${geom.mark.y}%`,
                backgroundColor: 'var(--fg)',
              }),
          h.span
            .key('caption-today')
            .attr('aria-hidden', 'true')
            .class(css(web.caption, web.captionToday))
            .style({ left: `${todayPct}%` })
            .children(t.labels.today),
          h.span
            .key('caption-forecast')
            .attr('aria-hidden', 'true')
            .class(css(web.caption, web.captionForecast))
            .style({ left: `${todayPct}%` })
            .children(t.labels.forecast),
          h.div
            .key('budget-handle')
            .attrs({
              role: 'slider',
              tabindex: '0',
              'aria-label': t.labels.budget,
              'aria-busy': pending ? 'true' : undefined,
              'aria-invalid': errorId === undefined ? undefined : 'true',
              'aria-describedby': errorId,
              'aria-orientation': 'vertical',
              'aria-valuemin': String(usage.step),
              'aria-valuemax': String(usage.top),
              'aria-valuenow': String(budget),
              'aria-valuetext': handleText,
            })
            .class(css(web.handle, errorId !== undefined && web.handleError))
            .style({ top: `${budgetTopPct}%` })
            .onMount(
              BlockUsageForecastMount.budgetHandleDrag({
                budget,
                top: usage.top,
                step: usage.step,
              }),
            )
            .on(
              'keydown',
              ({ key, shift }) =>
                HANDLE_KEYS.has(key) ? handleBudgetKey(usage, budget, key, shift) : undefined,
              { preventDefault: true },
            )
            .children(
              icon(h, { icon: GripVertical, size: 12 }),
              h.span
                .key('label')
                .children(
                  `${t.labels.budget} ${t.int(budget)}${pending ? ` · ${t.labels.saving}` : ''}`,
                ),
            ),
          activeRow !== undefined &&
            h.span
              .key('hover-dot')
              .attr('aria-hidden', 'true')
              .class(css(web.hoverDot))
              .style({
                left: `${activeX}%`,
                top: `${activeY}%`,
                backgroundColor: 'var(--data-1-ink)',
              }),
          activeRow !== undefined && renderForecastTooltip(h, t, usage, budget, activeRow, activeX),
          h.span
            .key('chart-sr')
            .attr('aria-live', 'polite')
            .class(css(blockChromeWeb.srOnly))
            .children(chartAnnouncement),
        ),
      h.div
        .attr('aria-hidden', 'true')
        .class(css(web.xAxis))
        .children(
          h.span.key('x0').class(css(web.xLabelStart)).children(t.monthDay(firstDate)),
          h.span
            .key('x1')
            .class(css(web.xLabelMid))
            .style({ left: `${todayPct}%` })
            .children(t.monthDay(todayDate)),
          h.span.key('x2').class(css(web.xLabelEnd)).children(t.monthDay(lastDate)),
        ),
    ),
  );
}
