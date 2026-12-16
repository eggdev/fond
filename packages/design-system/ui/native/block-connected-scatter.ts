import * as Native from '@effect/ui-native/Native';
import * as BlockConnectedScatterData from '@repo/design-system/ui/block-connected-scatter-data';
import type { BlockConnectedScatterOptions } from '@repo/design-system/ui/block-connected-scatter-options';
import * as BlockConnectedScatterState from '@repo/design-system/ui/block-connected-scatter-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { slider } from '@repo/design-system/ui/native/slider';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Pause, Play } from 'lucide';

const SVG_W = 320;
const SVG_H = 220;
const PAD_L = 32;
const PAD_R = 14;
const PAD_T = 12;
const PAD_B = 26;

const circlePath = (cx: number, cy: number, r: number) =>
  `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`;

const Control = Native.component({
  ...BlockConnectedScatterState.blockConnectedScatterSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockConnectedScatterState.blockConnectedScatterState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const v = BlockConnectedScatterState.blockConnectedScatterView(p, model);
    const { labels: words, id, index, row, ok, points, monthLabel } = v;
    const { px, py, fmtMoney, fmtInt, fmtDec } = v;
    const sky = theme.data1Fill;
    const good = theme.successFg;
    const bad = theme.warningFg;
    const zoneBg = theme.successTint;

    const plotW = SVG_W - PAD_L - PAD_R;
    const plotH = SVG_H - PAD_T - PAD_B;
    const sx = (pctX: number) => PAD_L + (pctX / 100) * plotW;
    const sy = (pctY: number) => PAD_T + (pctY / 100) * plotH;

    const svgPoints = points.map((pt) => ({ x: sx(pt.x), y: sy(pt.y) }));
    const pathFor = (n: number) =>
      svgPoints
        .slice(0, n + 1)
        .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
        .join(' ');

    const zoneX = sx(v.zone.width);
    const zoneY = sy(100 - v.zone.height);
    const zoneW = zoneX - PAD_L;
    const zoneH = PAD_T + plotH - zoneY;

    const muted12 = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const stat = (label: string, value: string, key: string) =>
      h.view
        .key(key)
        .style({ width: '48%', gap: 2 })
        .children(
          h.text.style(muted12).children(label),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 20,
              lineHeight: 26,
              fontWeight: '600',
              color: theme.fg,
            })
            .children(rollingNumber(h, { key: `${key}-value`, text: value })),
        );

    const currentSvg = svgPoints[index] ?? svgPoints[0] ?? { x: PAD_L, y: PAD_T };

    const header = h.view
      .style({
        paddingHorizontal: 20,
        paddingVertical: 16,
        gap: 12,
        borderBottomWidth: 1,
        borderColor: theme.line,
      })
      .children(
        h.view
          .style({ gap: 2 })
          .children(
            h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
            p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
          ),
        p.channels.length > 1 &&
          blockRangePicker(h, {
            key: 'connected-scatter-channel',
            label: words.channel,
            options: v.channelOptions,
            value: id,
            onChange: (value) =>
              BlockConnectedScatterState.BlockConnectedScatterMessage.PickedChannel({ value }),
          }),
      );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.view
        .key('connected-scatter')
        .prop('accessibilityLabel', p.title)
        .prop('accessibilityState', { busy: p.status === 'loading' })
        .style(chrome.card.view)
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockConnectedScatterState.BlockConnectedScatterMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 6,
            ready: () => null,
          }),
        );
    }

    return h.view
      .key('connected-scatter')
      .prop('accessibilityLabel', p.title)
      .style(chrome.card.view)
      .children(
        header,
        h.view.style({ padding: 16, gap: 12 }).children(
          h.view
            .prop('accessible', true)
            .prop('accessibilityRole', 'image')
            .prop('accessibilityLabel', v.chartLabel)
            .style({ alignItems: 'center' })
            .children(
              ChartSvg.chartSurface
                .prop('vbWidth', SVG_W)
                .prop('vbHeight', SVG_H)
                .prop('bbWidth', SVG_W)
                .prop('bbHeight', SVG_H)
                .style({ width: SVG_W, height: SVG_H })
                .children(
                  ...v.yTicks.slice(0, -1).map((t) => {
                    const y = sy(py(t));
                    return ChartSvg.chartPath
                      .key(`grid-${t}`)
                      .prop('d', `M ${PAD_L} ${y} L ${SVG_W - PAD_R} ${y}`)
                      .prop('stroke', theme.line)
                      .prop('strokeWidth', 1)
                      .prop('fill', 'none');
                  }),
                  ChartSvg.chartPath
                    .key('zone')
                    .prop('d', `M ${PAD_L} ${zoneY} h ${zoneW} v ${zoneH} h ${-zoneW} Z`)
                    .prop('fill', zoneBg)
                    .prop('stroke', theme.fgMuted)
                    .prop('strokeWidth', 1)
                    .prop('strokeDasharray', [4, 4]),
                  ChartSvg.chartText(
                    PAD_L + 6,
                    PAD_T + plotH - 8,
                    words.targetZone,
                    good,
                    'start',
                    10,
                  ),
                  ...v.yTicks.map((t) =>
                    ChartSvg.chartText(
                      PAD_L - 6,
                      sy(py(t)) + 3,
                      fmtDec(t),
                      theme.fgMuted,
                      'end',
                      10,
                    ),
                  ),
                  ...v.xAxis.ticks.map((t, i) => {
                    let anchor: 'start' | 'middle' | 'end' = 'middle';
                    if (i === 0) {
                      anchor = 'start';
                    } else if (i === v.xAxis.ticks.length - 1) {
                      anchor = 'end';
                    }
                    return ChartSvg.chartText(
                      sx(px(t)),
                      SVG_H - 6,
                      fmtMoney(t),
                      theme.fgMuted,
                      anchor,
                      9,
                    );
                  }),
                  ChartSvg.chartPath
                    .key('ghost')
                    .prop('d', pathFor(v.last))
                    .prop('fill', 'none')
                    .prop('stroke', theme.fgMuted)
                    .prop('strokeOpacity', 0.45)
                    .prop('strokeWidth', 1)
                    .prop('strokeDasharray', [4, 4]),
                  ChartSvg.chartPath
                    .key('trail')
                    .prop('d', pathFor(index))
                    .prop('fill', 'none')
                    .prop('stroke', sky)
                    .prop('strokeWidth', 1.75),
                  ...svgPoints.map((pt, i) =>
                    i === index
                      ? null
                      : ChartSvg.chartPath
                          .key(`dot-${i}`)
                          .prop('d', circlePath(pt.x, pt.y, i > index ? 2.5 : 3.5))
                          .prop('fill', i > index ? theme.fgMuted : sky)
                          .prop('fillOpacity', i > index ? 0.65 : 1),
                  ),
                  ChartSvg.chartPath
                    .key('current')
                    .prop('d', circlePath(currentSvg.x, currentSvg.y, 6))
                    .prop('fill', sky),
                ),
            ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
            button(h, {
              variant: 'outline',
              size: 'sm',
              onPress: BlockConnectedScatterState.BlockConnectedScatterMessage.TogglePlay(),
            })
              .prop('accessibilityLabel', model.playing ? words.pause : words.play)
              .children(
                icon(h, { icon: model.playing ? Pause : Play, size: 14, color: theme.fg }),
                ` ${model.playing ? words.pause : words.play}`,
              ),
            h.view.style({ flex: 1, gap: 6 }).children(
              h.view.style({ flexDirection: 'row', justifyContent: 'space-between' }).children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 13,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(words.period),
                h.text.style(muted12).children(monthLabel),
              ),
              slider(h, {
                key: 'connected-scatter-month',
                value: [index],
                min: 0,
                max: v.last,
                step: 1,
                onValueChange: ([next]) =>
                  next === undefined
                    ? undefined
                    : BlockConnectedScatterState.BlockConnectedScatterMessage.Scrubbed({
                        index: next,
                      }),
                attrs: { 'aria-label': words.period },
              }),
            ),
          ),
        ),
        h.view
          .style({
            padding: 20,
            gap: 12,
            borderTopWidth: 1,
            borderColor: theme.line,
          })
          .children(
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
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(monthLabel),
                h.text
                  .prop('role', 'status')
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 13,
                    fontWeight: '500',
                    color: ok ? good : bad,
                  })
                  .children(ok ? words.inTarget : words.outOfTarget),
              ),
            h.view
              .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 })
              .children(
                stat(words.spend, fmtMoney(row.spend), 'spend'),
                stat(words.won, fmtInt(row.won), 'won'),
                stat(words.cost, fmtMoney(BlockConnectedScatterData.scatterCost(row)), 'cost'),
                stat(words.months, fmtDec(row.months), 'months'),
              ),
          ),
      );
  },
});

/**
 * Each channel's cost to win a customer against the months to earn it back,
 * period by period, as a connected scatter with a target zone.
 */
export function blockConnectedScatter<M>(h: ThemedH<M>, options: BlockConnectedScatterOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockConnectedScatterState.blockConnectedScatterProps(options),
    onEmit: BlockConnectedScatterState.blockConnectedScatterEmit(options),
  });
}
