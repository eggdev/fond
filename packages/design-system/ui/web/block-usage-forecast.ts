import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import { usageForecastLabels } from '@repo/design-system/ui/block-usage-forecast-options';
import type { BlockUsageForecastOptions } from '@repo/design-system/ui/block-usage-forecast-options';
import * as BlockUsageForecastState from '@repo/design-system/ui/block-usage-forecast-state';
import { blockAnalytics as analytics } from '@repo/design-system/ui/styles/block-analytics';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { renderForecastChart } from '@repo/design-system/ui/web/internal/block-usage-forecast-chart';
import { blockUsageForecastWeb as web } from '@repo/design-system/ui/web/internal/block-usage-forecast.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { CircleAlert } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockUsageForecastState.blockUsageForecastSpec).make({
  ...BlockUsageForecastState.blockUsageForecastState,
  view: (h, model) => {
    const p = h.props;
    const v = BlockUsageForecastState.blockUsageForecastView(p, model);
    const t = v?.t;
    const labels = BlockAnalytics.withLabels(usageForecastLabels, p.labels);
    const titleId = h.id('usage-forecast-title');
    const stat = (
      id: string,
      label: string,
      value: string,
      sub: string,
      unit: string,
      last = false,
    ) =>
      h.div
        .key(id)
        .class(css(web.stat, !last && web.statRule))
        .children(
          h.span.class(css(web.statLabel)).children(label),
          h.span
            .class(css(web.statValue))
            .children(
              rollingNumber(h, { key: `usage-${id}`, text: value }),
              unit !== '' && h.span.key('unit').children(` ${unit}`),
            ),
          h.span.class(css(web.statSub)).children(sub),
        );

    const errorId = h.id('budget-error');
    const ready = (x: NonNullable<typeof v>, f: NonNullable<typeof t>) => {
      const { usage } = x;
      return h.div.key('ready').children(
        h.h3.attr('aria-live', 'polite').class(css(web.headline)).children(x.headline),
        h.div
          .class(css(web.stats))
          .children(
            stat(
              'used',
              f.labels.usedSoFar,
              f.int(usage.used),
              `${f.pct(x.usedPct)} ${f.labels.ofBudget}`,
              usage.unit,
            ),
            stat(
              'projected',
              `${f.labels.by} ${f.monthDay(x.lastDate)}`,
              f.int(usage.projected),
              `${f.int(usage.low)} ${f.labels.to} ${f.int(usage.high)}`,
              usage.unit,
            ),
            stat(
              'cost',
              f.labels.extraCost,
              f.money(x.costMid),
              x.noExtra
                ? f.labels.noneExpected
                : `${f.money(x.costLow)} ${f.labels.to} ${f.money(x.costHigh)}`,
              '',
              true,
            ),
          ),
        renderForecastChart(
          h,
          x,
          p.pendingBudget === x.usage.id,
          BlockUsageForecastState.budgetFailed(p, x.usage.id) ? errorId : undefined,
        ),
        BlockUsageForecastState.budgetNoteShown(p) &&
          h.p
            .key('budget-error')
            .attr('id', errorId)
            .attr('role', 'alert')
            .class(css(web.budgetError))
            .children(icon(h, { icon: CircleAlert, size: 14 }), p.budgetError),
      );
    };

    return h.section
      .attr('aria-labelledby', titleId)
      .attr('aria-busy', p.status === 'loading' ? 'true' : undefined)
      .class(css(blockChrome.card), p.className)
      .children(
        h.header.class(css(web.header)).children(
          h.div
            .class(css(blockChrome.headerLead, analytics.headerLead))
            .children(
              h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
              p.subtitle !== '' && h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
            ),
          p.meters.length > 1 &&
            blockRangePicker(h, {
              key: 'usage-forecast-tabs',
              label: labels.meter,
              options: p.meters.map((m) => ({ value: m.id, label: m.label })),
              value: v?.usage.id ?? model.tab,
              onChange: (value) =>
                BlockUsageForecastState.BlockUsageForecastMessage.PickedTab({ tab: value }),
            }),
        ),
        statusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry
            ? BlockUsageForecastState.BlockUsageForecastMessage.Retried()
            : undefined,
          empty: p.empty,
          isEmpty: v === null || t === undefined,
          labels,
          rows: 4,
          ready: () => (v === null || t === undefined ? h.div.key('none') : ready(v, t)),
        }),
      );
  },
});

/**
 * Usage forecast: cumulative usage so far, linear projection with confidence band,
 * and a draggable budget line. The caller owns each budget and answers
 * `onBudgetChange`; the crossing date and extra cost follow it.
 */
export function blockUsageForecast<M>(h: Html.H<M>, options: BlockUsageForecastOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockUsageForecastState.blockUsageForecastProps(options),
    onEmit: BlockUsageForecastState.blockUsageForecastEmit(options),
  });
}
