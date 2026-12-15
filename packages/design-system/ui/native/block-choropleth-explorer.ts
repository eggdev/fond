import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockChoroplethExplorerData from '@repo/design-system/ui/block-choropleth-explorer-data';
import type { BlockChoroplethExplorerOptions } from '@repo/design-system/ui/block-choropleth-explorer-options';
import * as BlockChoroplethExplorerState from '@repo/design-system/ui/block-choropleth-explorer-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowLeft } from 'lucide';

const Control = Native.component({
  ...BlockChoroplethExplorerState.blockChoroplethExplorerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockChoroplethExplorerState.blockChoroplethExplorerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const v = BlockChoroplethExplorerState.blockChoroplethExplorerView(p, model);
    const { labels: words, metric, format, pick, values, lo, hi, stepOf, order } = v;
    const { selected, focus, dimmed, shapes } = v;
    const { regions } = p;
    type Region = (typeof regions)[number];
    const scale = [
      theme.dataScale1,
      theme.dataScale2,
      theme.dataScale3,
      theme.dataScale4,
      theme.dataScale5,
    ];
    const stepColor = (step: number) => scale[step] ?? theme.dataScale5;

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

    const zoomShape = selected === null ? null : (shapes[model.selected] ?? null);
    const vbWidth =
      zoomShape === null
        ? BlockChoroplethExplorerData.VIEW.width
        : BlockChoroplethExplorerData.VIEW.width / BlockChoroplethExplorerData.ZOOM;
    const vbHeight =
      zoomShape === null
        ? BlockChoroplethExplorerData.VIEW.height
        : BlockChoroplethExplorerData.VIEW.height / BlockChoroplethExplorerData.ZOOM;
    const minX = zoomShape === null ? 0 : zoomShape.cx - vbWidth / 2;
    const minY = zoomShape === null ? 0 : zoomShape.cy - vbHeight / 2;

    const mapShapes = regions.flatMap((r, i) => {
      const shape = shapes[i];
      if (shape === undefined) {
        return [];
      }
      const isSelected = model.selected === i;
      const shade = stepColor(stepOf(pick(r)));
      const stroke = isSelected ? theme.fg : theme.bg;
      const hex = ChartSvg.chartPath
        .key(`hex-${i}`)
        .prop('d', shape.d)
        .prop('fill', shade)
        .prop('stroke', stroke)
        .prop('strokeWidth', isSelected ? 0.5 : 0.35)
        .prop('opacity', dimmed(i) && !isSelected ? 0.28 : 1);
      if (!isSelected) {
        return [hex];
      }
      const markers = r.places.map((c, k) => {
        const spot = (BlockChoroplethExplorerData.MARKER_SPOTS[Math.min(4, r.places.length)] ?? [])[
          k
        ] ?? [0, 0];
        const cx = shape.cx + spot[0] * BlockChoroplethExplorerData.HEX_W * 0.47;
        const cy = shape.cy + spot[1] * BlockChoroplethExplorerData.HEX_R * 0.9;
        const radius = 0.5;
        return ChartSvg.chartPath
          .key(`m-${c.id}`)
          .prop(
            'd',
            `M${cx - radius},${cy}a${radius},${radius} 0 1,0 ${2 * radius},0a${radius},${radius} 0 1,0 -${2 * radius},0`,
          )
          .prop('fill', theme.fg)
          .prop('stroke', theme.bg)
          .prop('strokeWidth', 0.15);
      });
      return [hex, ...markers];
    });

    const legend = globalThis.Array.from({ length: BlockChoroplethExplorerData.STEPS }, (_, s) => {
      const from = lo + ((hi - lo) / BlockChoroplethExplorerData.STEPS) * s;
      const to = lo + ((hi - lo) / BlockChoroplethExplorerData.STEPS) * (s + 1);
      const count = values.filter((value) => stepOf(value) === s).length;
      const pressed = model.step === s;
      return Pressable(h, {
        onPress: BlockChoroplethExplorerState.BlockChoroplethExplorerMessage.ToggledStep({
          step: s,
        }),
      })
        .key(`step-${s}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', v.stepLabel(from, to, count))
        .prop('accessibilityState', { selected: pressed })
        .style({ flex: 1, gap: 6 })
        .children(
          h.view.style({
            height: 8,
            borderRadius: 9999,
            backgroundColor: stepColor(s),
            opacity: model.step >= 0 && !pressed ? 0.4 : 1,
          }),
          h.text
            .style({ ...smallMuted, fontVariant: ['tabular-nums'] })
            .children(v.formatOf({ ...metric, unit: undefined })(from)),
        );
    });

    const listRow = (i: number, position: number) => {
      const r = regions[i];
      if (r === undefined) {
        return null;
      }
      const isActive = focus === i;
      return Pressable(h, {
        onPress: BlockChoroplethExplorerState.BlockChoroplethExplorerMessage.Opened({ index: i }),
      })
        .key(`row-${i}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop(
          'accessibilityLabel',
          BlockAnalytics.fill(words.row, {
            name: r.name,
            value: format(pick(r)),
            rank: String(position + 1),
            count: String(regions.length),
          }),
        )
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          height: 38,
          gap: 10,
          borderRadius: 6,
          paddingHorizontal: 8,
          backgroundColor: isActive ? theme.press : 'transparent',
          opacity: dimmed(i) ? 0.4 : 1,
        })
        .children(
          h.text
            .style({
              ...smallMuted,
              width: 18,
              textAlign: 'right',
              fontVariant: ['tabular-nums'],
            })
            .children(String(position + 1)),
          h.view.style({
            width: 10,
            height: 10,
            borderRadius: 3,
            backgroundColor: stepColor(stepOf(pick(r))),
          }),
          h.text.style({ ...bodyText, flex: 1 }).children(r.name),
          h.text.style({ ...mutedText, fontVariant: ['tabular-nums'] }).children(format(pick(r))),
        );
    };

    const cells = (
      place: { readonly values: Readonly<globalThis.Record<string, number>> },
      total: boolean,
    ) =>
      p.metrics.map((m) =>
        h.text
          .key(`cell-${m.id}`)
          .style({
            ...bodyText,
            flex: 1,
            textAlign: 'right',
            fontVariant: ['tabular-nums'],
            ...(total ? { fontWeight: '500' as const } : {}),
          })
          .children(v.formatOf(m)(place.values[m.id] ?? 0)),
      );

    const detail = (r: Region, index: number) =>
      h.view
        .style({
          borderTopWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          padding: 20,
          gap: 16,
        })
        .children(
          h.view.style({ alignItems: 'flex-start' }).children(
            button(h, {
              variant: 'outline',
              size: 'sm',
              label: words.allRegions,
              onPress: BlockChoroplethExplorerState.BlockChoroplethExplorerMessage.Back(),
            }).children(icon(h, { icon: ArrowLeft, size: 16, color: theme.fg })),
          ),
          h.view
            .style({ gap: 2 })
            .children(
              h.text.style({ ...bodyText, fontWeight: '500' }).children(r.name),
              h.text.style(mutedText).children(v.ranked(index)),
            ),
          h.view.style({ gap: 4 }).children(
            h.view
              .style({
                flexDirection: 'row',
                borderBottomWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
                paddingVertical: 10,
              })
              .children(
                h.text.style({ ...mutedText, flex: 2 }).children(words.place),
                p.metrics.map((m) =>
                  h.text
                    .key(`col-${m.id}`)
                    .style({ ...mutedText, flex: 1, textAlign: 'right' })
                    .children(m.label),
                ),
              ),
            r.places.map((c) =>
              h.view
                .key(`place-${c.id}`)
                .style({
                  flexDirection: 'row',
                  borderBottomWidth: 1,
                  borderStyle: 'solid',
                  borderColor: theme.line,
                  paddingVertical: 10,
                })
                .children(h.text.style({ ...bodyText, flex: 2 }).children(c.name), cells(c, false)),
            ),
            h.view
              .key('region-total')
              .style({ flexDirection: 'row', paddingVertical: 10 })
              .children(
                h.text.style({ ...bodyText, flex: 2, fontWeight: '500' }).children(words.region),
                cells(r, true),
              ),
          ),
        );

    const ready = p.status === 'ready' && !v.isEmpty;
    const header = h.view.style({ ...chrome.header.view, flexWrap: 'wrap', gap: 12 }).children(
      h.view
        .style(chrome.headerLead.view)
        .children(
          h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
          ready && h.text.style(chrome.subtitle.text).children(metric.summary),
        ),
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          borderRadius: 9999,
          backgroundColor: theme.press,
          padding: 4,
        })
        .children(
          v.metricOptions.map((opt) =>
            button(h, {
              variant: metric.id === opt.value ? 'secondary' : 'ghost',
              size: 'sm',
              label: opt.label,
              onPress: BlockChoroplethExplorerState.BlockChoroplethExplorerMessage.PickedMetric({
                value: opt.value,
              }),
            }).key(opt.value),
          ),
        ),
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
              ? BlockChoroplethExplorerState.BlockChoroplethExplorerMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 6,
            ready: () => null,
          }),
        );
    }

    return h.view.style(chrome.card.view).children(
      header,
      h.view
        .style({ padding: 20, gap: 16 })
        .children(
          h.text.style(mutedText).children(v.lead),
          ChartSvg.chartSurface
            .prop('minX', minX)
            .prop('minY', minY)
            .prop('vbWidth', vbWidth)
            .prop('vbHeight', vbHeight)
            .prop('bbWidth', '100%')
            .prop('bbHeight', 240)
            .style({ width: '100%', height: 240 })
            .children(mapShapes),
          h.view.style({ flexDirection: 'row', gap: 10 }).children(legend),
        ),
      selected === null
        ? h.view
            .style({
              borderTopWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              padding: 20,
              gap: 8,
            })
            .children(
              h.text.style({ ...bodyText, fontWeight: '500' }).children(metric.listTitle),
              order.map((i, position) => listRow(i, position)),
            )
        : detail(selected, model.selected),
    );
  },
});

/**
 * Regions on a hex map shaded by the metric picked, a ranked list under it,
 * and a region's places when it opens. The legend picks out a step.
 */
export function blockChoroplethExplorer<M>(
  h: ThemedH<M>,
  options: BlockChoroplethExplorerOptions<M>,
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockChoroplethExplorerState.blockChoroplethExplorerProps(options),
    onEmit: BlockChoroplethExplorerState.blockChoroplethExplorerEmit(options),
  });
}
