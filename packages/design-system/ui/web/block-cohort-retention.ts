import type { BlockCohortRetentionOptions } from '@repo/design-system/ui/block-cohort-retention-options';
import * as BlockCohortRetentionState from '@repo/design-system/ui/block-cohort-retention-state';
import { blockAnalytics as analytics } from '@repo/design-system/ui/styles/block-analytics';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import * as BlockCohortRetentionParts from '@repo/design-system/ui/web/internal/block-cohort-retention-parts';
import { blockCohortRetentionWeb as web } from '@repo/design-system/ui/web/internal/block-cohort-retention.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockCohortRetentionState.blockCohortRetentionSpec).make({
  ...BlockCohortRetentionState.blockCohortRetentionState,
  view: (h, model) => {
    const p = h.props;
    const v = BlockCohortRetentionState.blockCohortRetentionView(p, model);
    const { labels } = v;
    const titleId = h.id('cohort-retention-title');

    const stat = (id: string, label: string, value: string, sub: string, last = false) =>
      h.div
        .key(id)
        .class(css(web.statCell, !last && web.statRule))
        .children(
          h.span.class(css(web.statLabel)).children(label),
          h.span
            .class(css(web.statValue))
            .children(rollingNumber(h, { key: `cohort-${id}`, text: value })),
          h.span.class(css(web.statSub)).children(sub),
        );

    return h.section
      .attr('aria-labelledby', titleId)
      .attr('aria-busy', p.status === 'loading' ? 'true' : undefined)
      .class(css(blockChrome.card), p.className)
      .children(
        h.div.class(css(blockChrome.header, analytics.header)).children(
          h.div
            .class(css(blockChrome.headerLead, analytics.headerLead))
            .children(
              h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
              p.subtitle !== '' && h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
            ),
          h.div.class(css(web.pickers)).children(
            p.segments.length > 1 &&
              blockRangePicker(h, {
                key: 'cohort-retention-segment',
                label: labels.segment,
                options: p.segments,
                value: v.segment,
                onChange: (id) =>
                  BlockCohortRetentionState.BlockCohortRetentionMessage.PickedSegment({ id }),
              }),
            blockRangePicker(h, {
              key: 'cohort-retention-view',
              label: labels.view,
              options: v.views,
              value: model.view,
              onChange: (id) =>
                BlockCohortRetentionState.BlockCohortRetentionMessage.PickedView({ id }),
            }),
          ),
        ),
        statusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry
            ? BlockCohortRetentionState.BlockCohortRetentionMessage.Retried()
            : undefined,
          empty: p.empty,
          isEmpty: v.cohorts.length === 0,
          labels,
          rows: 5,
          ready: () =>
            h.div.key('ready').children(
              h.div
                .class(css(web.statsGrid))
                .children(
                  ...v.stats.map((s, i) =>
                    stat(`after-${s.m}`, s.label, s.pctText, s.sub, i === v.stats.length - 1),
                  ),
                ),
              model.view === 'curves'
                ? BlockCohortRetentionParts.renderCohortCurves(h, v, {
                    cohort: model.cohort,
                    month: model.month,
                  })
                : BlockCohortRetentionParts.renderCohortHeatmap(h, v, {
                    cohort: model.heatCohort,
                    month: model.heatMonth,
                  }),
            ),
        }),
      );
  },
});

/**
 * Cohort retention: each cohort's share still active month by month, as a
 * heatmap or as curves, with pooled figures after 1, 3 and 6 months.
 */
export function blockCohortRetention<M>(h: Html.H<M>, options: BlockCohortRetentionOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockCohortRetentionState.blockCohortRetentionProps(options),
    onEmit: BlockCohortRetentionState.blockCohortRetentionEmit(options),
  });
}
