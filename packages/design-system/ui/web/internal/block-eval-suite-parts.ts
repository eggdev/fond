import * as BlockEvalSuiteData from '@repo/design-system/ui/block-eval-suite-data';
import type { EvalCase } from '@repo/design-system/ui/block-eval-suite-data';
import * as BlockEvalSuiteState from '@repo/design-system/ui/block-eval-suite-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockEvalSuiteWeb as web } from '@repo/design-system/ui/web/internal/block-eval-suite.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

export function evalSparkSvg<M>(h: Html.H<M>, sparkValues: ReadonlyArray<number>) {
  const W = 357;
  const Hh = 46;
  const baseline = BlockEvalSuiteData.EVAL_HISTORY.at(-1) ?? 90.6;
  const lo = Math.min(...sparkValues, baseline) - 0.3;
  const hi = Math.max(...sparkValues, baseline) + 0.1;
  const y = (v: number) => 3 + (1 - (v - lo) / (hi - lo)) * (Hh - 8);
  const x = (i: number) => 2 + (i * (W - 4)) / (sparkValues.length - 1);
  const d = sparkValues
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)
    .join(' ');
  return h.svg
    .attrs({
      viewBox: `0 0 ${W} ${Hh}`,
      width: '100%',
      height: String(Hh),
      role: 'img',
      'aria-label': `Scores of the last six runs, ${sparkValues.map((v) => v.toFixed(1)).join(', ')}`,
    })
    .children(
      h.line.attrs({
        x1: '0',
        x2: String(W),
        y1: String(y(baseline)),
        y2: String(y(baseline)),
        stroke: 'rgba(148, 163, 184, 0.55)',
        'stroke-dasharray': '2 3',
        'stroke-width': '1',
      }),
      h.path.attrs({
        d,
        fill: 'none',
        stroke: '#4ade80',
        'stroke-width': '1.25',
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round',
      }),
      ...sparkValues.map((v, i) =>
        h.circle.key(`pt-${i}`).attrs({
          cx: String(x(i)),
          cy: String(y(v)),
          r: i === sparkValues.length - 1 ? '2.5' : '2',
          fill: i === sparkValues.length - 1 ? '#60a5fa' : '#4ade80',
        }),
      ),
    );
}

export function evalChangeRowWeb(
  h: Html.H<typeof BlockEvalSuiteState.BlockEvalSuiteMessage.Type>,
  x: { readonly c: EvalCase; readonly kind: 'worse' | 'fixed' },
  i: number,
  open: boolean,
  cand: string,
  base: string,
) {
  const worseOne = x.kind === 'worse';
  const catName = BlockEvalSuiteData.EVAL_CATEGORIES[x.c.cat]?.name ?? '';
  return h.li
    .key(`change-${x.c.id}`)
    .class(css(web.changeItem, i === 0 && web.changeItemFirst))
    .children(
      h.button
        .attrs({ type: 'button', 'aria-expanded': open ? 'true' : 'false' })
        .class(css(web.changeBtn))
        .on('click', BlockEvalSuiteState.BlockEvalSuiteMessage.Open({ id: x.c.id }))
        .children(
          h.span
            .class(css(web.changeKind))
            .style({ color: worseOne ? '#fdba74' : '#4ade80' })
            .children(
              icon(h, { icon: worseOne ? ArrowDown : ArrowUp, size: 14 }),
              worseOne ? 'Got worse' : 'Fixed',
            ),
          h.span
            .class(css(web.changeBody))
            .children(
              h.span.class(css(web.changeText, blockChromeWeb.truncate)).children(x.c.text),
              h.span.class(css(web.changeCat)).children(catName),
            ),
          icon(h, { icon: open ? ChevronUp : ChevronDown, size: 16 }),
        ),
      open
        ? h.div
            .class(css(web.changeDetail))
            .children(
              h.p
                .class(css(web.detailText))
                .children(
                  `${base}: `,
                  h.span.class(css(web.detailEm)).children(x.c.base ? 'passed' : 'failed'),
                  `. ${cand}: `,
                  h.span.class(css(web.detailEm)).children(x.c.cand ? 'passed' : 'failed'),
                  '.',
                ),
              h.p
                .class(css(web.detailText))
                .children(h.span.class(css(web.detailEm)).children('Grader note. '), x.c.note),
            )
        : '',
    );
}
