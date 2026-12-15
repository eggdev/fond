import type { BlockBudgetVarianceOptions } from '@repo/design-system/ui/block-budget-variance-options';
import * as BlockBudgetVarianceState from '@repo/design-system/ui/block-budget-variance-state';
import { blockAnalytics as analytics } from '@repo/design-system/ui/styles/block-analytics';
import { blockBudgetVariance as s } from '@repo/design-system/ui/styles/block-budget-variance';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import * as BlockBudgetVarianceParts from '@repo/design-system/ui/web/internal/block-budget-variance-parts';
import { blockBudgetVarianceWeb as web } from '@repo/design-system/ui/web/internal/block-budget-variance.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown } from 'lucide';

const align = { start: null, center: web.centered, end: web.flushEnd } as const;

const Control = Html.component(BlockBudgetVarianceState.blockBudgetVarianceSpec).make({
  ...BlockBudgetVarianceState.blockBudgetVarianceState,
  view: (h, model) => {
    const p = h.props;
    const { period, labels, total, totalText, teams, axis } =
      BlockBudgetVarianceState.blockBudgetVarianceView(p, model);
    const titleId = h.id('budget-variance-title');

    const totalCard = h.div
      .key('total')
      .attr('role', 'group')
      .attr('aria-label', totalText.summary)
      .class(AgentKit.css(s.total))
      .children(
        h.div
          .class(AgentKit.css(s.top))
          .children(
            h.div
              .class(AgentKit.css(s.lead))
              .children(
                h.p
                  .attr('aria-hidden', 'true')
                  .class(AgentKit.css(s.totalName))
                  .children(p.totalLabel),
                BlockBudgetVarianceParts.subLine(h, 'total', totalText, labels.of),
              ),
            BlockBudgetVarianceParts.figureBlock(h, 'total', total, totalText),
          ),
        BlockBudgetVarianceParts.bar(h, { figures: total, slot: null, size: 'total' }),
      );

    const teamRow = ({ team, slot, figures, text, open, lines }: (typeof teams)[number]) => {
      const bodyId = h.id(`budget-variance-${team.id}`);
      return h.div
        .key(team.id)
        .class(AgentKit.css(s.team))
        .children(
          h.button
            .key('trigger')
            .attr('type', 'button')
            .attr('aria-expanded', open ? 'true' : 'false')
            .attr('aria-controls', bodyId)
            .class(AgentKit.css(s.trigger, web.trigger))
            .on(
              'click',
              BlockBudgetVarianceState.BlockBudgetVarianceMessage.Toggled({ id: team.id }),
            )
            .children(
              // The name comes from this text: a label would not hold the text the figures show.
              h.span.class(AgentKit.css(blockChromeWeb.srOnly)).children(text.summary),
              h.span
                .attr('aria-hidden', 'true')
                .class(AgentKit.css(s.top))
                .children(
                  h.span
                    .class(AgentKit.css(s.lead))
                    .children(
                      h.span.class(AgentKit.css(s.name)).children(team.name),
                      BlockBudgetVarianceParts.subLine(h, team.id, text, labels.of),
                    ),
                  h.span
                    .class(AgentKit.css(s.trail))
                    .children(
                      BlockBudgetVarianceParts.figureBlock(h, team.id, figures, text),
                      h.span
                        .class(AgentKit.css(s.chevron, web.turn, open && web.turned))
                        .children(icon(h, { icon: ChevronDown, size: 16 })),
                    ),
                ),
              BlockBudgetVarianceParts.bar(h, { figures, slot, size: 'thick' }),
            ),
          h.div
            .key('body')
            .attr('id', bodyId)
            .attr('role', 'region')
            .attr('aria-label', `${team.name} ${labels.lines}`)
            .attr('inert', open ? undefined : '')
            .class(AgentKit.css(web.panel, open ? web.panelOpen : web.panelClosed))
            .children(
              h.div.class(AgentKit.css(web.clip)).children(
                h.ul.class(AgentKit.css(s.lines, web.listReset)).children(
                  lines.map(({ line, figures: lf, text: lt }) => {
                    const id = `${team.id}-${line.name}`;
                    return h.li
                      .key(line.name)
                      .attr('aria-label', lt.summary)
                      .class(AgentKit.css(s.line))
                      .children(
                        h.div
                          .attr('aria-hidden', 'true')
                          .class(AgentKit.css(s.top))
                          .children(
                            h.div
                              .class(AgentKit.css(s.lead))
                              .children(
                                h.span.class(AgentKit.css(s.name)).children(line.name),
                                BlockBudgetVarianceParts.subLine(h, id, lt, labels.of),
                              ),
                            BlockBudgetVarianceParts.figureBlock(h, id, lf, lt),
                          ),
                        BlockBudgetVarianceParts.bar(h, { figures: lf, slot, size: 'thin' }),
                      );
                  }),
                ),
              ),
            ),
        );
    };

    return h.section
      .attr('aria-labelledby', titleId)
      .attr('aria-busy', p.status === 'loading' ? 'true' : undefined)
      .class(AgentKit.css(blockChrome.card), p.className)
      .children(
        h.header.class(AgentKit.css(blockChrome.header, analytics.header)).children(
          h.div
            .class(AgentKit.css(blockChrome.headerLead, analytics.headerLead))
            .children(
              h.h2.attr('id', titleId).class(AgentKit.css(blockChrome.title)).children(p.title),
              p.subtitle !== '' &&
                h.p.class(AgentKit.css(blockChrome.subtitle)).children(p.subtitle),
            ),
          p.periods.length > 1 &&
            h.div.class(AgentKit.css(s.controls)).children(
              blockRangePicker(h, {
                key: 'budget-variance-period',
                label: labels.period,
                options: p.periods,
                value: period,
                onChange: (value) =>
                  BlockBudgetVarianceState.BlockBudgetVarianceMessage.PickedPeriod({
                    period: value,
                  }),
              }),
            ),
        ),
        statusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry
            ? BlockBudgetVarianceState.BlockBudgetVarianceMessage.Retried()
            : undefined,
          empty: p.empty,
          isEmpty: teams.length === 0,
          labels,
          rows: 5,
          ready: () =>
            h.div
              .key('ready')
              .class(AgentKit.css(s.body))
              .children(
                h.div
                  .attr('aria-hidden', 'true')
                  .class(AgentKit.css(s.axis))
                  .children(
                    axis.map((tick) =>
                      h.span
                        .key(String(tick.at))
                        .class(AgentKit.css(s.axisLabel, align[tick.align]))
                        .style({ left: `${tick.at}%` })
                        .children(tick.label),
                    ),
                  ),
                totalCard,
                h.div.class(AgentKit.css(s.teams)).children(teams.map(teamRow)),
              ),
        }),
      );
  },
});

/**
 * Budget against actual: each team's spend as a bar against its budget (the
 * tick is 100%, anything past it takes the warning fill) for the period the
 * caller passes. A team opens to show its lines; one team is open at a time.
 */
export function blockBudgetVariance<M>(h: Html.H<M>, options: BlockBudgetVarianceOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockBudgetVarianceState.blockBudgetVarianceProps(options),
    onEmit: BlockBudgetVarianceState.blockBudgetVarianceEmit(options),
  });
}
