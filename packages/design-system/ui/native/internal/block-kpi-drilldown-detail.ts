import { Pressable } from '@effect/ui-native/kit';
import type { BlockKpiDrilldownLabels } from '@repo/design-system/ui/block-kpi-drilldown-options';
import * as BlockKpiDrilldownState from '@repo/design-system/ui/block-kpi-drilldown-state';
import type {
  Delta,
  blockKpiDrilldownView,
} from '@repo/design-system/ui/block-kpi-drilldown-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp, X } from 'lucide';

export function kpiNativeDeltaBadge(
  h: ThemedH<typeof BlockKpiDrilldownState.BlockKpiDrilldownMessage.Type>,
  theme: NativePalette,
  d: Delta,
) {
  const { up, favorable, comparable } = d;
  let fg = theme.fgMuted;
  let bg = theme.surfaceRaised;
  if (comparable) {
    fg = favorable ? theme.successFg : theme.errorFg;
    bg = favorable ? theme.successTint : theme.errorTint;
  }
  return h.view
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 2,
      backgroundColor: bg,
    })
    .children(
      comparable && icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12, color: fg }),
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 12,
          fontWeight: '500',
          color: fg,
        })
        .children(d.text),
    );
}

type Detail = NonNullable<ReturnType<typeof blockKpiDrilldownView>['detail']>;

export function kpiNativeDetailView(
  h: ThemedH<typeof BlockKpiDrilldownState.BlockKpiDrilldownMessage.Type>,
  theme: NativePalette,
  d: Detail,
  labels: BlockKpiDrilldownLabels,
  text: { readonly before: string; readonly breakdownTitle: string },
) {
  const chrome = blockChrome(theme);
  const blue = theme.data1Fill;
  const line = theme.data1Ink;
  const clinicRow = ({ id, name, now, was, delta, share, width, total }: Detail['rows'][number]) =>
    h.view
      .key(id)
      .style({
        paddingVertical: 10,
        borderTopWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
        gap: 6,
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
                fontWeight: total ? '600' : '400',
                color: theme.fg,
              })
              .children(name),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 10 }).children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 14,
                  fontWeight: total ? '600' : '400',
                  color: theme.fg,
                })
                .children(now),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 13,
                  color: theme.fgMuted,
                })
                .children(was),
              kpiNativeDeltaBadge(h, theme, delta),
            ),
          ),
        width !== null &&
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
            h.view
              .style({
                flex: 1,
                height: 6,
                borderRadius: 999,
                backgroundColor: theme.press,
                overflow: 'hidden',
              })
              .children(
                h.view.style({
                  height: 6,
                  width: `${width}%`,
                  borderRadius: 999,
                  backgroundColor: blue,
                }),
              ),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 12,
                color: theme.fgMuted,
                width: 44,
                textAlign: 'right',
              })
              .children(share),
          ),
      );

  return h.view
    .key('detail')
    .style({ padding: 16, gap: 14 })
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
        })
        .children(
          h.view.style({ gap: 4 }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 14,
                color: theme.fgMuted,
              })
              .children(d.metric.label),
            rollingNumber(h, { key: 'kpi-detail-value', text: d.totalText }),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
              kpiNativeDeltaBadge(h, theme, d.delta),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 12,
                  color: theme.fgMuted,
                })
                .children(text.before),
            ),
          ),
          Pressable(h, {
            onPress: BlockKpiDrilldownState.BlockKpiDrilldownMessage.Closed(),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .key('close-detail')
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', labels.close)
            .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
            .children(
              icon(h, { icon: X, size: 14, color: theme.fg }),
              h.text
                .style({ ...chrome.button.text, ...chrome.outline.text })
                .children(labels.close),
            ),
        ),
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 13,
          color: theme.fgMuted,
        })
        .children(d.peakText),
      ChartSvg.chartSurface
        .style({ width: '100%', height: 150 })
        .prop('vbWidth', 100)
        .prop('vbHeight', 100)
        .prop('bbWidth', 320)
        .prop('bbHeight', 150)
        .children(
          d.beforePath !== '' &&
            ChartSvg.chartPath
              .prop('d', d.beforePath)
              .prop('fill', 'none')
              .prop('stroke', theme.fgMuted)
              .prop('strokeWidth', 1.25),
          ChartSvg.chartPath
            .prop('d', d.areaPath)
            .prop('fill', blue)
            .prop('fillOpacity', 0.12)
            .prop('stroke', 'none'),
          ChartSvg.chartPath
            .prop('d', d.currentPath)
            .prop('fill', 'none')
            .prop('stroke', line)
            .prop('strokeWidth', 2),
        ),
      h.view.style({ gap: 4 }).children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 14,
            fontWeight: '500',
            color: theme.fg,
            marginBottom: 4,
          })
          .children(text.breakdownTitle),
        ...d.rows.map(clinicRow),
      ),
    );
}
