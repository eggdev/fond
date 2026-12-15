import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { Status } from '@repo/design-system/ui/block-colors';
import * as BlockUptimeStatusFormat from '@repo/design-system/ui/block-uptime-status-format';
import type { BlockUptimeStatusOptions } from '@repo/design-system/ui/block-uptime-status-options';
import * as BlockUptimeStatusState from '@repo/design-system/ui/block-uptime-status-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as BlockUptimeStatusParts from '@repo/design-system/ui/native/internal/block-uptime-status-parts';
import * as BlockUptimeStatusSvg from '@repo/design-system/ui/native/internal/block-uptime-status-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({
  ...BlockUptimeStatusState.blockUptimeStatusSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockUptimeStatusState.blockUptimeStatusState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const v = BlockUptimeStatusState.blockUptimeStatusView(p, model);
    const { d } = v;
    const { labels } = d;
    const ok = p.status === 'ready' && p.services.length > 0;
    const ink = { good: theme.successFg, watch: theme.warningFg, risk: theme.errorFg };
    const {
      selected,
      service,
      series,
      domainLow,
      domainHigh,
      ticks,
      avgMs,
      barService,
      barDay,
      chartAt,
      chartValue,
      listed,
      opened,
      uptimeOf,
      statusOf,
    } = v;

    const bodyText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallMuted = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const dayAtX = (x: number) =>
      BlockUptimeStatusFormat.clamp(
        Math.floor((x / Math.max(1, model.stripWidth)) * d.days),
        0,
        d.days - 1,
      );
    const chartIndexAtX = (x: number) =>
      BlockUptimeStatusFormat.clamp(
        Math.round((x / Math.max(1, model.chartWidth)) * (d.points - 1)),
        0,
        d.points - 1,
      );

    const serviceRow = (i: number) => {
      const s = d.serviceByIndex(i);
      const checked = selected === i;
      const status = statusOf(i);
      const activeDay = barService === i ? barDay : -1;
      const found = activeDay >= 0 ? d.incidentOn(i, activeDay) : undefined;
      return h.view
        .key(`row-${i}`)
        .style({
          paddingHorizontal: 20,
          paddingVertical: 12,
          gap: 8,
          backgroundColor: checked ? theme.panelTint : 'transparent',
        })
        .children(
          Pressable(h, {
            onPress: BlockUptimeStatusState.BlockUptimeStatusMessage.Selected({ index: i }),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'radio')
            .prop(
              'accessibilityLabel',
              `${s.name}, ${d.statusLabel[status]}, ${d.uptimeText(uptimeOf(i))} ${BlockAnalytics.fill(labels.uptimeOver, { days: d.count(d.days) })}`,
            )
            .prop('accessibilityState', { checked })
            .style({ flexDirection: 'row', alignItems: 'center', gap: 10 })
            .children(
              h.view
                .style({
                  width: 16,
                  height: 16,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: checked ? theme.accent : theme.fgMuted,
                  alignItems: 'center',
                  justifyContent: 'center',
                })
                .children(
                  checked &&
                    h.view.style({
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: theme.accent,
                    }),
                ),
              h.text
                .prop('numberOfLines', 1)
                .style({ ...bodyText, fontWeight: '500', flex: 1 })
                .children(s.name),
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                .children(
                  BlockUptimeStatusParts.nativeStatusMark(h, status, 14),
                  h.text.style(bodyText).children(d.statusLabel[status]),
                ),
              h.text
                .style({ ...bodyText, fontVariant: ['tabular-nums'] })
                .children(
                  rollingNumber(h, { key: `uptime-${i}`, text: d.uptimeText(uptimeOf(i)) }),
                ),
            ),
          h.view
            .on('layout', ({ layout }) =>
              BlockUptimeStatusState.BlockUptimeStatusMessage.MeasuredStrip({
                width: layout.width,
              }),
            )
            .on('pointerDown', ({ offsetX }) =>
              BlockUptimeStatusState.BlockUptimeStatusMessage.BarClicked({
                service: i,
                day: dayAtX(offsetX),
              }),
            )
            .children(
              BlockUptimeStatusSvg.uptimeStripSvg(
                (day) => d.statusOn(i, day),
                d.days,
                activeDay,
                model.stripWidth,
                ink,
              ),
            ),
          activeDay >= 0 &&
            h.text
              .style(smallMuted)
              .children(
                `${d.longDay(d.dayDate(activeDay))}: ${d.statusLabel[d.statusOn(i, activeDay)]}${found ? ` — ${found.title} (${d.minutes(found.minutes)})` : ''}`,
              ),
        );
    };

    const swatch = (status: Status, label: string, height: number) =>
      h.view
        .key(`legend-${status}`)
        .style({ flexDirection: 'row', alignItems: 'flex-end', gap: 6 })
        .children(
          h.view.style({
            width: 4,
            height,
            borderRadius: 2,
            backgroundColor: ink[status],
          }),
          h.text.style(smallMuted).children(label),
        );

    const header = h.view
      .style({
        paddingHorizontal: 20,
        paddingVertical: 16,
        gap: 12,
        borderBottomWidth: 1,
        borderColor: theme.line,
      })
      .children(
        h.view.style({ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }).children(
          ok && BlockUptimeStatusParts.nativeStatusMark(h, v.headStatus, 20),
          h.view.style({ flex: 1, minWidth: 0 }).children(
            h.text
              .prop('accessibilityRole', 'header')
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 18,
                lineHeight: 26,
                fontWeight: '600',
                color: theme.fg,
              })
              .children(ok ? v.headline : labels.title),
            p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
          ),
        ),
      );
    if (!ok) {
      return h.view
        .key('uptime-status')
        .prop('accessibilityState', { busy: p.status === 'loading' })
        .style(chrome.card.view)
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockUptimeStatusState.BlockUptimeStatusMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty: p.services.length === 0,
            labels,
            rows: 5,
            ready: () => null,
          }),
        );
    }

    return h.view
      .key('uptime-status')
      .style(chrome.card.view)
      .children(
        header,
        h.view
          .prop('accessibilityRole', 'radiogroup')
          .prop('accessibilityLabel', labels.serviceChart)
          .style({ paddingTop: 8 })
          .children(p.services.map((_, i) => serviceRow(i))),
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingHorizontal: 20,
            paddingBottom: 14,
            paddingTop: 6,
          })
          .children(
            h.view
              .style({ flexDirection: 'row', gap: 14, alignItems: 'flex-end' })
              .children(
                swatch('good', labels.good, 14),
                swatch('watch', labels.watch, 9),
                swatch('risk', labels.risk, 4),
              ),
            h.text.style(smallMuted).children(`${d.monthDay(d.dayDate(0))} – ${labels.today}`),
          ),
        h.view.style({ padding: 20, gap: 10, borderTopWidth: 1, borderColor: theme.line }).children(
          h.text.style({ ...bodyText, fontWeight: '500' }).children(labels.responseTime),
          h.text
            .style(mutedText)
            .children(
              ...BlockUptimeStatusFormat.averagedParts(labels.averaged, service.name).map((part) =>
                part === '{ms}' ? rollingNumber(h, { key: 'avg', text: d.count(avgMs) }) : part,
              ),
            ),
          h.view.style({ flexDirection: 'row', gap: 8 }).children(
            h.view
              .prop('accessible', false)
              .style({
                width: 38,
                height: 180,
                justifyContent: 'space-between',
                alignItems: 'flex-end',
              })
              .children(
                ticks.map((t, k) => h.text.key(`tick-${k}`).style(smallMuted).children(d.count(t))),
              ),
            h.view.style({ flex: 1, gap: 6 }).children(
              Pan(h, {
                element: h.view
                  .style({ height: 180, width: '100%' })
                  .on('layout', ({ layout }) =>
                    BlockUptimeStatusState.BlockUptimeStatusMessage.MeasuredChart({
                      width: layout.width,
                      height: layout.height,
                    }),
                  )
                  .on('pointerDown', ({ offsetX }) =>
                    BlockUptimeStatusState.BlockUptimeStatusMessage.ChartHovered({
                      index: chartIndexAtX(offsetX),
                    }),
                  )
                  .on('pointerMove', ({ offsetX }) =>
                    BlockUptimeStatusState.BlockUptimeStatusMessage.ChartHovered({
                      index: chartIndexAtX(offsetX),
                    }),
                  ),
                props: { threshold: 2, axis: 'x' },
                onMove: (g) =>
                  BlockUptimeStatusState.BlockUptimeStatusMessage.ChartHovered({
                    index: chartIndexAtX(g.moveX),
                  }),
              }).children(
                BlockUptimeStatusSvg.uptimeResponseSvg({
                  series,
                  domainLow,
                  domainHigh,
                  width: model.chartWidth,
                  height: model.chartHeight,
                  chartAt,
                  lineColor: theme.line,
                  fgColor: theme.fg,
                  surfaceColor: theme.surface,
                  fill: theme.data1Fill,
                  ink: theme.data1Ink,
                }),
              ),
              h.view
                .prop('accessible', false)
                .style({ flexDirection: 'row', justifyContent: 'space-between' })
                .children(
                  h.text.style(smallMuted).children(d.pointTime(0).long),
                  h.text
                    .style(smallMuted)
                    .children(d.pointTime(BlockUptimeStatusFormat.midPoint(series.length)).clock),
                  h.text.style(smallMuted).children(d.pointTime(series.length - 1).clock),
                ),
            ),
          ),
          chartAt >= 0 &&
            chartValue !== undefined &&
            h.text
              .style(smallMuted)
              .children(`${d.pointTime(chartAt).long}: ${d.count(chartValue)} ms`),
        ),
        ok && BlockUptimeStatusParts.renderNativeIncidentsPane(h, d, { listed, opened, selected }),
      );
  },
});

/**
 * Service status page: each service's days as a status strip, the picked
 * service's response times, and incidents with a detail view. The caller
 * owns the services and incidents; a live outage is a change to them.
 */
export function blockUptimeStatus<M>(h: ThemedH<M>, options: BlockUptimeStatusOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockUptimeStatusState.blockUptimeStatusProps(options),
    onEmit: BlockUptimeStatusState.blockUptimeStatusEmit(options),
  });
}
