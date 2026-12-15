import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { DataSlot } from '@repo/design-system/ui/block-colors';
import * as BlockJourneyFlowData from '@repo/design-system/ui/block-journey-flow-data';
import type { JourneyLink } from '@repo/design-system/ui/block-journey-flow-data';
import type { BlockJourneyFlowOptions } from '@repo/design-system/ui/block-journey-flow-options';
import * as BlockJourneyFlowState from '@repo/design-system/ui/block-journey-flow-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const rectShape = (x: number, y: number, w: number, h: number, fill: string) =>
  ChartSvg.chartPath.prop('d', `M${x} ${y}h${w}v${h}h${-w}Z`).prop('fill', fill);

const Control = Native.component({
  ...BlockJourneyFlowState.blockJourneyFlowSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockJourneyFlowState.blockJourneyFlowState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const p = h.props;
    const v = BlockJourneyFlowState.blockJourneyFlowView(p, model);
    const { j, labels: words, tab, trace, tracedChannel } = v;
    const fillOf = (slot: DataSlot) => theme[`data${slot}Fill`];

    const lit = (l: JourneyLink): boolean => {
      if (trace === '') {
        return true;
      }
      if (trace.startsWith('c:')) {
        return false;
      }
      if (trace.startsWith('l:')) {
        return trace === l.hit;
      }
      return l.from === trace || l.to === trace;
    };

    const shapes = [
      ...j.links.flatMap((l) => {
        const full = lit(l);
        let dim = 0.12;
        if (trace === '') {
          dim = 0.4;
        } else if (full) {
          dim = 0.5;
        }
        const list = [
          ChartSvg.chartPath
            .key(`link-${l.hit}-${l.to}`)
            .prop('d', j.linkPath(l))
            .prop('fill', fillOf(l.slot))
            .prop('fillOpacity', dim),
        ];
        if (tracedChannel !== undefined) {
          const d = j.subPath(l, tracedChannel);
          if (d !== '') {
            list.push(
              ChartSvg.chartPath
                .key(`sub-${l.hit}-${l.to}`)
                .prop('d', d)
                .prop('fill', fillOf(l.slot))
                .prop('fillOpacity', 0.55),
            );
          }
        }
        return list;
      }),
      ...j.sourceNodes.map((n, i) =>
        rectShape(
          n.x,
          n.top,
          BlockJourneyFlowData.NODE_W,
          n.height,
          fillOf(j.channels[j.channelIds[i] ?? '']?.slot ?? 1),
        ).key(`src-${n.hit}`),
      ),
      ...j.stepNodes.map((n) =>
        rectShape(
          n.x,
          n.top,
          BlockJourneyFlowData.NODE_W,
          n.height,
          fillOf(BlockJourneyFlowData.STEP_SLOT),
        ).key(`step-${n.hit}`),
      ),
      ...j.dropNodes.map((n) =>
        rectShape(
          n.x,
          n.top,
          BlockJourneyFlowData.NODE_W,
          n.height,
          fillOf(BlockJourneyFlowData.DROP_SLOT),
        ).key(`drop-${n.hit}`),
      ),
    ];

    const kpi = (key: string, label: string, text: string, last = false) =>
      h.view
        .key(`kpi-${key}`)
        .style({
          flex: 1,
          paddingHorizontal: sp * 4,
          paddingVertical: sp * 3,
          borderRightWidth: last ? 0 : 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 12,
              color: theme.fgMuted,
            })
            .children(label),
          rollingNumber(h, {
            key: `kpi-${key}`,
            text,
          }).style({
            fontSize: 22,
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
            color: theme.fg,
          }),
        );

    const header = h.view.style(chrome.header.view).children(
      h.view
        .style(chrome.headerLead.view)
        .children(
          h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
          p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
        ),
      p.channels.length > 1 &&
        blockRangePicker(h, {
          key: 'journey-channel',
          label: words.channel,
          options: v.channelOptions,
          value: tab,
          onChange: (value) =>
            BlockJourneyFlowState.BlockJourneyFlowMessage.PickedChannel({ value }),
        }),
    );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.view
        .key('journey-flow')
        .prop('accessibilityLabel', p.title)
        .prop('accessibilityState', { busy: p.status === 'loading' })
        .style(chrome.card.view)
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry ? BlockJourneyFlowState.BlockJourneyFlowMessage.Retried() : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 4,
            ready: () => null,
          }),
        );
    }

    return h.view
      .key('journey-flow')
      .prop('accessibilityLabel', p.title)
      .style(chrome.card.view)
      .children(
        header,
        h.view
          .style({
            flexDirection: 'row',
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            kpi('first', j.stepNames[0] ?? '', j.fmt(v.reached)),
            kpi('last', j.stepNames[j.last] ?? '', j.fmt(v.finished)),
            kpi('rate', words.conversion, j.percent(v.finished, v.reached), true),
          ),
        h.view.style({ paddingHorizontal: sp * 5, paddingTop: sp * 4, gap: sp * 3 }).children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 13,
              color: theme.fgMuted,
            })
            .children(j.journeyCaption(trace)),
          ChartSvg.chartSurface
            .prop('accessible', true)
            .prop('accessibilityLabel', `${p.diagramLabel}. ${j.journeyCaption('')}`)
            .prop('vbWidth', 100)
            .prop('vbHeight', 100)
            .prop('bbWidth', '100%')
            .prop('bbHeight', 200)
            .style({ width: '100%', height: 200 })
            .children(shapes),
          h.view
            .style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2, paddingBottom: sp * 4 })
            .children(
              ...j.stepNodes.map((n, k) => {
                const selected = trace === n.hit;
                return Pressable(h, {
                  onPress: BlockJourneyFlowState.BlockJourneyFlowMessage.Clicked({ hit: n.hit }),
                })
                  .style({
                    paddingHorizontal: sp * 2.5,
                    paddingVertical: sp * 1.5,
                    borderRadius: NativeTokens.nativeMetrics.radiusPill,
                    borderWidth: 1,
                    borderStyle: 'solid',
                    borderColor: selected ? theme.fg : theme.line,
                    backgroundColor: selected ? theme.press : 'transparent',
                  })
                  .key(n.hit)
                  .prop('accessibilityLabel', j.optionLabel(n.hit))
                  .prop('accessibilityState', { selected })
                  .children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: selected ? theme.fg : theme.fgMuted,
                      })
                      .children(`${j.stepNames[k] ?? ''}: ${j.fmt(j.totals[k] ?? 0)}`),
                  );
              }),
            ),
        ),
      );
  },
});

/**
 * A booking or sign-up funnel as a flow: people from each channel through
 * each step, with the drop before each step. A step chip traces its node.
 */
export function blockJourneyFlow<M>(h: ThemedH<M>, options: BlockJourneyFlowOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockJourneyFlowState.blockJourneyFlowProps(options),
    onEmit: BlockJourneyFlowState.blockJourneyFlowEmit(options),
  });
}
