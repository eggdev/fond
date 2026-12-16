import type * as Native from '@effect/ui-native/Native';
import type { ExplorerGeometry } from '@repo/design-system/ui/block-revenue-explorer-data';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp } from 'lucide';

/** A change against the period before: its arrow, its share, and a status role for good or bad. */
export function nativeDeltaBadge<M>(h: ThemedH<M>, pct: number, good: 'up' | 'down', text: string) {
  const { theme } = h.reads;
  const up = pct >= 0;
  const favorable = good === 'up' ? up : !up;
  const ink = favorable ? theme.successFg : theme.errorFg;
  return h.view
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      borderRadius: 9999,
      backgroundColor: favorable ? theme.successTint : theme.errorTint,
      paddingHorizontal: 8,
      paddingVertical: 2,
    })
    .children(
      icon(h, { icon: up ? ArrowUp : ArrowDown, size: 11, color: ink }),
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 12,
          fontWeight: '500',
          color: ink,
        })
        .children(text),
    );
}

export function nativeStatCard<M>(
  h: ThemedH<M>,
  id: string,
  label: string,
  value: string,
  badge: Native.NoTextInput<M, never>,
  note: string,
) {
  const { theme } = h.reads;
  return h.view
    .key(id)
    .style({
      paddingHorizontal: NativeTokens.nativeMetrics.spacing * 5,
      paddingVertical: NativeTokens.nativeMetrics.spacing * 3,
      borderBottomWidth: 1,
      borderColor: theme.line,
      gap: 4,
    })
    .children(
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 13,
          color: theme.fgMuted,
        })
        .children(label),
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 24,
          fontWeight: '600',
          color: theme.fg,
        })
        .children(rollingNumber(h, { key: `revenue-${id}`, text: value })),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
        badge,
        note !== '' &&
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 12,
              color: theme.fgMuted,
            })
            .children(note),
      ),
    );
}

export function nativeExplorerPlot<M>(
  h: ThemedH<M>,
  opts: {
    readonly width: number;
    readonly height: number;
    readonly ticks: ReadonlyArray<number>;
    readonly geom: ExplorerGeometry;
    readonly showNew: boolean;
    readonly showUpgrades: boolean;
    readonly showLost: boolean;
    readonly earlier: boolean;
  },
) {
  const { theme } = h.reads;
  const blue = theme.data1Fill;
  const green = theme.data2Fill;
  const coral = theme.data6Fill;
  return ChartSvg.chartSurface
    .style({ width: opts.width, height: opts.height })
    .prop('vbWidth', opts.width)
    .prop('vbHeight', opts.height)
    .prop('bbWidth', opts.width)
    .prop('bbHeight', opts.height)
    .children(
      opts.ticks.map((t) =>
        ChartSvg.chartPath
          .key(`g-${t}`)
          .prop('d', `M 0,${opts.geom.yAt(t)} L ${opts.width},${opts.geom.yAt(t)}`)
          .prop('stroke', theme.line)
          .prop('strokeOpacity', 0.7)
          .prop('strokeWidth', 1),
      ),
      opts.showNew &&
        ChartSvg.chartPath
          .key('new-fill')
          .prop('d', opts.geom.newFill)
          .prop('fill', blue)
          .prop('fillOpacity', 0.58),
      opts.showUpgrades &&
        ChartSvg.chartPath
          .key('up-fill')
          .prop('d', opts.geom.upgradesFill)
          .prop('fill', green)
          .prop('fillOpacity', 0.5),
      opts.showLost &&
        ChartSvg.chartPath
          .key('lost-fill')
          .prop('d', opts.geom.lostFill)
          .prop('fill', coral)
          .prop('fillOpacity', 0.55),
      opts.earlier &&
        opts.geom.prevLine !== null &&
        ChartSvg.chartPath
          .key('prev-net')
          .prop('d', opts.geom.prevLine)
          .prop('fill', 'none')
          .prop('stroke', theme.fgMuted)
          .prop('strokeWidth', 1.25),
      opts.earlier &&
        ChartSvg.chartPath
          .key('now-net')
          .prop('d', opts.geom.netLine)
          .prop('fill', 'none')
          .prop('stroke', theme.fg)
          .prop('strokeWidth', 1.75),
    );
}
