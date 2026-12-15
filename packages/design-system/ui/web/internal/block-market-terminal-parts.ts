import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { MarketFormats, MarketRow } from '@repo/design-system/ui/block-market-terminal-format';
import type {
  BlockMarketTerminalLabels,
  MarketInstrument,
} from '@repo/design-system/ui/block-market-terminal-options';
import * as BlockMarketTerminalState from '@repo/design-system/ui/block-market-terminal-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockMarketTerminalWeb as web } from '@repo/design-system/ui/web/internal/block-market-terminal.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type H = Html.H<typeof BlockMarketTerminalState.BlockMarketTerminalMessage.Type>;

const UP = 'var(--success-fg)';
const DOWN = 'var(--error-fg)';

export function marketPillPicker(
  h: H,
  label: string,
  options: ReadonlyArray<{ readonly value: string; readonly label: string }>,
  current: string,
  onSelect: (value: string) => typeof BlockMarketTerminalState.BlockMarketTerminalMessage.Type,
) {
  return h.div
    .attr('role', 'radiogroup')
    .attr('aria-label', label)
    .class(css(blockChrome.picker))
    .children(
      options.map((opt) => {
        const active = opt.value === current;
        return h.button
          .key(opt.value)
          .attr('type', 'button')
          .attr('role', 'radio')
          .attr('aria-checked', active ? 'true' : 'false')
          .class(
            css(
              blockChromeWeb.buttonReset,
              blockChromeWeb.interactive,
              blockChrome.pickerItem,
              active && blockChrome.pickerItemOn,
            ),
          )
          .on('click', onSelect(opt.value))
          .children(
            active
              ? h.span
                  .key('ind')
                  .attr('aria-hidden', 'true')
                  .class(css(blockChrome.pickerIndicator))
              : '',
            h.span.class(css(blockChromeWeb.relative)).children(opt.label),
          );
      }),
    );
}

export function renderCandlestickSvg(
  h: H,
  args: {
    readonly rows: ReadonlyArray<MarketRow>;
    readonly priceMin: number;
    readonly priceMax: number;
    readonly priceTicks: ReadonlyArray<number>;
    readonly ma10: boolean;
    readonly ma40: boolean;
    readonly shown: number;
    readonly f: MarketFormats;
  },
) {
  const { rows, priceMin, priceMax, priceTicks, ma10, ma40, shown, f } = args;
  const W = 600;
  const plotW = 540;
  const priceH = 190;
  const volTop = 212;
  const volH = 44;
  const span = priceMax - priceMin || 1;
  const yOf = (v: number) => ((priceMax - v) / span) * priceH + 8;
  const stepX = rows.length <= 1 ? plotW : plotW / rows.length;
  const barW = Math.max(1.5, Math.min(stepX * 0.62, 10));
  const maxVol = Math.max(...rows.map((r) => r.volume), 1);

  const maPath = (field: 'ma10' | 'ma40') => {
    let d = '';
    for (const [i, r] of rows.entries()) {
      const v = r[field];
      if (v === null) {
        continue;
      }
      const x = (i + 0.5) * stepX;
      d += `${d === '' ? 'M' : 'L'}${x.toFixed(1)},${yOf(v).toFixed(1)} `;
    }
    return d;
  };

  const ma10D = ma10 ? maPath('ma10') : '';
  const ma40D = ma40 ? maPath('ma40') : '';
  const lastRow = rows.at(-1);
  const lastY = lastRow ? yOf(lastRow.close) : 0;
  const labels = rows.length === 0 ? [] : [0, Math.floor((rows.length - 1) / 2), rows.length - 1];

  return h.svg
    .attrs({
      viewBox: `0 0 ${W} 280`,
      class: css(web.candleSvg),
      'aria-hidden': 'true',
    })
    .children(
      priceTicks.map((t) => {
        const y = yOf(t);
        return h.g.key(`t-${t}`).children(
          h.line.attrs({
            x1: '0',
            x2: String(plotW),
            y1: String(y),
            y2: String(y),
            stroke: 'var(--line)',
            'stroke-width': '1',
          }),
          h
            .el('text')
            .attrs({
              x: String(plotW + 8),
              y: String(y + 4),
              fill: 'var(--fg-muted)',
              'font-size': '11',
            })
            .children(f.plain(t)),
        );
      }),
      ma40D
        ? h.path.key('ma40').attrs({
            d: ma40D,
            fill: 'none',
            stroke: 'var(--data-2-fill)',
            'stroke-width': '1.5',
          })
        : '',
      ma10D
        ? h.path.key('ma10').attrs({
            d: ma10D,
            fill: 'none',
            stroke: 'var(--data-1-fill)',
            'stroke-width': '1.5',
          })
        : '',
      rows.map((r, i) => {
        const cx = (i + 0.5) * stepX;
        const up = r.close >= r.open;
        const col = up ? UP : DOWN;
        const top = yOf(Math.max(r.open, r.close));
        const bot = yOf(Math.min(r.open, r.close));
        const bodyH = Math.max(1.5, bot - top);
        const vBar = Math.max(1, (r.volume / maxVol) * volH);
        return h.g.key(`c-${i}`).children(
          h.line.attrs({
            x1: String(cx),
            x2: String(cx),
            y1: String(yOf(r.high)),
            y2: String(yOf(r.low)),
            stroke: col,
            'stroke-width': '1',
          }),
          h.rect.attrs({
            x: String(cx - barW / 2),
            y: String(top),
            width: String(barW),
            height: String(bodyH),
            fill: col,
            rx: '0.5',
          }),
          h.rect.attrs({
            x: String(cx - barW / 2),
            y: String(volTop + volH - vBar),
            width: String(barW),
            height: String(vBar),
            fill: col,
            'fill-opacity': shown === i ? '0.8' : '0.35',
            rx: '1',
          }),
        );
      }),
      lastRow
        ? h.g.key('last-tag').children(
            h.rect.attrs({
              x: String(plotW + 4),
              y: String(lastY - 9),
              width: '52',
              height: '18',
              rx: '4',
              fill: 'var(--fg)',
            }),
            h
              .el('text')
              .attrs({
                x: String(plotW + 30),
                y: String(lastY + 4),
                'text-anchor': 'middle',
                fill: 'var(--bg)',
                'font-size': '11',
                'font-weight': '600',
              })
              .children(f.plain(lastRow.close)),
          )
        : '',
      labels.map((idx, k) => {
        const row = rows[idx];
        if (!row) {
          return '';
        }
        const x = (idx + 0.5) * stepX;
        let anchor: 'start' | 'end' | 'middle' = 'middle';
        if (k === 0) {
          anchor = 'start';
        } else if (k === 2) {
          anchor = 'end';
        }
        return h
          .el('text')
          .key(`x-${idx}`)
          .attrs({
            x: String(x),
            y: '274',
            'text-anchor': anchor,
            fill: 'var(--fg-muted)',
            'font-size': '11',
          })
          .children(f.monthDay(row.date));
      }),
    );
}

export function renderWatchlistRow(
  h: H,
  b: MarketInstrument,
  selected: boolean,
  f: MarketFormats,
  words: BlockMarketTerminalLabels,
) {
  const price = b.candles.at(-1)?.close ?? b.previousClose;
  const history = b.recent;
  const ch = b.previousClose === 0 ? 0 : ((price - b.previousClose) / b.previousClose) * 100;
  const col = ch >= 0 ? UP : DOWN;
  const lo = Math.min(...history);
  const hi = Math.max(...history);
  const span = hi - lo || 1;
  const d = history
    .map(
      (v, i) =>
        `${i === 0 ? 'M' : 'L'} ${((i / Math.max(1, history.length - 1)) * 64).toFixed(1)} ${(22 - ((v - lo) / span) * 20 - 1).toFixed(1)}`,
    )
    .join(' ');

  return h.li.key(b.id).children(
    h.button
      .attr('type', 'button')
      .attr('aria-pressed', selected ? 'true' : 'false')
      .attr(
        'aria-label',
        BlockAnalytics.fill(words.watchRow, {
          symbol: b.id,
          name: b.name,
          price: f.money(price),
          direction: ch >= 0 ? words.upWord : words.downWord,
          pct: f.share(ch),
        }),
      )
      .class(
        css(
          blockChromeWeb.buttonReset,
          blockChromeWeb.interactive,
          blockChromeWeb.hoverFill,
          web.watchBtn,
          selected && web.watchBtnOn,
        ),
      )
      .on('click', BlockMarketTerminalState.BlockMarketTerminalMessage.Selected({ symbol: b.id }))
      .children(
        h.span
          .class(css(web.watchLead))
          .children(
            h.span.class(css(web.watchId)).children(b.id),
            h.span.class(css(web.watchShort, blockChromeWeb.truncate)).children(b.name),
          ),
        h.svg
          .attrs({
            viewBox: '0 0 64 22',
            width: '64',
            height: '22',
            'aria-hidden': 'true',
            class: css(web.sparkSvg),
          })
          .children(
            h.path.attrs({
              d,
              fill: 'none',
              stroke: col,
              'stroke-width': '1.5',
              'stroke-linejoin': 'round',
              'stroke-linecap': 'round',
            }),
          ),
        h.span.class(css(web.watchRight)).children(
          h.span
            .key(`pill-${b.id}`)
            .class(css(web.watchPill))
            .style({ background: `color-mix(in oklch, ${col} 12%, transparent)` })
            .children(rollingNumber(h, { key: `w-${b.id}`, text: f.money(price) })),
          h.span.class(css(web.watchPct)).style({ color: col }).children(f.pct(ch)),
        ),
      ),
  );
}
