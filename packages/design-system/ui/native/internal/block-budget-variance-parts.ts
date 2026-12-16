import * as BlockBudgetVarianceState from '@repo/design-system/ui/block-budget-variance-state';
import type { FigureText, Figures } from '@repo/design-system/ui/block-budget-variance-state';
import type { DataSlot } from '@repo/design-system/ui/block-colors';
import { dataFill } from '@repo/design-system/ui/native/styles/block-analytics';
import { blockBudgetVariance } from '@repo/design-system/ui/native/styles/block-budget-variance';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * The bar: fill up to the actual in the team's slot, a tick at the budget, and
 * the part past it in the warning fill. The track runs to 125% of the budget.
 */
export const bar = <M>(
  h: ThemedH<M>,
  o: {
    readonly figures: Figures;
    readonly slot: DataSlot | null;
    readonly size: 'thick' | 'thin' | 'total';
  },
) => {
  const s = blockBudgetVariance(h.reads.theme);
  const fills = dataFill(h.reads.theme);
  const { fill, over } = BlockBudgetVarianceState.barShares(o.figures);
  const fillStyle = { thick: s.fillThick, thin: s.fillThin, total: s.fillTotal }[o.size];
  const overStyle = { thick: s.overThick, thin: s.overThin, total: s.overTotal }[o.size];
  return h.view
    .prop('accessible', false)
    .style(s.track.view)
    .children(
      h.view.key('fill').style({
        ...fillStyle.view,
        ...(o.slot === null ? {} : fills[o.slot].view),
        ...(over === 0 && s.closed.view),
        width: `${fill}%`,
      }),
      h.view.key('over').style({
        ...overStyle.view,
        ...s.overFill.view,
        left: `${BlockBudgetVarianceState.TICK_AT}%`,
        width: `${over}%`,
      }),
      h.view.key('tick').style({ ...s.tick.view, left: `${BlockBudgetVarianceState.TICK_AT}%` }),
    );
};

/** `$593.6K of $612K`: spend against budget. */
export const subLine = <M>(h: ThemedH<M>, t: FigureText, of: string) => {
  const s = blockBudgetVariance(h.reads.theme);
  return h.text
    .style({ ...s.subLine.text, fontVariant: ['tabular-nums'] })
    .children(`${t.actual} ${of} ${t.budget}`);
};

/** The variance in money and as a share of the budget, in the ink of under or over. */
export const figureBlock = <M>(h: ThemedH<M>, f: Figures, t: FigureText) => {
  const s = blockBudgetVariance(h.reads.theme);
  return h.view.style(s.figures.view).children(
    h.text
      .style({
        ...s.variance.text,
        ...(f.over ? s.inkOver.text : s.inkUnder.text),
        fontVariant: ['tabular-nums'],
      })
      .children(t.signed),
    h.text.style({ ...s.share.text, fontVariant: ['tabular-nums'] }).children(t.share),
  );
};
