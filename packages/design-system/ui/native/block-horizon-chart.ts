import { Pan } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockHorizonChartData from '@repo/design-system/ui/block-horizon-chart-data';
import type { HorizonSeries } from '@repo/design-system/ui/block-horizon-chart-data';
import type { BlockHorizonChartOptions } from '@repo/design-system/ui/block-horizon-chart-options';
import * as BlockHorizonChartState from '@repo/design-system/ui/block-horizon-chart-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp } from 'lucide';

const DEFAULT_PLOT_W = 220;

const Control = Native.component({
  ...BlockHorizonChartState.blockHorizonChartSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockHorizonChartState.blockHorizonChartState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { props } = h;
    const v = BlockHorizonChartState.blockHorizonChartView(props, model);
    const { labels, rows, count, cursor, day, date, cursorSeries, crosshairX } = v;
    const sideColor = { above: theme.data1Fill, below: theme.data6Fill };
    const plotW = model.plotWidth > 0 ? model.plotWidth : DEFAULT_PLOT_W;

    const smallMuted = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };
    const rowText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: '500' as const,
      color: theme.fg,
    };

    const legendSide = (label: string, up: boolean, side: 'above' | 'below') =>
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
          .children(
            icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12, color: theme.fgMuted }),
            h.text.style(smallMuted).children(label),
          ),
        ...globalThis.Array.from({ length: count }, (_, i) =>
          h.view
            .key(`swatch-${label}-${i}`)
            .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
            .children(
              h.view.style({
                width: 14,
                height: 10,
                borderRadius: 4,
                backgroundColor: sideColor[side],
                opacity: BlockHorizonChartData.bandOpacity(i, count),
              }),
              h.text.style(smallMuted).children(BlockHorizonChartData.bandLabel(i, count, v.pct)),
            ),
        ),
      );

    const strip = (s: HorizonSeries) => {
      const paths = [
        ...globalThis.Array.from({ length: count }, (_, i) =>
          ChartSvg.chartPath
            .key(`up-${i}`)
            .prop('d', BlockHorizonChartData.bandPath(s.gap, 1, i, count))
            .prop('fill', sideColor.above)
            .prop('fillOpacity', BlockHorizonChartData.bandOpacity(i, count)),
        ),
        ...globalThis.Array.from({ length: count }, (_, i) =>
          ChartSvg.chartPath
            .key(`down-${i}`)
            .prop('d', BlockHorizonChartData.bandPath(s.gap, -1, i, count))
            .prop('fill', sideColor.below)
            .prop('fillOpacity', BlockHorizonChartData.bandOpacity(i, count)),
        ),
      ];
      return h.view
        .key(`strip-${s.id}`)
        .style({
          height: BlockHorizonChartData.ROW_H,
          width: '100%',
          overflow: 'hidden',
          borderRadius: 6,
          backgroundColor: theme.bg,
        })
        .children(
          ChartSvg.chartSurface
            .key(`svg-${s.id}`)
            .style({ width: plotW, height: BlockHorizonChartData.ROW_H })
            .prop('vbWidth', v.days - 1)
            .prop('vbHeight', BlockHorizonChartData.ROW_H)
            .prop('bbWidth', plotW)
            .prop('bbHeight', BlockHorizonChartData.ROW_H)
            .prop('align', 'none')
            .children(paths),
        );
    };

    const scrubAt = (x: number, y: number) =>
      BlockHorizonChartState.BlockHorizonChartMessage.Hovered({
        day: BlockHorizonChartData.clamp(
          Math.round((BlockHorizonChartData.clamp(x, 0, plotW) / plotW) * (v.days - 1)),
          0,
          v.days - 1,
        ),
        row: BlockHorizonChartData.clamp(
          Math.floor(
            BlockHorizonChartData.clamp(y, 0, rows.length * BlockHorizonChartData.ROW_PITCH) /
              BlockHorizonChartData.ROW_PITCH,
          ),
          0,
          rows.length - 1,
        ),
      });

    const header = h.view.style({ ...chrome.header.view, flexWrap: 'wrap', gap: 12 }).children(
      h.view
        .style(chrome.headerLead.view)
        .children(
          h.text.style(chrome.title.text).children(props.title),
          props.subtitle !== '' && h.text.style(chrome.subtitle.text).children(props.subtitle),
        ),
      props.status === 'ready' &&
        rows.length > 0 &&
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }).children(
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
            h.text.style(smallMuted).children(labels.sort),
            blockRangePicker(h, {
              key: 'horizon-sort',
              label: labels.sortBy,
              options: v.sorts,
              value: model.sort,
              onChange: (value) =>
                BlockHorizonChartState.BlockHorizonChartMessage.PickedSort({ value }),
            }),
          ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
            h.text.style(smallMuted).children(labels.bands),
            blockRangePicker(h, {
              key: 'horizon-bands',
              label: labels.bandsLabel,
              options: v.bandOptions,
              value: String(count),
              onChange: (value) =>
                BlockHorizonChartState.BlockHorizonChartMessage.PickedBands({ value }),
            }),
          ),
        ),
    );
    if (props.status !== 'ready' || rows.length === 0) {
      return h.view
        .prop('accessibilityLabel', props.title)
        .prop('accessibilityState', { busy: props.status === 'loading' })
        .style(chrome.card.view)
        .children(
          header,
          statusBody(h, {
            status: props.status,
            errorMessage: props.errorMessage,
            retry: props.canRetry
              ? BlockHorizonChartState.BlockHorizonChartMessage.Retried()
              : undefined,
            empty: props.empty,
            isEmpty: rows.length === 0,
            labels,
            rows: 6,
            ready: () => null,
          }),
        );
    }

    return h.view.style(chrome.card.view).children(
      header,
      h.view.style({ padding: 20, gap: 12 }).children(
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 16 })
          .children(
            legendSide(labels.above, true, 'above'),
            legendSide(labels.below, false, 'below'),
          ),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
          .children(
            h.text.style({ ...smallMuted, width: 108 }).children(props.seriesLabel),
            h.view
              .style({ flex: 1, flexDirection: 'row', justifyContent: 'space-between' })
              .children(
                h.text.style(smallMuted).children(v.monthDay(v.dateAt(0))),
                h.text.style(smallMuted).children(v.monthDay(v.dateAt(Math.floor(v.days / 2)))),
                h.text.style(smallMuted).children(v.monthDay(v.dateAt(v.days - 1))),
              ),
            h.text
              .style({ ...smallMuted, width: 58, textAlign: 'right' })
              .children(cursor === null ? labels.latest : v.monthDay(date)),
          ),
        h.view.style({ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }).children(
          h.view
            .style({ width: 108, gap: 4 })
            .children(
              ...rows.map((s) =>
                h.view
                  .key(`name-${s.id}`)
                  .style({ height: BlockHorizonChartData.ROW_H, justifyContent: 'center' })
                  .children(h.text.prop('numberOfLines', 1).style(rowText).children(s.name)),
              ),
            ),
          Pan(h, {
            onStart: (g) => scrubAt(g.moveX, g.moveY),
            onMove: (g) => scrubAt(g.moveX, g.moveY),
            onEnd: () => BlockHorizonChartState.BlockHorizonChartMessage.Left(),
          })
            .style({ flex: 1, position: 'relative' })
            .on('layout', ({ layout }) =>
              BlockHorizonChartState.BlockHorizonChartMessage.MeasuredPlot({
                width: layout.width,
                height: layout.height,
              }),
            )
            .children(
              h.view.style({ gap: 4 }).children(...rows.map(strip)),
              cursor !== null &&
                h.view
                  .style({
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `${crosshairX}%`,
                    width: 2,
                    backgroundColor: theme.fg,
                  })
                  .children(
                    h.view.style({
                      position: 'absolute',
                      top:
                        cursor.row * BlockHorizonChartData.ROW_PITCH +
                        BlockHorizonChartData.ROW_H / 2 -
                        5,
                      left: -4,
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      borderWidth: 2,
                      borderColor: '#60a5fa',
                      backgroundColor: theme.bg,
                    }),
                  ),
            ),
          h.view.style({ width: 58, gap: 4 }).children(
            ...rows.map((s) => {
              const g = s.gap[day] ?? 0;
              return h.view
                .key(`latest-${s.id}`)
                .style({
                  height: BlockHorizonChartData.ROW_H,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 2,
                })
                .children(
                  icon(h, { icon: g >= 0 ? ArrowUp : ArrowDown, size: 12, color: theme.fgMuted }),
                  h.text.style(smallMuted).children(v.signed(g)),
                );
            }),
          ),
        ),
        cursorSeries !== null &&
          h.view
            .style({
              borderRadius: 8,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              backgroundColor: theme.surfaceRaised,
              padding: 10,
              gap: 4,
            })
            .children(
              h.text.style(smallMuted).children(v.longDay(date)),
              h.text
                .style({ ...rowText, fontWeight: '600' })
                .children(
                  `${cursorSeries.name}: ${v.int(cursorSeries.values[day] ?? 0)} ${props.unit} (${v.signed(cursorSeries.gap[day] ?? 0)})`,
                ),
              h.text.style(smallMuted).children(v.aboveText),
            ),
      ),
    );
  },
});

/**
 * Horizon chart: the caller's daily series folded into bands above
 * and below their average, with sorting, band count and touch scrubbing.
 */
export function blockHorizonChart<M>(h: ThemedH<M>, options: BlockHorizonChartOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockHorizonChartState.blockHorizonChartProps(options),
    onEmit: BlockHorizonChartState.blockHorizonChartEmit(options),
  });
}
