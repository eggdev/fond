import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockSmallMultiplesData from '@repo/design-system/ui/block-small-multiples-data';
import type { Clinic } from '@repo/design-system/ui/block-small-multiples-data';
import type { BlockSmallMultiplesOptions } from '@repo/design-system/ui/block-small-multiples-options';
import * as BlockSmallMultiplesState from '@repo/design-system/ui/block-small-multiples-state';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;
const PLOT_W = 140;
const PLOT_H = 68;

const Control = Native.component({
  ...BlockSmallMultiplesState.blockSmallMultiplesSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockSmallMultiplesState.blockSmallMultiplesState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const v = BlockSmallMultiplesState.blockSmallMultiplesView(p, model);
    const { labels, order, at, total, shared } = v;
    const goodColor = theme.successFg;
    const badColor = theme.errorFg;

    const renderCell = (c: Clinic, index: number) => {
      const geom = BlockSmallMultiplesData.cellGeometry(c, v.all, shared, PLOT_W, PLOT_H);
      const value = c.values[at] ?? 0;
      const flat = Math.abs(c.growth) < p.flatBelow;
      const up = c.growth >= 0;
      const slot = v.slot(c.index);
      const colorHex = theme[`data${slot}Ink`];
      const fillHex = theme[`data${slot}Fill`];
      const cx = geom.x(at);
      const cy = geom.y(value);

      return h.view
        .key(c.id)
        .prop('accessible', true)
        .prop(
          'accessibilityLabel',
          `${c.name}, ${v.int(value)}, ${up ? labels.up : labels.down} ${v.pct(Math.abs(c.growth))} ${labels.overPeriod}`,
        )
        .style({
          width: '50%',
          paddingHorizontal: sp * 3.5,
          paddingVertical: sp * 3.5,
          borderBottomWidth: index < order.length - 2 ? 1 : 0,
          borderRightWidth: index % 2 === 0 ? 1 : 0,
          borderColor: theme.line,
          opacity: model.dim && flat ? 0.45 : 1,
        })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: sp,
            })
            .children(
              h.text
                .prop('numberOfLines', 1)
                .style({
                  flex: 1,
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 13,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children(c.name),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 13,
                  fontWeight: '600',
                  fontVariant: ['tabular-nums'],
                  color: theme.fg,
                })
                .children(rollingNumber(h, { key: `${c.id}-v`, text: v.int(value) })),
            ),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: sp, marginTop: 2 })
            .children(
              icon(h, {
                icon: up ? ArrowUp : ArrowDown,
                size: 12,
                color: up ? goodColor : badColor,
              }),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 12,
                  fontWeight: '500',
                  fontVariant: ['tabular-nums'],
                  color: up ? goodColor : badColor,
                })
                .children(v.pct(Math.abs(c.growth))),
            ),
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'stretch',
              gap: sp * 2,
              marginTop: sp * 2.5,
            })
            .children(
              ChartSvg.chartSurface
                .style({ width: PLOT_W, height: PLOT_H })
                .prop('vbWidth', PLOT_W)
                .prop('vbHeight', PLOT_H)
                .prop('bbWidth', PLOT_W)
                .prop('bbHeight', PLOT_H)
                .children(
                  ChartSvg.chartPath
                    .key('area')
                    .prop('d', geom.areaD)
                    .prop('fill', fillHex)
                    .prop('fillOpacity', 0.14)
                    .prop('stroke', 'none'),
                  ChartSvg.chartPath
                    .key('total')
                    .prop('d', geom.totalD)
                    .prop('fill', 'none')
                    .prop('stroke', theme.fgMuted)
                    .prop('strokeOpacity', 0.55)
                    .prop('strokeWidth', 1)
                    .prop('strokeDasharray', [2, 2]),
                  ChartSvg.chartPath
                    .key('line')
                    .prop('d', geom.lineD)
                    .prop('fill', 'none')
                    .prop('stroke', colorHex)
                    .prop('strokeWidth', 1.75),
                  model.hover >= 0 &&
                    ChartSvg.chartPath
                      .key('cross')
                      .prop('d', `M ${cx} 0 L ${cx} ${PLOT_H}`)
                      .prop('fill', 'none')
                      .prop('stroke', theme.fgMuted)
                      .prop('strokeOpacity', 0.5)
                      .prop('strokeWidth', 1),
                  ChartSvg.chartPath
                    .key('dot')
                    .prop(
                      'd',
                      dotPath({
                        x: cx,
                        y: cy,
                        r: 3.5,
                        fill: colorHex,
                        stroke: theme.surface,
                        kind: 'circle',
                        active: true,
                      }),
                    )
                    .prop('fill', colorHex)
                    .prop('stroke', theme.surface)
                    .prop('strokeWidth', 1.5),
                ),
              h.view.style({ justifyContent: 'space-between', alignItems: 'flex-end' }).children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 11,
                    fontVariant: ['tabular-nums'],
                    color: theme.fgMuted,
                  })
                  .children(v.int(geom.hi)),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 11,
                    fontVariant: ['tabular-nums'],
                    color: theme.fgMuted,
                  })
                  .children(v.int(geom.lo)),
              ),
            ),
        );
    };

    return h.view
      .key('small-multiples')
      .prop('accessibilityLabel', p.title)
      .prop('accessibilityState', { busy: p.status === 'loading' })
      .style(chrome.card.view)
      .children(
        h.view
          .style(chrome.header.view)
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children(p.title),
                p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
              ),
          ),
        h.view
          .style({
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 3,
            gap: sp * 3,
            borderBottomWidth: 1,
            borderColor: theme.line,
          })
          .children(
            blockRangePicker(h, {
              key: 'small-multiples-sort',
              label: labels.sortBy,
              options: v.sorts,
              value: model.sort,
              onChange: (sort) =>
                BlockSmallMultiplesState.BlockSmallMultiplesMessage.PickedSort({ sort }),
            }),
            blockRangePicker(h, {
              key: 'small-multiples-scale',
              label: labels.scale,
              options: v.scales,
              value: model.scale,
              onChange: (scale) =>
                BlockSmallMultiplesState.BlockSmallMultiplesMessage.PickedScale({ scale }),
            }),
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
                  .children(labels.dimFlat),
                switchControl(h, {
                  key: 'small-multiples-dim',
                  label: labels.dimFlat,
                  checked: model.dim,
                  onCheckedChange: (on) =>
                    BlockSmallMultiplesState.BlockSmallMultiplesMessage.DimmedFlat({ on }),
                }),
              ),
          ),
        statusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry
            ? BlockSmallMultiplesState.BlockSmallMultiplesMessage.Retried()
            : undefined,
          empty: p.empty,
          isEmpty: order.length === 0 || p.periods.length === 0,
          labels,
          rows: 4,
          ready: () =>
            h.view.key('ready').children(
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: sp * 5,
                  paddingVertical: sp * 3,
                  borderBottomWidth: 1,
                  borderColor: theme.line,
                })
                .children(
                  h.view
                    .prop('accessibilityLiveRegion', 'polite')
                    .style({ flexDirection: 'row', alignItems: 'baseline', gap: sp * 2 })
                    .children(
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 14,
                          fontWeight: '500',
                          color: theme.fg,
                        })
                        .children(v.summary),
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 14,
                          color: theme.fgMuted,
                        })
                        .children(labels.total),
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 14,
                          fontWeight: '500',
                          color: theme.fg,
                        })
                        .children(
                          rollingNumber(h, { key: 'small-multiples-total', text: v.int(total) }),
                        ),
                    ),
                  h.view.style({ flexDirection: 'row', gap: sp * 1.5 }).children(
                    Pressable(h, {
                      onPress: BlockSmallMultiplesState.BlockSmallMultiplesMessage.Nudged({
                        delta: -1,
                      }),
                    })
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', labels.previous)
                      .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
                      .children(icon(h, { icon: ChevronLeft, size: 14, color: theme.fg })),
                    Pressable(h, {
                      onPress: BlockSmallMultiplesState.BlockSmallMultiplesMessage.Nudged({
                        delta: 1,
                      }),
                    })
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', labels.next)
                      .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
                      .children(icon(h, { icon: ChevronRight, size: 14, color: theme.fg })),
                  ),
                ),
              h.view
                .style({ flexDirection: 'row', flexWrap: 'wrap' })
                .children(...order.map((c, i) => renderCell(c, i))),
              h.view
                .style({
                  paddingHorizontal: sp * 5,
                  paddingVertical: sp * 3.5,
                  borderTopWidth: 1,
                  borderColor: theme.line,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 12,
                      color: theme.fgMuted,
                    })
                    .children(v.flatNote),
                ),
            ),
        }),
      );
  },
});

/**
 * Small multiples: one small chart per series that share one crosshair, a
 * sort, an own or shared scale, and flat-trend dimming.
 */
export function blockSmallMultiples<M>(h: ThemedH<M>, options: BlockSmallMultiplesOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockSmallMultiplesState.blockSmallMultiplesProps(options),
    onEmit: BlockSmallMultiplesState.blockSmallMultiplesEmit(options),
  });
}
