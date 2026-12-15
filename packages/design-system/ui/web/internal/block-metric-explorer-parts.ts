import * as BlockMetricExplorerState from '@repo/design-system/ui/block-metric-explorer-state';
import type { blockMetricExplorerView } from '@repo/design-system/ui/block-metric-explorer-state';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockMetricExplorerWeb as web } from '@repo/design-system/ui/web/internal/block-metric-explorer.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type H = Html.H<typeof BlockMetricExplorerState.BlockMetricExplorerMessage.Type>;

/** The pinned week, the week shown and the difference between them. */
export function renderMetricExplorerAside(h: H, v: ReturnType<typeof blockMetricExplorerView>) {
  const { labels: words, metric, pin, pinValue, shown, shownValue, last, diff, pct } = v;
  const pinDate = pin === null ? undefined : v.dates[pin];
  const shownDate = v.dates[shown];
  const diffTone = { good: web.good, bad: web.bad, even: web.even }[v.tone];

  return h.aside
    .class(css(web.aside))
    .attr('aria-label', words.selected)
    .children(
      h.div
        .key('pinned')
        .class(css(web.statBlock))
        .children(
          h.p
            .class(css(web.statLabel))
            .children(
              h.span.key('diamond').attr('aria-hidden', 'true').class(css(web.diamond)),
              words.pinned,
            ),
          pinValue === null
            ? h.p.key('none').class(css(web.statMuted)).children(words.none)
            : h.p
                .key('value')
                .class(css(web.statValue))
                .children(
                  rollingNumber(h, {
                    key: 'metric-explorer-pinned',
                    text: v.format(pinValue),
                  }),
                ),
          pinValue === null || pinDate === undefined
            ? h.p.key('hint').class(css(blockChromeWeb.srOnly)).children(words.pinHint)
            : h.p.key('when').class(css(web.statSub)).children(v.weekOf(pinDate)),
          pinValue === null
            ? ''
            : h.button
                .key('clear')
                .attr('type', 'button')
                .class(css(web.clearBtn, blockChromeWeb.interactive, blockChromeWeb.hoverInk))
                .on('click', BlockMetricExplorerState.BlockMetricExplorerMessage.Unpinned())
                .children(words.clearPin),
        ),
      h.div
        .key('this-week')
        .class(css(web.statBlock))
        .children(
          h.p
            .class(css(web.statLabel))
            .children(
              h.span.key('dot').attr('aria-hidden', 'true').class(css(web.dot)),
              v.hasHover && shown !== last ? words.hoveredWeek : words.thisWeek,
              shown === last
                ? h.span.key('latest').class(css(blockChromeWeb.srOnly)).children(words.latest)
                : '',
            ),
          h.p.class(css(web.statValue)).children(
            rollingNumber(h, {
              key: 'metric-explorer-shown',
              text: v.format(shownValue),
            }),
          ),
          h.p.class(css(web.statSub)).children(v.weekOf(shownDate)),
        ),
      h.div
        .key('difference')
        .class(css(web.statLast))
        .children(
          h.p.class(css(web.statLabel)).children(words.difference),
          diff === null
            ? h.p.key('none').class(css(web.statMuted)).children(words.none)
            : h.p
                .key('value')
                .class(css(web.statValue, diffTone))
                .children(
                  rollingNumber(h, { key: 'metric-explorer-diff', text: v.diffText(diff) }),
                  metric.kind === 'count' && pinValue !== null
                    ? h.span.key('pct').class(css(web.pctInline)).children(v.signedPct(pct))
                    : '',
                ),
          diff === null
            ? h.p.key('hint').class(css(blockChromeWeb.srOnly)).children(words.differenceHint)
            : h.p
                .key('note')
                .class(css(web.statSub))
                .children(shown === pin ? words.pinnedItself : words.fromPinned),
        ),
    );
}
