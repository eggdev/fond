import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockMrrWaterfallData from '@repo/design-system/ui/block-mrr-waterfall-data';
import type {
  BlockMrrWaterfallOptions,
  WaterfallKind,
} from '@repo/design-system/ui/block-mrr-waterfall-options';
import * as BlockMrrWaterfallState from '@repo/design-system/ui/block-mrr-waterfall-state';
import { blockAnalytics as analytics } from '@repo/design-system/ui/styles/block-analytics';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockMrrWaterfallWeb as web } from '@repo/design-system/ui/web/internal/block-mrr-waterfall.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const KINDS: ReadonlySet<string> = new Set(['new', 'upgrades', 'returned', 'downgrades', 'left']);
const isKind = (id: string): id is WaterfallKind => KINDS.has(id);
const TONE = { total: web.toneTotal, gain: web.toneGain, loss: web.toneLoss } as const;

const Control = Html.component(BlockMrrWaterfallState.blockMrrWaterfallSpec).make({
  ...BlockMrrWaterfallState.blockMrrWaterfallState,
  view: (h, model) => {
    const { props } = h;
    const v = BlockMrrWaterfallState.blockMrrWaterfallView(props, model);
    const { labels, f, many } = v;
    const titleId = h.id('mrr-waterfall-title');
    const {
      p,
      percent,
      steps,
      scale,
      show,
      showSigned,
      lo,
      hi,
      step,
      at,
      gridlines,
      kind,
      list,
      kept,
      keptPlus,
      gain,
      endingDeltaPct,
    } = v;

    const deltaUp = endingDeltaPct >= 0;
    const deltaNode = h.span
      .class(css(web.deltaRow, blockChromeWeb.tabular, deltaUp ? web.deltaGood : web.deltaBad))
      .children(
        icon(h, { icon: deltaUp ? ArrowUp : ArrowDown, size: 12 }),
        h.span.class(css(blockChromeWeb.srOnly)).children(deltaUp ? labels.up : labels.down),
        f.pct(Math.abs(endingDeltaPct)),
      );

    const stat = (
      id: string,
      label: string,
      value: string,
      extra?: View.Input<typeof BlockMrrWaterfallState.BlockMrrWaterfallMessage.Type, never>,
      last = false,
    ) =>
      h.div
        .key(id)
        .class(css(web.statCell, !last && web.statRule))
        .children(
          h.span.class(css(web.statLabel)).children(label),
          h.span
            .class(css(web.statValue))
            .children(rollingNumber(h, { key: `bridge-${id}`, text: value })),
          extra,
        );

    const rowHeight = 44;
    const endStep = steps.at(-1);

    const rows = h.div
      .key('rows')
      .class(css(web.rowsWrap))
      .children(
        h.div
          .key('grid')
          .attr('aria-hidden', 'true')
          .class(css(web.gridLayer))
          .children(
            ...gridlines.map((g, i) =>
              h.div
                .key(`g${i}`)
                .class(css(web.gridLine, i === 0 && web.gridLineFirst))
                .style({ left: `${((g - lo) / (hi - lo)) * 100}%` }),
            ),
            ...steps.slice(0, -1).map((s, i) => {
              const nextStep = steps[i + 1];
              if (nextStep === undefined || nextStep.tone === 'total') {
                return null;
              }
              return h.div
                .key(`c${i}`)
                .class(css(web.connector))
                .style({
                  left: `${at(s.to)}%`,
                  top: `${i * rowHeight + 34}px`,
                  height: `${rowHeight - 24}px`,
                });
            }),
            endStep !== undefined &&
              h.div
                .key('c-end')
                .class(css(web.connector))
                .style({
                  left: `${at(endStep.to)}%`,
                  top: `${(steps.length - 2) * rowHeight + 34}px`,
                  height: `${rowHeight - 24}px`,
                }),
          ),
        ...steps.map((s, i) => {
          const hovered = model.hovered === s.id;
          const dim = model.hovered !== '' && !hovered;
          const interactive = s.tone !== 'total';
          const left = at(Math.min(s.from, s.to));
          const right = at(Math.max(s.from, s.to));
          const bar = h.span
            .key('bar')
            .attr('aria-hidden', 'true')
            .class(css(TONE[s.tone], web.bar))
            .style({
              left: `${s.tone === 'total' ? 0 : left}%`,
              width: `${s.tone === 'total' ? right : Math.max(right - left, 0.6)}%`,
              opacity: dim ? '0.3' : '1',
            });
          const valueText = s.tone === 'total' ? show(scale(s.amount)) : showSigned(s.amount);
          const label = h.span
            .key('label')
            .class(css(web.rowLabel, model.selected === s.id && web.rowLabelSelected))
            .children(
              model.selected === s.id &&
                h.span.key('marker').attr('aria-hidden', 'true').class(css(web.selectedMark)),
              s.label,
            );
          const value = h.span
            .key('value')
            .class(css(web.rowValue, blockChromeWeb.tabular))
            .style({ opacity: dim ? '0.5' : '1' })
            .children(valueText);
          const plot = h.span.key('plot').class(css(web.plotCell)).children(bar);

          if (!interactive || !isKind(s.id)) {
            return h.div
              .key(s.id)
              .class(css(web.rowCommon, web.rowRelative))
              .on(
                'pointerenter',
                BlockMrrWaterfallState.BlockMrrWaterfallMessage.Hovered({ row: s.id }),
              )
              .on(
                'pointerleave',
                BlockMrrWaterfallState.BlockMrrWaterfallMessage.Hovered({ row: '' }),
              )
              .children(label, plot, value);
          }

          const stepKind = s.id;
          const accts = p.accounts[stepKind];
          const percentOfStart = (s.amount / (p.start === 0 ? 1 : p.start)) * 100;
          const kindMeta = v.kinds.find((k) => k.kind === stepKind);

          return h.div
            .key(s.id)
            .class(css(web.rowRelative))
            .children(
              h.button
                .key('button')
                .attrs({
                  type: 'button',
                  'aria-pressed': model.selected === s.id ? 'true' : 'false',
                  'aria-label': BlockAnalytics.fill(labels.showAccounts, {
                    step: s.label,
                    n: many(accts.length, labels.accountOne, labels.accountMany),
                    amount: f.signedMoney(s.amount),
                    pct: f.signedPct(percentOfStart),
                  }),
                })
                .class(
                  css(
                    web.rowCommon,
                    web.rowBtn,
                    blockChromeWeb.interactive,
                    blockChromeWeb.buttonReset,
                  ),
                )
                .on(
                  'click',
                  BlockMrrWaterfallState.BlockMrrWaterfallMessage.Selected({ kind: s.id }),
                )
                .on(
                  'pointerenter',
                  BlockMrrWaterfallState.BlockMrrWaterfallMessage.Hovered({ row: s.id }),
                )
                .on(
                  'pointerleave',
                  BlockMrrWaterfallState.BlockMrrWaterfallMessage.Hovered({ row: '' }),
                )
                .on('focus', BlockMrrWaterfallState.BlockMrrWaterfallMessage.Hovered({ row: s.id }))
                .on('blur', BlockMrrWaterfallState.BlockMrrWaterfallMessage.Hovered({ row: '' }))
                .children(label, plot, value),
              hovered &&
                h.div
                  .key('tip')
                  .attr('role', 'status')
                  .class(css(web.tip))
                  .style({
                    top: i >= 4 ? 'auto' : '26px',
                    bottom: i >= 4 ? '26px' : 'auto',
                  })
                  .children(
                    h.p.class(css(web.tipTitle)).children(kindMeta?.title ?? s.label),
                    h.div
                      .class(css(web.tipRow))
                      .children(
                        h.span.class(css(web.tipLabel)).children(labels.amount),
                        h.span
                          .class(css(web.tipVal, blockChromeWeb.tabular))
                          .children(f.signedMoney(s.amount)),
                      ),
                    h.div
                      .class(css(web.tipRow))
                      .children(
                        h.span.class(css(web.tipLabel)).children(labels.ofStart),
                        h.span
                          .class(css(web.tipVal, blockChromeWeb.tabular))
                          .children(f.signedPct(percentOfStart)),
                      ),
                    h.div
                      .class(css(web.tipRow))
                      .children(
                        h.span.class(css(web.tipLabel)).children(labels.totalAfter),
                        h.span
                          .class(css(web.tipVal, blockChromeWeb.tabular))
                          .children(f.money(s.to)),
                      ),
                    h.p
                      .class(css(web.tipFooter))
                      .children(many(accts.length, labels.accountOne, labels.accountMany)),
                  ),
            );
        }),
      );

    const axis = h.div
      .key('axis')
      .attr('aria-hidden', 'true')
      .class(css(web.axis))
      .children(
        ...[0, 2].map((i) =>
          h.span
            .key(`t${i}`)
            .class(css(web.axisTick))
            .style({ left: `${(i / 3) * 100}%` })
            .children(percent ? f.pct(lo + i * step) : f.money(lo + i * step)),
        ),
      );

    const header = h.header.class(css(web.header, analytics.header)).children(
      h.div
        .class(css(blockChrome.headerLead, analytics.headerLead))
        .children(
          h.h2.attr('id', titleId).class(css(blockChrome.title)).children(props.title),
          props.subtitle !== '' && h.p.class(css(blockChrome.subtitle)).children(props.subtitle),
        ),
      h.div.class(css(web.pickers)).children(
        props.periods.length > 1 &&
          blockRangePicker(h, {
            key: 'mrr-waterfall-period',
            label: labels.period,
            options: props.periods,
            value: v.range,
            onChange: (id) => BlockMrrWaterfallState.BlockMrrWaterfallMessage.PickedPeriod({ id }),
          }),
        props.status === 'ready' &&
          p.start > 0 &&
          blockRangePicker(h, {
            key: 'mrr-waterfall-unit',
            label: labels.unit,
            options: [
              { value: 'money', label: labels.money },
              { value: 'percent', label: labels.percent },
            ],
            value: model.unit,
            onChange: (id) => BlockMrrWaterfallState.BlockMrrWaterfallMessage.PickedUnit({ id }),
          }),
      ),
    );
    if (props.status !== 'ready' || v.isEmpty) {
      return h.section
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', props.status === 'loading' ? 'true' : undefined)
        .class(css(blockChrome.card), props.className)
        .children(
          header,
          statusBody(h, {
            status: props.status,
            errorMessage: props.errorMessage,
            retry: props.canRetry
              ? BlockMrrWaterfallState.BlockMrrWaterfallMessage.Retried()
              : undefined,
            empty: props.empty,
            isEmpty: v.isEmpty,
            labels,
            rows: 6,
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .attr('aria-labelledby', titleId)
      .class(css(blockChrome.card), props.className)
      .children(
        header,
        h.div
          .class(css(web.statsGrid))
          .children(
            stat('ending', labels.ending, f.money(p.end), v.hasStart ? deltaNode : undefined),
            stat('keptplus', labels.keptPlus, v.hasStart ? f.pct(keptPlus) : labels.notMeasured),
            stat('kept', labels.kept, v.hasStart ? f.pct(kept) : labels.notMeasured),
            stat('gain', labels.gainToLoss, `${gain.toFixed(1)}×`, undefined, true),
          ),
        h.div.class(css(web.mainGrid)).children(
          h.div
            .key('chart')
            .children(
              h.p.attr('aria-live', 'polite').class(css(web.summaryLine)).children(v.headline),
              h.p.class(css(blockChromeWeb.srOnly)).children(v.summary),
              rows,
              axis,
            ),
          h.div
            .key('accounts')
            .attr('aria-live', 'polite')
            .children(
              h.h3.class(css(web.accountsTitle)).children(kind.title),
              h.div.class(css(web.accountsList)).children(
                ...list.slice(0, BlockMrrWaterfallData.WATERFALL_MAX_ROWS).map((acct) =>
                  h.div
                    .key(`${kind.kind}-${acct.name}`)
                    .class(css(web.accountRow))
                    .children(
                      h.span
                        .attr('title', acct.name)
                        .class(css(web.accountName, blockChromeWeb.truncate))
                        .children(acct.name),
                      h.span
                        .class(css(web.accountPlan, blockChromeWeb.truncate))
                        .children(acct.plan),
                      h.span
                        .class(css(web.accountAmt, blockChromeWeb.tabular))
                        .children(
                          percent
                            ? f.signedPct((acct.amount / p.start) * 100)
                            : f.signedMoney(acct.amount),
                        ),
                    ),
                ),
                list.length > BlockMrrWaterfallData.WATERFALL_MAX_ROWS &&
                  h.p
                    .key('more')
                    .class(css(web.moreNote))
                    .children(
                      many(
                        list.length - BlockMrrWaterfallData.WATERFALL_MAX_ROWS,
                        labels.moreOne,
                        labels.moreMany,
                      ),
                    ),
              ),
            ),
        ),
      );
  },
});

/**
 * Revenue bridge: recurring revenue from the start of a period to its end, one
 * bar for each kind of move.
 */
export function blockMrrWaterfall<M>(h: Html.H<M>, options: BlockMrrWaterfallOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockMrrWaterfallState.blockMrrWaterfallProps(options),
    onEmit: BlockMrrWaterfallState.blockMrrWaterfallEmit(options),
  });
}
