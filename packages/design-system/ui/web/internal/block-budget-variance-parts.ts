import * as BlockBudgetVarianceState from '@repo/design-system/ui/block-budget-variance-state';
import type { FigureText, Figures } from '@repo/design-system/ui/block-budget-variance-state';
import type { DataSlot } from '@repo/design-system/ui/block-colors';
import { dataFill } from '@repo/design-system/ui/styles/block-analytics';
import { blockBudgetVariance as s } from '@repo/design-system/ui/styles/block-budget-variance';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockBudgetVarianceWeb as web } from '@repo/design-system/ui/web/internal/block-budget-variance.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import type { Html } from 'effect/ui/html';

/**
 * The bar: fill up to the actual in the team's slot, a tick at the budget, and
 * the part past it in the warning fill. The track runs to 125% of the budget.
 */
export const bar = <M>(
  h: Html.H<M>,
  o: {
    readonly figures: Figures;
    readonly slot: DataSlot | null;
    readonly size: 'thick' | 'thin' | 'total';
  },
) => {
  const { fill, over } = BlockBudgetVarianceState.barShares(o.figures);
  const fillStyle = { thick: s.fillThick, thin: s.fillThin, total: s.fillTotal }[o.size];
  const overStyle = { thick: s.overThick, thin: s.overThin, total: s.overTotal }[o.size];
  return h.div
    .attr('aria-hidden', 'true')
    .class(AgentKit.css(s.track))
    .children(
      h.div
        .key('fill')
        .class(
          AgentKit.css(
            fillStyle,
            o.slot !== null && dataFill[o.slot],
            over === 0 && s.closed,
            web.slide,
          ),
        )
        .style({ width: `${fill}%` }),
      h.div
        .key('over')
        .class(AgentKit.css(overStyle, s.overFill, web.slide))
        .style({ left: `${BlockBudgetVarianceState.TICK_AT}%`, width: `${over}%` }),
      h.div
        .key('tick')
        .class(AgentKit.css(s.tick))
        .style({ left: `${BlockBudgetVarianceState.TICK_AT}%` }),
    );
};

/** `$593.6K of $612K`, which the row's own label already says, so a screen reader skips it. */
export const subLine = <M>(h: Html.H<M>, id: string, t: FigureText, of: string) =>
  h.span
    .attr('aria-hidden', 'true')
    .class(AgentKit.css(s.subLine, blockChromeWeb.tabular))
    .children(
      rollingNumber(h, { key: `${id}-actual`, text: t.actual }),
      of,
      rollingNumber(h, { key: `${id}-budget`, text: t.budget }),
    );

/** The variance in money and as a share of the budget, in the ink of under or over. */
export const figureBlock = <M>(h: Html.H<M>, id: string, f: Figures, t: FigureText) =>
  h.div
    .key(`${id}-fig`)
    .attr('aria-hidden', 'true')
    .class(AgentKit.css(s.figures))
    .children(
      h.span
        .class(AgentKit.css(s.variance, blockChromeWeb.tabular, f.over ? s.inkOver : s.inkUnder))
        .children(rollingNumber(h, { key: `${id}-var`, text: t.signed })),
      h.span
        .class(AgentKit.css(s.share, blockChromeWeb.tabular))
        .children(rollingNumber(h, { key: `${id}-pct`, text: t.share })),
    );
