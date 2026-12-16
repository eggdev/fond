import { Pressable } from '@effect/ui-native/kit';
import * as BlockEvalSuiteData from '@repo/design-system/ui/block-eval-suite-data';
import type { EvalCase } from '@repo/design-system/ui/block-eval-suite-data';
import * as BlockEvalSuiteState from '@repo/design-system/ui/block-eval-suite-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp } from 'lucide';

function circleD(cx: number, cy: number, r: number): string {
  return `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
}

export function evalSparkSvg<M>(h: ThemedH<M>, sparkValues: ReadonlyArray<number>) {
  const W = 280;
  const Hh = 46;
  const baseline = BlockEvalSuiteData.EVAL_HISTORY.at(-1) ?? 90.6;
  const lo = Math.min(...sparkValues, baseline) - 0.3;
  const hi = Math.max(...sparkValues, baseline) + 0.1;
  const y = (v: number) => 3 + (1 - (v - lo) / (hi - lo)) * (Hh - 8);
  const x = (i: number) => 2 + (i * (W - 4)) / (sparkValues.length - 1);
  const d = sparkValues
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)
    .join(' ');
  const baseY = y(baseline).toFixed(1);

  return h.view
    .prop(
      'accessibilityLabel',
      `Scores of the last six runs, ${sparkValues.map((v) => v.toFixed(1)).join(', ')}`,
    )
    .style({ height: Hh, width: '100%' })
    .children(
      ChartSvg.chartSurface
        .prop('vbWidth', W)
        .prop('vbHeight', Hh)
        .prop('bbWidth', W)
        .prop('bbHeight', Hh)
        .style({ width: '100%', height: Hh })
        .children(
          ChartSvg.chartPath
            .key('baseline')
            .prop('d', `M0 ${baseY} H${W}`)
            .prop('stroke', 'rgba(148, 163, 184, 0.55)')
            .prop('strokeWidth', 1)
            .prop('strokeDasharray', '2,3'),
          ChartSvg.chartPath
            .key('line')
            .prop('d', d)
            .prop('fill', 'none')
            .prop('stroke', '#4ade80')
            .prop('strokeWidth', 1.25),
          ...sparkValues.map((v, i) =>
            ChartSvg.chartPath
              .key(`pt-${i}`)
              .prop('d', circleD(x(i), y(v), i === sparkValues.length - 1 ? 2.5 : 2))
              .prop('fill', i === sparkValues.length - 1 ? '#60a5fa' : '#4ade80'),
          ),
        ),
    );
}

export function evalChangeRow(
  h: ThemedH<typeof BlockEvalSuiteState.BlockEvalSuiteMessage.Type>,
  x: { readonly c: EvalCase; readonly kind: 'worse' | 'fixed' },
  i: number,
  open: boolean,
  cand: string,
  base: string,
) {
  const { theme } = h.reads;
  const worseOne = x.kind === 'worse';
  const bodyText = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: theme.fg,
  };
  const smallMuted = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    color: theme.fgMuted,
  };
  return h.view
    .key(`change-${x.c.id}`)
    .style({
      borderWidth: 0,
      borderTopWidth: i === 0 ? 0 : 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      paddingVertical: 10,
      gap: 8,
    })
    .children(
      Pressable(h, {
        onPress: BlockEvalSuiteState.BlockEvalSuiteMessage.Open({ id: x.c.id }),
        props: { pressedStyle: { opacity: 0.8 } },
      })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', x.c.text)
        .style({ flexDirection: 'row', alignItems: 'center', gap: 10 })
        .children(
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4, width: 88 }).children(
            icon(h, {
              icon: worseOne ? ArrowDown : ArrowUp,
              size: 14,
              color: worseOne ? '#fdba74' : '#4ade80',
            }),
            h.text
              .style({
                ...smallMuted,
                fontWeight: '500',
                color: worseOne ? '#fdba74' : '#4ade80',
              })
              .children(worseOne ? 'Got worse' : 'Fixed'),
          ),
          h.view
            .style({ flex: 1, minWidth: 0 })
            .children(
              h.text.prop('numberOfLines', 1).style(bodyText).children(x.c.text),
              h.text
                .style(smallMuted)
                .children(BlockEvalSuiteData.EVAL_CATEGORIES[x.c.cat]?.name ?? ''),
            ),
          icon(h, { icon: open ? ChevronUp : ChevronDown, size: 16, color: theme.fgMuted }),
        ),
      open &&
        h.view
          .style({
            borderRadius: 8,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
            padding: 12,
            gap: 4,
          })
          .children(
            h.text
              .style(smallMuted)
              .children(
                `${base}: ${x.c.base ? 'passed' : 'failed'}. ${cand}: ${x.c.cand ? 'passed' : 'failed'}.`,
              ),
            h.text.style(smallMuted).children(`Grader note. ${x.c.note}`),
          ),
    );
}
