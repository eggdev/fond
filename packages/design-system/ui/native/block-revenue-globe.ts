import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockRevenueGlobeGeo from '@repo/design-system/ui/block-revenue-globe-geo';
import type { BlockRevenueGlobeOptions } from '@repo/design-system/ui/block-revenue-globe-options';
import * as BlockRevenueGlobeState from '@repo/design-system/ui/block-revenue-globe-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { slider } from '@repo/design-system/ui/native/slider';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Maximize, Minus, Pause, Play, Plus, RotateCw } from 'lucide';

const STAGE_W = 300;
const STAGE_H = 260;

const Control = Native.component({
  ...BlockRevenueGlobeState.blockRevenueGlobeSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockRevenueGlobeState.blockRevenueGlobeState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const v = BlockRevenueGlobeState.blockRevenueGlobeView(p, model);
    const { labels: words, t, totals, top, topMax, hours, hourMax, inReplay, status } = v;
    const { clock, fmtMoney, fmtCount } = v;
    const scene = BlockRevenueGlobeState.buildGlobeScene(p, model, STAGE_W, STAGE_H);
    const badgeColor = inReplay ? theme.warningFg : theme.successFg;
    const slots = [
      theme.data1Fill,
      theme.data2Fill,
      theme.data3Fill,
      theme.data4Fill,
      theme.data5Fill,
      theme.data6Fill,
      theme.data7Fill,
      theme.data8Fill,
      theme.data9Fill,
    ];
    const slotFill = (slot: number) => slots[slot - 1] ?? theme.data1Fill;

    const header = h.view
      .style(chrome.header.view)
      .children(
        h.view
          .style(chrome.headerLead.view)
          .children(
            h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
            p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
          ),
      );
    if (p.status !== 'ready' || v.isEmpty) {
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
              ? BlockRevenueGlobeState.BlockRevenueGlobeMessage.Retried()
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
      .prop('accessible', false)
      .prop('accessibilityLabel', p.title)
      .style(chrome.card.view)
      .children(
        header,
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            paddingHorizontal: NativeTokens.nativeMetrics.spacing * 5,
            paddingTop: NativeTokens.nativeMetrics.spacing * 3,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                borderRadius: 9999,
                backgroundColor: theme.press,
                paddingHorizontal: 10,
                paddingVertical: 4,
              })
              .children(
                h.view.style({
                  width: 6,
                  height: 6,
                  borderRadius: 9999,
                  backgroundColor: badgeColor,
                }),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 12,
                    fontWeight: '500',
                    color: badgeColor,
                  })
                  .children(inReplay ? words.replay : words.live),
              ),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 14,
                color: theme.fg,
              })
              .children(rollingNumber(h, { key: 'rg-clock', text: clock(t) })),
            button(h, {
              variant: 'outline',
              size: 'sm',
              label: words.replayToday,
              onPress: BlockRevenueGlobeState.BlockRevenueGlobeMessage.Replay(),
            }).children(icon(h, { icon: RotateCw, size: 14, color: theme.fg })),
            button(h, {
              variant: 'outline',
              size: 'icon-sm',
              label: model.spin ? words.pause : words.resume,
              onPress: BlockRevenueGlobeState.BlockRevenueGlobeMessage.ToggleSpin(),
            }).children(icon(h, { icon: model.spin ? Pause : Play, size: 14, color: theme.fg })),
          ),
        Pan(h, {
          onMove: (g) =>
            BlockRevenueGlobeState.BlockRevenueGlobeMessage.Turned({
              dyaw: g.dx * 0.01,
              dpitch: -g.dy * 0.01,
            }),
        })
          .key('globe-pan')
          .style({ alignItems: 'center', paddingTop: 12 })
          .children(
            ChartSvg.chartSurface
              .style({ width: STAGE_W, height: STAGE_H })
              .prop('vbWidth', STAGE_W)
              .prop('vbHeight', STAGE_H)
              .prop('bbWidth', STAGE_W)
              .prop('bbHeight', STAGE_H)
              .children(
                ChartSvg.chartPath
                  .key('ocean')
                  .prop('d', BlockRevenueGlobeGeo.circlePath(scene.cx, scene.cy, scene.radius))
                  .prop('fill', theme.surfaceRaised)
                  .prop('stroke', theme.line)
                  .prop('strokeWidth', 1),
                scene.dots.map((d, i) =>
                  ChartSvg.chartPath
                    .key(`d-${i}`)
                    .prop('d', BlockRevenueGlobeGeo.circlePath(d.x, d.y, 1.1))
                    .prop('fill', theme.fgMuted)
                    .prop('fillOpacity', d.alpha),
                ),
                scene.arcs.map((a, i) =>
                  ChartSvg.chartPath
                    .key(`a-${i}`)
                    .prop('d', a.d)
                    .prop('fill', 'none')
                    .prop('stroke', slotFill(a.slot))
                    .prop('strokeWidth', 1.4),
                ),
                scene.cities.map((c) =>
                  ChartSvg.chartPath
                    .key(`c-${c.id}`)
                    .prop('d', BlockRevenueGlobeGeo.circlePath(c.x, c.y, c.r))
                    .prop('fill', slotFill(c.slot))
                    .prop('fillOpacity', c.dim ? 0.35 : 1),
                ),
                scene.hq !== null &&
                  ChartSvg.chartPath
                    .key('hq')
                    .prop('d', BlockRevenueGlobeGeo.circlePath(scene.hq.x, scene.hq.y, 3.5))
                    .prop('fill', theme.fg),
              ),
          ),
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'flex-end',
            gap: 6,
            paddingHorizontal: NativeTokens.nativeMetrics.spacing * 5,
          })
          .children(
            button(h, {
              variant: 'outline',
              size: 'icon-sm',
              label: words.zoomOut,
              onPress: BlockRevenueGlobeState.BlockRevenueGlobeMessage.Zoom({ dir: 'out' }),
            }).children(icon(h, { icon: Minus, size: 14, color: theme.fg })),
            button(h, {
              variant: 'outline',
              size: 'icon-sm',
              label: words.zoomIn,
              onPress: BlockRevenueGlobeState.BlockRevenueGlobeMessage.Zoom({ dir: 'in' }),
            }).children(icon(h, { icon: Plus, size: 14, color: theme.fg })),
            button(h, {
              variant: 'outline',
              size: 'icon-sm',
              label: words.fit,
              onPress: BlockRevenueGlobeState.BlockRevenueGlobeMessage.Reset(),
            }).children(icon(h, { icon: Maximize, size: 14, color: theme.fg })),
          ),
        h.view
          .style({
            paddingHorizontal: NativeTokens.nativeMetrics.spacing * 5,
            paddingVertical: NativeTokens.nativeMetrics.spacing * 4,
            gap: 12,
          })
          .children(
            h.view.style({ flexDirection: 'row', gap: 24 }).children(
              h.view.children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 13,
                    color: theme.fgMuted,
                  })
                  .children(words.revenue),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 22,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(
                    rollingNumber(h, { key: 'rg-revenue', text: fmtMoney(totals.revenue) }),
                  ),
              ),
              h.view.children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 13,
                    color: theme.fgMuted,
                  })
                  .children(words.payments),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 22,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(rollingNumber(h, { key: 'rg-count', text: fmtCount(totals.count) })),
              ),
            ),
            top.map((r) =>
              Pressable(h, {
                onPress: BlockRevenueGlobeState.BlockRevenueGlobeMessage.Select({
                  city: model.city === r.c.id ? '' : r.c.id,
                }),
              })
                .key(r.c.name)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', r.c.name)
                .style({ paddingVertical: 6, gap: 4 })
                .children(
                  h.view
                    .style({ flexDirection: 'row', justifyContent: 'space-between', gap: 12 })
                    .children(
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 14,
                          fontWeight: model.city === r.c.id ? '600' : '400',
                          color: theme.fg,
                        })
                        .children(r.c.name),
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 14,
                          color: theme.fg,
                        })
                        .children(
                          rollingNumber(h, { key: `rg-top-${r.c.id}`, text: fmtMoney(r.revenue) }),
                        ),
                    ),
                  h.view.style({
                    height: 3,
                    width: `${(r.revenue / topMax) * 100}%`,
                    borderRadius: 9999,
                    backgroundColor: slotFill(v.slotOf(r.c.region)),
                  }),
                ),
            ),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 13,
                color: theme.fgMuted,
              })
              .children(status),
            h.view
              .style({ height: 56, flexDirection: 'row', alignItems: 'flex-end', gap: 2 })
              .children(
                hours.sums.map((sum, hr) =>
                  h.view.key(`bar-${hr}`).style({
                    flex: 1,
                    height: `${(sum / hourMax) * 100}%`,
                    borderTopLeftRadius: 3,
                    borderTopRightRadius: 3,
                    backgroundColor: slotFill(v.slotOf(hours.lead[hr] ?? '')),
                    opacity: sum === 0 ? 0 : 0.92,
                  }),
                ),
              ),
            slider(h, {
              key: 'revenue-globe-time',
              value: [Math.min(t, 1440)],
              min: 0,
              max: 1440,
              step: 10,
              onValueChange: (to) =>
                BlockRevenueGlobeState.BlockRevenueGlobeMessage.Seek({ to: to[0] ?? 0 }),
            }),
          ),
      );
  },
});

/**
 * A day of payments arriving at a head office on a turning globe, with the
 * running total, the top cities and revenue by hour. Replay walks the day.
 */
export function blockRevenueGlobe<M>(h: ThemedH<M>, options: BlockRevenueGlobeOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockRevenueGlobeState.blockRevenueGlobeProps(options),
    onEmit: BlockRevenueGlobeState.blockRevenueGlobeEmit(options),
  });
}
