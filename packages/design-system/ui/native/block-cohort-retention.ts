import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockCohortRetentionData from '@repo/design-system/ui/block-cohort-retention-data';
import type { BlockCohortRetentionOptions } from '@repo/design-system/ui/block-cohort-retention-options';
import * as BlockCohortRetentionState from '@repo/design-system/ui/block-cohort-retention-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const CURVE_W = 320;
const CURVE_H = 200;
const PAD_L = 36;
const PAD_R = 12;
const PAD_T = 12;
const PAD_B = 24;

const Control = Native.component({
  ...BlockCohortRetentionState.blockCohortRetentionSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockCohortRetentionState.blockCohortRetentionState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const v = BlockCohortRetentionState.blockCohortRetentionView(p, model);
    const { labels, cohorts, months, stats, headline, curveFocused, heatFocused, summaryFor } = v;
    const blue = theme.data1Ink;
    const scale = [
      theme.dataScale1,
      theme.dataScale2,
      theme.dataScale3,
      theme.dataScale4,
      theme.dataScale5,
    ];

    const muted12 = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const renderSummaryBar = (cohort: number, month: number, label: string) => {
      const s = summaryFor(cohort, month);
      return h.view
        .prop('role', 'status')
        .style({
          marginHorizontal: 16,
          marginBottom: 12,
          padding: 12,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: theme.line,
          backgroundColor: theme.surfaceRaised,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        })
        .children(
          h.view.style({ gap: 2 }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 13,
                fontWeight: '600',
                color: theme.fg,
              })
              .children(`${s.title} · ${label} ${s.month}`),
            h.text.style(muted12).children(s.clinicsText),
          ),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 16,
              fontWeight: '600',
              fontVariant: ['tabular-nums'],
              color: blue,
            })
            .children(s.pctText),
        );
    };

    const heat = () =>
      h.view
        .key('heatmap')
        .style({ gap: 12, paddingBottom: 16 })
        .children(
          h.text.style({ ...muted12, paddingHorizontal: 20, fontSize: 13 }).children(headline),
          heatFocused && renderSummaryBar(model.heatCohort, model.heatMonth, labels.month),
          h.scroll
            .horizontal()
            .style({ paddingHorizontal: 16 })
            .children(
              h.view.style({ gap: 4 }).children(
                h.view
                  .style({ flexDirection: 'row', alignItems: 'center', gap: 4, height: 24 })
                  .children(
                    h.text
                      .style({ ...muted12, width: 72, fontWeight: '500' })
                      .children(labels.cohortColumn),
                    h.text
                      .style({ ...muted12, width: 44, textAlign: 'right' })
                      .children(labels.size),
                    ...globalThis.Array.from({ length: months }, (_, m) =>
                      h.text
                        .key(`hm-${m}`)
                        .style({ ...muted12, width: 46, textAlign: 'center' })
                        .children(String(m)),
                    ),
                  ),
                ...cohorts.map((cohort, r) =>
                  h.view
                    .key(cohort.id)
                    .style({ flexDirection: 'row', alignItems: 'center', gap: 4, height: 32 })
                    .children(
                      h.text
                        .style({ ...muted12, fontWeight: '500', color: theme.fg, width: 72 })
                        .children(cohort.label),
                      h.text
                        .style({
                          ...muted12,
                          width: 44,
                          textAlign: 'right',
                          fontVariant: ['tabular-nums'],
                        })
                        .children(v.int(cohort.size)),
                      ...globalThis.Array.from({ length: months }, (_, m) => {
                        const keptVal = cohort.kept[m];
                        if (keptVal === undefined) {
                          return h.view.key(`empty-${m}`).style({ width: 46, height: 28 });
                        }
                        const pct = BlockCohortRetentionData.pctOf(cohorts, r, m);
                        const active =
                          heatFocused && model.heatCohort === r && model.heatMonth === m;
                        return Pressable(h, {
                          onPress:
                            BlockCohortRetentionState.BlockCohortRetentionMessage.CellFocused({
                              cohort: r,
                              month: m,
                            }),
                          element: h.view
                            .key(`c-${r}-${m}`)
                            .prop('accessible', true)
                            .prop('accessibilityRole', 'button')
                            .prop('accessibilityLabel', v.cellLabel(r, m))
                            .style({
                              width: 46,
                              height: 28,
                              borderRadius: 6,
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: scale[BlockCohortRetentionData.shadeOf(pct) - 1],
                              borderWidth: active ? 2 : 0,
                              borderColor: theme.fg,
                            }),
                        }).children(
                          h.text
                            .style({
                              fontFamily: NativeTokens.nativeMetrics.fontFamily,
                              fontSize: 11,
                              fontVariant: ['tabular-nums'],
                              color: theme.onData,
                            })
                            .children(v.whole(pct)),
                        );
                      }),
                    ),
                ),
              ),
            ),
          h.view
            .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 20 })
            .children(
              ...BlockCohortRetentionData.SHADE_LABELS.map((label, i) =>
                h.view
                  .key(label)
                  .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                  .children(
                    h.view.style({
                      width: 12,
                      height: 12,
                      borderRadius: 3,
                      backgroundColor: scale[i],
                    }),
                    h.text.style(muted12).children(label),
                  ),
              ),
            ),
        );

    const curves = () => {
      const plotW = CURVE_W - PAD_L - PAD_R;
      const plotH = CURVE_H - PAD_T - PAD_B;
      const px = (m: number) => PAD_L + BlockCohortRetentionData.curveXOf(m, months) * plotW;
      const py = (pct: number) => PAD_T + BlockCohortRetentionData.curveYOf(pct) * plotH;
      const ticks = [100, 80, 60, 40, 20];
      /** The other curves step back while one is picked. */
      const idleOpacity = model.cohort >= 0 ? 0.35 : 0.75;
      return h.view
        .key('curves')
        .style({ gap: 12, paddingBottom: 16 })
        .children(
          h.text.style({ ...muted12, paddingHorizontal: 20, fontSize: 13 }).children(headline),
          curveFocused && renderSummaryBar(model.cohort, model.month, labels.month),
          h.view.style({ paddingHorizontal: 16, alignItems: 'center' }).children(
            ChartSvg.chartSurface
              .prop('vbWidth', CURVE_W)
              .prop('vbHeight', CURVE_H)
              .prop('bbWidth', CURVE_W)
              .prop('bbHeight', CURVE_H)
              .style({ width: CURVE_W, height: CURVE_H })
              .children(
                ...ticks.map((t) =>
                  ChartSvg.chartPath
                    .key(`grid-${t}`)
                    .prop('d', `M ${PAD_L} ${py(t)} L ${CURVE_W - PAD_R} ${py(t)}`)
                    .prop('stroke', theme.line)
                    .prop('strokeWidth', 1)
                    .prop('fill', 'none'),
                ),
                ...ticks.map((t) =>
                  ChartSvg.chartText(PAD_L - 6, py(t) + 3, `${t}%`, theme.fgMuted, 'end', 10),
                ),
                ...globalThis.Array.from({ length: months }, (_, m) =>
                  ChartSvg.chartText(px(m), CURVE_H - 6, String(m), theme.fgMuted, 'middle', 10),
                ),
                ...cohorts.map(({ kept: row, id }, i) =>
                  ChartSvg.chartPath
                    .key(id)
                    .prop(
                      'd',
                      `M ${row.map((_, m) => `${px(m)} ${py(BlockCohortRetentionData.pctOf(cohorts, i, m))}`).join(' L ')}`,
                    )
                    .prop('fill', 'none')
                    .prop('stroke', i === model.cohort ? blue : theme.fgMuted)
                    .prop('strokeWidth', i === model.cohort ? 2.5 : 1.2)
                    .prop('strokeOpacity', i === model.cohort ? 1 : idleOpacity),
                ),
              ),
          ),
          h.scroll
            .horizontal()
            .style({ paddingHorizontal: 16 })
            .children(
              h.view.style({ flexDirection: 'row', gap: 6 }).children(
                ...cohorts.map((cohort, i) => {
                  const selected = model.cohort === i;
                  const month = Math.min(3, cohort.kept.length - 1);
                  return Pressable(h, {
                    onPress: BlockCohortRetentionState.BlockCohortRetentionMessage.CurveFocus({
                      cohort: i,
                      month,
                    }),
                    element: h.view
                      .key(`pick-${cohort.id}`)
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop(
                        'accessibilityLabel',
                        BlockAnalytics.fill(labels.inspect, { cohort: cohort.label }),
                      )
                      .style({
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: selected ? blue : theme.line,
                        backgroundColor: selected ? theme.hover : theme.surface,
                      }),
                  }).children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: selected ? theme.fg : theme.fgMuted,
                      })
                      .children(cohort.label),
                  );
                }),
              ),
            ),
        );
    };

    return h.view
      .key('cohort-retention')
      .prop('accessibilityLabel', p.title)
      .prop('accessibilityState', { busy: p.status === 'loading' })
      .style(chrome.card.view)
      .children(
        h.view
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
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children(p.title),
                p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
              ),
            h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
              p.segments.length > 1 &&
                blockRangePicker(h, {
                  key: 'cohort-retention-segment',
                  label: labels.segment,
                  options: p.segments,
                  value: v.segment,
                  onChange: (id) =>
                    BlockCohortRetentionState.BlockCohortRetentionMessage.PickedSegment({ id }),
                }),
              blockRangePicker(h, {
                key: 'cohort-retention-view',
                label: labels.view,
                options: v.views,
                value: model.view,
                onChange: (id) =>
                  BlockCohortRetentionState.BlockCohortRetentionMessage.PickedView({ id }),
              }),
            ),
          ),
        statusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry
            ? BlockCohortRetentionState.BlockCohortRetentionMessage.Retried()
            : undefined,
          empty: p.empty,
          isEmpty: cohorts.length === 0,
          labels,
          rows: 5,
          ready: () =>
            h.view.key('ready').children(
              h.view
                .style({
                  flexDirection: 'row',
                  borderBottomWidth: 1,
                  borderColor: theme.line,
                })
                .children(
                  ...stats.map((s, i) =>
                    h.view
                      .key(`after-${s.m}`)
                      .style({
                        flex: 1,
                        paddingHorizontal: 14,
                        paddingVertical: 12,
                        borderRightWidth: i === stats.length - 1 ? 0 : 1,
                        borderColor: theme.line,
                      })
                      .children(
                        h.text.style(muted12).children(s.label),
                        h.text
                          .style({
                            fontFamily: NativeTokens.nativeMetrics.fontFamily,
                            fontSize: 22,
                            lineHeight: 28,
                            fontWeight: '600',
                            color: theme.fg,
                          })
                          .children(
                            rollingNumber(h, { key: `cohort-after-${s.m}`, text: s.pctText }),
                          ),
                        h.text.style(muted12).children(s.sub),
                      ),
                  ),
                ),
              model.view === 'curves' ? curves() : heat(),
            ),
        }),
      );
  },
});

/**
 * Cohort retention: each cohort's share still active month by month, as a
 * heatmap or as curves, with pooled figures after 1, 3 and 6 months.
 */
export function blockCohortRetention<M>(h: ThemedH<M>, options: BlockCohortRetentionOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockCohortRetentionState.blockCohortRetentionProps(options),
    onEmit: BlockCohortRetentionState.blockCohortRetentionEmit(options),
  });
}
