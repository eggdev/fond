import type { MarketRow } from '@repo/design-system/ui/block-market-terminal-format';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';

export const MARKET_CHART_HEIGHT = 200;

export function marketCandlesSvg(args: {
  readonly rows: ReadonlyArray<MarketRow>;
  readonly priceMin: number;
  readonly priceMax: number;
  readonly priceTicks: ReadonlyArray<number>;
  readonly ma10: boolean;
  readonly ma40: boolean;
  readonly width: number;
  readonly lineColor: string;
  /** Rising and falling candles, and the two averages: role colors from the theme. */
  readonly colors: {
    readonly up: string;
    readonly down: string;
    readonly ma10: string;
    readonly ma40: string;
  };
}) {
  const safeW = Math.max(160, args.width);
  const priceH = 148;
  const volTop = 160;
  const volH = 34;
  const span = args.priceMax - args.priceMin || 1;
  const yOf = (v: number) => ((args.priceMax - v) / span) * priceH + 6;
  const stepX = args.rows.length <= 1 ? safeW : safeW / args.rows.length;
  const barW = Math.max(1.5, Math.min(stepX * 0.6, 8));
  const maxVol = Math.max(...args.rows.map((r) => r.volume), 1);

  const greenHex = args.colors.up;
  const coralHex = args.colors.down;

  let upPath = '';
  let downPath = '';
  let upVol = '';
  let downVol = '';

  for (const [i, r] of args.rows.entries()) {
    const cx = (i + 0.5) * stepX;
    const up = r.close >= r.open;
    const wick = `M${cx.toFixed(1)},${yOf(r.high).toFixed(1)} V${yOf(r.low).toFixed(1)} `;
    const top = yOf(Math.max(r.open, r.close));
    const bot = yOf(Math.min(r.open, r.close));
    const bodyH = Math.max(1.5, bot - top);
    const body = `M${(cx - barW / 2).toFixed(1)},${top.toFixed(1)} h${barW.toFixed(1)} v${bodyH.toFixed(1)} h${(-barW).toFixed(1)} Z `;
    const vBar = Math.max(1, (r.volume / maxVol) * volH);
    const volRect = `M${(cx - barW / 2).toFixed(1)},${(volTop + volH - vBar).toFixed(1)} h${barW.toFixed(1)} v${vBar.toFixed(1)} h${(-barW).toFixed(1)} Z `;
    if (up) {
      upPath += wick + body;
      upVol += volRect;
    } else {
      downPath += wick + body;
      downVol += volRect;
    }
  }

  const maPath = (field: 'ma10' | 'ma40') => {
    let d = '';
    for (const [i, r] of args.rows.entries()) {
      const v = r[field];
      if (v === null) {
        continue;
      }
      d += `${d === '' ? 'M' : 'L'}${((i + 0.5) * stepX).toFixed(1)},${yOf(v).toFixed(1)} `;
    }
    return d;
  };

  const gridD = args.priceTicks.map((t) => `M0,${yOf(t).toFixed(1)} H${safeW}`).join(' ');
  const ma10D = args.ma10 ? maPath('ma10') : '';
  const ma40D = args.ma40 ? maPath('ma40') : '';

  return ChartSvg.chartSurface
    .style({ width: safeW, height: MARKET_CHART_HEIGHT })
    .prop('vbWidth', safeW)
    .prop('vbHeight', MARKET_CHART_HEIGHT)
    .prop('bbWidth', safeW)
    .prop('bbHeight', MARKET_CHART_HEIGHT)
    .children(
      gridD !== '' &&
        ChartSvg.chartPath
          .key('grid')
          .prop('d', gridD)
          .prop('fill', 'none')
          .prop('stroke', args.lineColor)
          .prop('strokeWidth', 1),
      ma40D !== '' &&
        ChartSvg.chartPath
          .key('ma40')
          .prop('d', ma40D)
          .prop('fill', 'none')
          .prop('stroke', args.colors.ma40)
          .prop('strokeWidth', 1.5),
      ma10D !== '' &&
        ChartSvg.chartPath
          .key('ma10')
          .prop('d', ma10D)
          .prop('fill', 'none')
          .prop('stroke', args.colors.ma10)
          .prop('strokeWidth', 1.5),
      upPath !== '' &&
        ChartSvg.chartPath
          .key('up')
          .prop('d', upPath)
          .prop('fill', greenHex)
          .prop('stroke', greenHex)
          .prop('strokeWidth', 1),
      downPath !== '' &&
        ChartSvg.chartPath
          .key('down')
          .prop('d', downPath)
          .prop('fill', coralHex)
          .prop('stroke', coralHex)
          .prop('strokeWidth', 1),
      upVol !== '' &&
        ChartSvg.chartPath
          .key('up-vol')
          .prop('d', upVol)
          .prop('fill', greenHex)
          .prop('fillOpacity', 0.35),
      downVol !== '' &&
        ChartSvg.chartPath
          .key('down-vol')
          .prop('d', downVol)
          .prop('fill', coralHex)
          .prop('fillOpacity', 0.35),
    );
}

export function marketSparklineSvg(values: ReadonlyArray<number>, color: string) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const d = values
    .map(
      (v, i) =>
        `${i === 0 ? 'M' : 'L'} ${((i / Math.max(1, values.length - 1)) * 64).toFixed(1)} ${(22 - ((v - lo) / span) * 20 - 1).toFixed(1)}`,
    )
    .join(' ');
  const hex = nativeColor(color);
  return ChartSvg.chartSurface
    .style({ width: 64, height: 22 })
    .prop('vbWidth', 64)
    .prop('vbHeight', 22)
    .prop('bbWidth', 64)
    .prop('bbHeight', 22)
    .children(
      ChartSvg.chartPath
        .prop('d', d)
        .prop('fill', 'none')
        .prop('stroke', hex)
        .prop('strokeWidth', 1.5)
        .prop('strokeLinecap', 1)
        .prop('strokeLinejoin', 1),
    );
}
