import * as BlockUsageBillingData from '@repo/design-system/ui/block-usage-billing-data';
import type { BlockUsageBillingOptions } from '@repo/design-system/ui/block-usage-billing-options';
import * as BlockUsageBillingState from '@repo/design-system/ui/block-usage-billing-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockUsageBillingParts from '@repo/design-system/ui/web/internal/block-usage-billing-parts';
import { blockUsageBillingWeb as web } from '@repo/design-system/ui/web/internal/block-usage-billing.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockUsageBillingState.blockUsageBillingSpec).make({
  ...BlockUsageBillingState.blockUsageBillingState,
  view: (h, model) => {
    const { plan, over, thresholds, yMax, yTicks, alertSummary, meters } =
      BlockUsageBillingState.blockUsageBillingView(model);
    const geom = BlockUsageBillingData.buildBillingGeometry(yMax, 100, 100);

    const stat = (label: string, value: string, caption: string, warn = false, last = false) =>
      h.div
        .key(label)
        .class(css(web.stat, !last && web.statRule))
        .children(
          h.span.class(css(web.statLabel)).children(label),
          h.span
            .class(css(web.statValue))
            .children(rollingNumber(h, { key: `stat-${label}`, text: value })),
          h.span
            .class(css(web.statCaption))
            .style(warn ? { color: BlockUsageBillingData.BILLING_ORANGE } : {})
            .children(caption),
        );

    return h.section
      .attr('aria-label', 'Usage and spend')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header
          .class(css(web.head))
          .children(
            h.h2.class(css(blockChrome.title)).children('Usage and spend'),
            h.p
              .class(css(blockChrome.subtitle, web.subGap))
              .children('Fernhill Physio Group, Nov 1 to Nov 30'),
          ),
        h.div
          .class(css(web.stats))
          .children(
            stat(
              'Spent so far',
              BlockUsageBillingData.fmtUsd0(BlockUsageBillingData.BILLING_SPENT),
              `Day ${BlockUsageBillingData.BILLING_DAY} of ${BlockUsageBillingData.BILLING_DAYS}`,
            ),
            stat(
              'Projected for the period',
              BlockUsageBillingData.fmtUsd0(BlockUsageBillingData.BILLING_PROJECTED),
              over > 0 ? `${BlockUsageBillingData.fmtUsd0(over)} over budget` : 'Within budget',
              over > 0,
            ),
            stat(
              'Budget',
              BlockUsageBillingData.fmtUsd0(BlockUsageBillingData.BILLING_BUDGET),
              'Resets Dec 1',
              false,
              true,
            ),
          ),
        h.div.class(css(web.split)).children(
          h.div.class(css(web.leftPane)).children(
            h.p.attr('aria-live', 'polite').class(css(web.paceText)).children(alertSummary),
            h.div.class(css(web.chartWrap)).children(
              h.div.class(css(web.chartRow)).children(
                h.div
                  .attr('aria-hidden', 'true')
                  .class(css(web.yAxis))
                  .children(
                    yTicks.map((t) =>
                      h.span
                        .key(`y-${t}`)
                        .class(css(web.yTick))
                        .style({ top: `${(1 - t / yMax) * 100}%` })
                        .children(BlockUsageBillingData.fmtUsd0(t)),
                    ),
                  ),
                h.div.class(css(web.plot)).children(
                  h.svg
                    .attrs({
                      viewBox: '0 0 100 100',
                      preserveAspectRatio: 'none',
                      'aria-hidden': 'true',
                      class: css(web.svg),
                    })
                    .children(
                      ...yTicks.map((t) =>
                        h.line.key(`grid-${t}`).attrs({
                          x1: '0',
                          x2: '100',
                          y1: String(geom.yAtValue(t)),
                          y2: String(geom.yAtValue(t)),
                          stroke: 'var(--line)',
                          'stroke-opacity': '0.7',
                          'stroke-width': '1',
                          'vector-effect': 'non-scaling-stroke',
                        }),
                      ),
                      ...thresholds.map((t) =>
                        h.line.key(`line-${t.key}`).attrs({
                          x1: '0',
                          x2: '100',
                          y1: String(geom.yAtValue(t.value)),
                          y2: String(geom.yAtValue(t.value)),
                          stroke: t.color,
                          'stroke-width': '1',
                          'stroke-dasharray': '3 3',
                          'vector-effect': 'non-scaling-stroke',
                        }),
                      ),
                      h.path.key('spend').attrs({
                        d: geom.spendLine,
                        fill: 'none',
                        stroke: BlockUsageBillingData.BILLING_BLUE,
                        'stroke-width': '2',
                        'stroke-linejoin': 'round',
                        'vector-effect': 'non-scaling-stroke',
                      }),
                      h.path.key('proj').attrs({
                        d: geom.projLine,
                        fill: 'none',
                        stroke: BlockUsageBillingData.BILLING_BLUE,
                        'stroke-width': '2',
                        'stroke-dasharray': '2 3',
                        'vector-effect': 'non-scaling-stroke',
                      }),
                    ),
                  ...thresholds.map((t) =>
                    h.span
                      .key(`label-${t.key}`)
                      .attr('aria-hidden', 'true')
                      .class(css(web.thresholdLabel))
                      .style({ top: `${geom.yAtValue(t.value)}%`, color: t.color })
                      .children(BlockUsageBillingData.fmtUsd0(t.value)),
                  ),
                ),
              ),
              h.div
                .attr('aria-hidden', 'true')
                .class(css(web.xAxis))
                .children(
                  h.span.children('Nov 1'),
                  h.span.children(`Today, Nov ${BlockUsageBillingData.BILLING_DAY}`),
                  h.span.children('Nov 30'),
                ),
            ),
          ),
          h.div.class(css(web.rightPane)).children(
            h.div.class(css(web.planBox)).children(
              h.p.class(css(web.planHead)).children(
                h.span.class(css(web.planTitle)).children(`${plan.name} plan`),
                h.span.children(
                  h.span.class(css(web.planTitle)).children(
                    rollingNumber(h, {
                      key: 'plan-price',
                      text: BlockUsageBillingData.fmtUsd0(plan.price),
                    }),
                  ),
                  h.span.class(css(web.planUnit)).children(' a month'),
                ),
              ),
              h.dl
                .class(css(web.planDl))
                .children(
                  h.dt.class(css(web.planDt)).children('Reminder texts'),
                  h.dd
                    .class(css(web.planDd))
                    .children(`${BlockUsageBillingData.fmtNum(plan.texts)} texts`),
                  h.dt.class(css(web.planDt)).children('Video visit minutes'),
                  h.dd
                    .class(css(web.planDd))
                    .children(`${BlockUsageBillingData.fmtNum(plan.minutes)} min`),
                  h.dt.class(css(web.planDt)).children('Patient files'),
                  h.dd
                    .class(css(web.planDd))
                    .children(`${BlockUsageBillingData.fmtNum(plan.gb)} GB`),
                ),
              model.plan === 'practice'
                ? h.button
                    .key('upgrade')
                    .attr('type', 'button')
                    .class(
                      css(
                        blockChrome.button,
                        blockChrome.h9,
                        blockChrome.primary,
                        web.fullBtn,
                        blockChromeWeb.interactive,
                      ),
                    )
                    .on('click', BlockUsageBillingState.BlockUsageBillingMessage.Upgraded())
                    .children('Upgrade to Network')
                : h.button
                    .key('downgrade')
                    .attr('type', 'button')
                    .class(
                      css(
                        blockChrome.button,
                        blockChrome.h9,
                        blockChrome.secondary,
                        web.fullBtn,
                        blockChromeWeb.interactive,
                        blockChromeWeb.hoverFill,
                      ),
                    )
                    .on('click', BlockUsageBillingState.BlockUsageBillingMessage.Downgraded())
                    .children('Switch back to Practice'),
            ),
            ...meters.map((m) => BlockUsageBillingParts.renderBillingMeter(h, m)),
          ),
        ),
        h.div
          .class(css(web.split, web.splitTopRule))
          .children(
            BlockUsageBillingParts.renderBillingAlerts(h, model.alerts),
            BlockUsageBillingParts.renderBillingInvoices(h, model.notice),
          ),
      );
  },
});

/**
 * Usage and spend: cumulative spend vs. budget with projection line, editable
 * spend alerts, plan upgrade card with usage meters, and past invoices.
 */
export function blockUsageBilling<M>(h: Html.H<M>, options: BlockUsageBillingOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
