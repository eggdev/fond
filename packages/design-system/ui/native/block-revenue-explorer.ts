import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockRevenueExplorerData from '@repo/design-system/ui/block-revenue-explorer-data';
import type { BlockRevenueExplorerOptions } from '@repo/design-system/ui/block-revenue-explorer-options';
import * as BlockRevenueExplorerState from '@repo/design-system/ui/block-revenue-explorer-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as BlockRevenueExplorerParts from '@repo/design-system/ui/native/internal/block-revenue-explorer-parts';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const PLOT_W = 300;
const PLOT_H = 180;
const STRIP_W = 300;
const STRIP_H = 48;

const Control = Native.component({
  ...BlockRevenueExplorerState.blockRevenueExplorerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockRevenueExplorerState.blockRevenueExplorerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const v = BlockRevenueExplorerState.blockRevenueExplorerView(p, model);
    const { labels: words, start, end, count, stats, shown, activeRange, top, bottom, rows } = v;
    const { ticks, fmtMoney, fmtSignedMoney, fmtPct, tickLabel } = v;
    const seriesFill = { new: theme.data1Fill, upgrades: theme.data2Fill, lost: theme.data6Fill };
    const badge = (value: number, good: 'up' | 'down') =>
      BlockRevenueExplorerParts.nativeDeltaBadge(h, value, good, fmtPct(value));
    const geom = BlockRevenueExplorerData.buildExplorerGeometry(
      rows,
      shown('new'),
      shown('upgrades'),
      bottom,
      top,
      PLOT_W,
      PLOT_H,
    );
    const { stripLine, stripFill } = v.strip;
    const lastIdx = rows.length - 1;
    const midIdx = Math.floor(lastIdx / 2);
    const blue = theme.data1Fill;

    const { ready } = v;
    const header = h.view.style(chrome.header.view).children(
      h.view
        .style(chrome.headerLead.view)
        .children(
          h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
          v.windowText !== '' && h.text.style(chrome.subtitle.text).children(v.windowText),
        ),
      ready &&
        blockRangePicker(h, {
          key: 'revenue-explorer-range',
          label: words.range,
          options: v.rangeOptions,
          value: activeRange,
          onChange: (value) =>
            value === 'custom'
              ? BlockRevenueExplorerState.BlockRevenueExplorerMessage.Ignored()
              : BlockRevenueExplorerState.BlockRevenueExplorerMessage.PickedRange({
                  months: Number(value),
                }),
        }),
    );
    if (!ready) {
      return h.view
        .prop('accessibilityLabel', p.title)
        .prop('accessibilityState', { busy: p.status === 'loading' })
        .style(chrome.card.view)
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockRevenueExplorerState.BlockRevenueExplorerMessage.Retried()
              : undefined,
            empty: v.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 6,
            ready: () => null,
          }),
        );
    }

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', p.title)
      .style(chrome.card.view)
      .children(
        header,
        BlockRevenueExplorerParts.nativeStatCard(
          h,
          'latest',
          words.latest,
          fmtMoney(stats.end),
          badge(BlockRevenueExplorerData.pctChange(stats.end, stats.start), 'up'),
          v.since,
        ),
        BlockRevenueExplorerParts.nativeStatCard(
          h,
          'added',
          words.addedPerMonth,
          fmtSignedMoney(stats.perMonth),
          stats.prior === null
            ? h.text.style({ fontSize: 12, color: theme.fgMuted }).children(words.noEarlier)
            : badge(BlockRevenueExplorerData.pctChange(stats.perMonth, stats.prior.perMonth), 'up'),
          stats.prior === null ? '' : words.periodBefore,
        ),
        BlockRevenueExplorerParts.nativeStatCard(
          h,
          'lost',
          words.lostPerMonth,
          fmtPct(stats.churn),
          stats.prior === null
            ? h.text.style({ fontSize: 12, color: theme.fgMuted }).children(words.noEarlier)
            : badge(BlockRevenueExplorerData.pctChange(stats.churn, stats.prior.churn), 'down'),
          stats.prior === null ? '' : words.periodBefore,
        ),
        h.view
          .style({
            padding: NativeTokens.nativeMetrics.spacing * 5,
            gap: NativeTokens.nativeMetrics.spacing * 3,
          })
          .children(
            h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
              BlockRevenueExplorerData.SERIES_IDS.map((id) => {
                const on = shown(id);
                const c = seriesFill[id];
                return Pressable(h, {
                  onPress: BlockRevenueExplorerState.BlockRevenueExplorerMessage.ToggledSeries({
                    id,
                  }),
                })
                  .key(id)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', v.seriesLabel[id])
                  .prop('accessibilityState', { selected: on })
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    height: 36,
                    paddingHorizontal: 14,
                    borderRadius: 9999,
                    borderWidth: 1,
                    borderColor: theme.line,
                  })
                  .children(
                    h.view.style({
                      width: 8,
                      height: 8,
                      borderRadius: 9999,
                      borderWidth: 1,
                      borderColor: c,
                      backgroundColor: on ? c : 'transparent',
                    }),
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 13,
                        color: on ? theme.fg : theme.fgMuted,
                      })
                      .children(v.seriesLabel[id]),
                  );
              }),
            ),
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    color: theme.fgMuted,
                  })
                  .children(words.earlier),
                switchControl(h, {
                  key: 'revenue-explorer-earlier',
                  checked: model.earlier,
                  onCheckedChange: (on) =>
                    BlockRevenueExplorerState.BlockRevenueExplorerMessage.ToggledEarlier({ on }),
                  attrs: { 'aria-label': words.earlier },
                }),
              ),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 14,
                color: theme.fgMuted,
              })
              .children(v.trend),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
              h.view.style({ justifyContent: 'space-between', height: PLOT_H }).children(
                ticks.toReversed().map((t) =>
                  h.text
                    .key(`yl-${t}`)
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 11,
                      color: theme.fgMuted,
                    })
                    .children(tickLabel(t)),
                ),
              ),
              BlockRevenueExplorerParts.nativeExplorerPlot(h, {
                width: PLOT_W,
                height: PLOT_H,
                ticks,
                geom,
                showNew: shown('new'),
                showUpgrades: shown('upgrades'),
                showLost: shown('lost'),
                earlier: model.earlier,
              }),
            ),
            h.view.style({ flexDirection: 'row', justifyContent: 'space-between' }).children(
              [rows[0], rows[midIdx], rows[lastIdx]].map((row, idx) =>
                row === undefined
                  ? null
                  : h.text
                      .key(`xl-${idx}`)
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: theme.fgMuted,
                      })
                      .children(v.monthOfDate(row.date)),
              ),
            ),
            Pan(h, {
              onMove: (g) => {
                const step = Math.round(g.dx / 12);
                return step === 0
                  ? undefined
                  : BlockRevenueExplorerState.BlockRevenueExplorerMessage.Nudged({
                      part: 'body',
                      delta: step,
                    });
              },
            })
              .key('strip-pan')
              .style({ position: 'relative', width: STRIP_W, height: STRIP_H, alignSelf: 'center' })
              .children(
                ChartSvg.chartSurface
                  .style({ width: STRIP_W, height: STRIP_H })
                  .prop('vbWidth', 100)
                  .prop('vbHeight', 100)
                  .prop('bbWidth', STRIP_W)
                  .prop('bbHeight', STRIP_H)
                  .children(
                    ChartSvg.chartPath
                      .key('s-fill')
                      .prop('d', stripFill)
                      .prop('fill', blue)
                      .prop('fillOpacity', 0.14),
                    ChartSvg.chartPath
                      .key('s-line')
                      .prop('d', stripLine)
                      .prop('fill', 'none')
                      .prop('stroke', blue)
                      .prop('strokeWidth', 1.25),
                  ),
                h.view.style({
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: (start / Math.max(1, count - 1)) * STRIP_W,
                  width: Math.max(12, ((end - start) / Math.max(1, count - 1)) * STRIP_W),
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: theme.fgMuted,
                  backgroundColor: theme.press,
                  opacity: 0.45,
                }),
              ),
            h.view.style({ flexDirection: 'row', justifyContent: 'space-between' }).children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 12,
                  color: theme.fgMuted,
                })
                .children(v.monthLabel(0)),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 12,
                  color: theme.fgMuted,
                })
                .children(v.monthLabel(count - 1)),
            ),
          ),
      );
  },
});

/**
 * Recurring revenue month by month as new, upgrade and lost flows, with
 * figures for the months picked and a strip to drag through the history.
 */
export function blockRevenueExplorer<M>(h: ThemedH<M>, options: BlockRevenueExplorerOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockRevenueExplorerState.blockRevenueExplorerProps(options),
    onEmit: BlockRevenueExplorerState.blockRevenueExplorerEmit(options),
  });
}
