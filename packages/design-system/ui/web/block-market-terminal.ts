import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockMarketTerminalFormat from '@repo/design-system/ui/block-market-terminal-format';
import type { BlockMarketTerminalOptions } from '@repo/design-system/ui/block-market-terminal-options';
import * as BlockMarketTerminalState from '@repo/design-system/ui/block-market-terminal-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { marketChartInteract } from '@repo/design-system/ui/web/internal/block-market-terminal-mount';
import { renderOrderTicket } from '@repo/design-system/ui/web/internal/block-market-terminal-order';
import * as BlockMarketTerminalParts from '@repo/design-system/ui/web/internal/block-market-terminal-parts';
import { blockMarketTerminalWeb as web } from '@repo/design-system/ui/web/internal/block-market-terminal.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ZoomIn, ZoomOut } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const UP = 'var(--success-fg)';
const DOWN = 'var(--error-fg)';
const MA10 = 'var(--data-1-fill)';
const MA40 = 'var(--data-2-fill)';

const Control = Html.component(BlockMarketTerminalState.blockMarketTerminalSpec).make({
  ...BlockMarketTerminalState.blockMarketTerminalState,
  view: (h, model) => {
    const p = h.props;
    const f = BlockMarketTerminalFormat.marketFormats(p.locale, p.currency);
    const {
      book,
      days,
      win,
      price,
      change,
      pct,
      up,
      day,
      start,
      rows,
      shown,
      read,
      readPct,
      activeRange,
      priceMin,
      priceMax,
      priceTicks,
      sErr,
      lErr,
      valid,
      total,
      isEmpty,
      notice,
      labels: words,
    } = BlockMarketTerminalState.blockMarketTerminalView(p, model);

    const tone = up ? UP : DOWN;

    const stat = (label: string, value: string) =>
      h.div
        .class(css(web.statCol))
        .children(
          h.span.class(css(web.statLabel)).children(label),
          h.span.class(css(web.statVal)).children(value),
        );

    const maPill = (label: string, on: boolean, color: string, which: string) =>
      h.button
        .key(`avg-${which}`)
        .attr('type', 'button')
        .attr('aria-pressed', on ? 'true' : 'false')
        .class(
          css(
            blockChromeWeb.buttonReset,
            blockChromeWeb.interactive,
            web.maPill,
            on && web.maPillOn,
          ),
        )
        .on('click', BlockMarketTerminalState.BlockMarketTerminalMessage.Averaged({ which }))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.maDot))
            .style({
              background: on ? color : 'transparent',
              border: `1.5px solid ${color}`,
            }),
          label,
        );

    const titleId = h.id('market-title');
    if (p.status !== 'ready' || isEmpty) {
      return h.section
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .class(css(blockChrome.card), p.className)
        .children(
          h.h2.attr('id', titleId).class(css(blockChromeWeb.srOnly)).children(words.title),
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockMarketTerminalState.BlockMarketTerminalMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty,
            labels: words,
            rows: 8,
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .attr('aria-labelledby', titleId)
      .class(css(blockChrome.card, web.container), p.className)
      .children(
        h.header.class(css(web.headerRow)).children(
          h.div.class(css(web.headerLead)).children(
            h.h2
              .attr('id', titleId)
              .class(css(web.titleRow))
              .children(
                h.span.class(css(web.titleId)).children(book.id),
                h.span.class(css(web.titleLong, blockChromeWeb.truncate)).children(book.fullName),
              ),
            h.p.class(css(web.priceRow)).children(
              rollingNumber(h, {
                key: 'mt-price',
                text: f.money(price),
                className: css(web.bigPrice),
              }),
              h.span
                .class(css(web.changeText))
                .style({ color: tone })
                .children(
                  h.span
                    .class(css(blockChromeWeb.srOnly))
                    .children(`${up ? words.up : words.down} `),
                  BlockAnalytics.fill(words.today, { change: f.change(change), pct: f.pct(pct) }),
                ),
            ),
            h.div
              .class(css(web.statsRow))
              .children(
                stat(words.open, f.money(day.open)),
                stat(words.high, f.money(day.high)),
                stat(words.low, f.money(day.low)),
                stat(words.volume, f.volume(day.volume)),
              ),
          ),
          h.div.class(css(web.livePill)).children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.liveDot))
              .style(p.live ? { background: UP } : {}),
            words.live,
            switchControl(h, {
              key: 'market-live',
              checked: p.live,
              onCheckedChange: (on) =>
                BlockMarketTerminalState.BlockMarketTerminalMessage.Lived({ on }),
              attrs: { 'aria-label': words.livePrices },
            }),
          ),
        ),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(notice),
        h.div.class(css(web.bodyGrid)).children(
          h.div.class(css(web.chartPane)).children(
            h.div.class(css(web.toolbar)).children(
              BlockMarketTerminalParts.marketPillPicker(
                h,
                words.range,
                BlockMarketTerminalFormat.MARKET_RANGES.map(([value]) => ({
                  value,
                  label: words[value],
                })),
                activeRange,
                (value) => {
                  const found = BlockMarketTerminalFormat.MARKET_RANGES.find(([v]) => v === value);
                  return BlockMarketTerminalState.BlockMarketTerminalMessage.Ranged({
                    win: found ? found[1] : 65,
                  });
                },
              ),
              h.div.class(css(web.toolbarRight)).children(
                maPill(words.average10, model.ma10, MA10, '10'),
                maPill(words.average40, model.ma40, MA40, '40'),
                button(h, {
                  variant: 'ghost',
                  size: 'icon',
                  disabled: win <= BlockMarketTerminalFormat.MARKET_MIN_WINDOW,
                  onPress: BlockMarketTerminalState.BlockMarketTerminalMessage.Zoomed({
                    factor: 0.7,
                    anchor: 0.5,
                  }),
                })
                  .key('zoom-in')
                  .attr('aria-label', words.zoomIn)
                  .children(icon(h, { icon: ZoomIn, size: 16 })),
                button(h, {
                  variant: 'ghost',
                  size: 'icon',
                  disabled: win >= days,
                  onPress: BlockMarketTerminalState.BlockMarketTerminalMessage.Zoomed({
                    factor: 1 / 0.7,
                    anchor: 0.5,
                  }),
                })
                  .key('zoom-out')
                  .attr('aria-label', words.zoomOut)
                  .children(icon(h, { icon: ZoomOut, size: 16 })),
              ),
            ),
            h.p
              .class(css(web.readout))
              .attr('data-readout', '')
              .children(
                h.span.class(css(web.readoutFg)).children(f.monthDay(read.date)),
                h.span.children(
                  `${words.open} `,
                  h.span.class(css(web.readoutFg)).children(f.money(read.open)),
                ),
                h.span.children(
                  `${words.high} `,
                  h.span.class(css(web.readoutFg)).children(f.money(read.high)),
                ),
                h.span.children(
                  `${words.low} `,
                  h.span.class(css(web.readoutFg)).children(f.money(read.low)),
                ),
                h.span.children(
                  `${words.close} `,
                  h.span.class(css(web.readoutFg)).children(f.money(read.close)),
                ),
                h.span.children(
                  `${words.volume} `,
                  h.span.class(css(web.readoutFg)).children(f.volume(read.volume)),
                ),
                h.span.style({ color: readPct >= 0 ? UP : DOWN }).children(f.pct(readPct)),
              ),
            h.div
              .class(css(web.chartBox))
              .attr('tabindex', '0')
              .attr('role', 'application')
              .attr(
                'aria-label',
                `${BlockAnalytics.fill(words.chart, { symbol: book.id })}. ${words.chartKeys}`,
              )
              .onMount(marketChartInteract({ shown: rows.length, start }))
              .children(
                BlockMarketTerminalParts.renderCandlestickSvg(h, {
                  rows,
                  priceMin,
                  priceMax,
                  priceTicks,
                  ma10: model.ma10,
                  ma40: model.ma40,
                  shown,
                  f,
                }),
              ),
          ),
          h.div.class(css(web.aside)).children(
            h.h3.class(css(web.sectionHeading)).children(words.watchlist),
            h.ul
              .class(css(web.watchList))
              .children(
                p.instruments.map((b) =>
                  BlockMarketTerminalParts.renderWatchlistRow(h, b, b.id === book.id, f, words),
                ),
              ),
            ...renderOrderTicket(h, {
              symbol: book.id,
              side: model.side,
              kind: model.kind,
              shares: model.shares,
              limit: model.limit,
              price,
              sErr,
              lErr,
              valid,
              total,
              orders: p.orders,
              pending: p.pendingOrder,
              f,
              words,
            }),
          ),
        ),
      );
  },
});

export function blockMarketTerminal<M>(h: Html.H<M>, options: BlockMarketTerminalOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockMarketTerminalState.blockMarketTerminalProps(options),
    onEmit: BlockMarketTerminalState.blockMarketTerminalEmit(options),
  });
}
