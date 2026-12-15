import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import type {
  StatFlowChartOptions,
  StatFlowTone,
} from '@repo/design-system/ui/stat-flow-chart-options';

export const statFlowSparkWidth = 144;
export const statFlowSparkHeight = 32;

const toneColors: Readonly<globalThis.Record<StatFlowTone, string>> = {
  accent: '#5e6ad2',
  positive: '#34d399',
  negative: '#f87171',
  warning: '#ffb900',
};

export type StatFlowScene = {
  readonly formattedValue: string;
  readonly fullText: string;
  readonly deltaLabel: string | null;
  readonly deltaDown: boolean;
  readonly sparkColor: string;
  readonly sparkLinePath: string;
  readonly sparkAreaPath: string;
  readonly hasSparkline: boolean;
};

/** Deterministic en-US formatter so web and Hermes render identical KPI strings. */
function formatStatValue(options: StatFlowChartOptions): string {
  const format = options.format ?? 'integer';
  const { value } = options;
  let core: string;
  if (format === 'currency') {
    const symbol = options.currencySymbol ?? '$';
    const decimals = options.decimals ?? 0;
    if (decimals === 0) {
      const abs = Format.groupedInteger(Math.abs(value));
      core = value < 0 ? `-${symbol}${abs}` : `${symbol}${abs}`;
    } else {
      const fixed = Math.abs(value).toFixed(decimals);
      const [intPart = '0', fracPart = ''] = fixed.split('.');
      const grouped = intPart.replaceAll(/\B(?=(\d{3})+(?!\d))/gu, ',');
      core = `${value < 0 ? '-' : ''}${symbol}${grouped}.${fracPart}`;
    }
  } else if (format === 'compact') {
    const abs = Math.abs(value);
    const decimals = options.decimals ?? 1;
    const sign = value < 0 ? '-' : '';
    if (abs >= 1_000_000) {
      core = `${sign}${(abs / 1_000_000).toFixed(decimals)}M`;
    } else if (abs >= 1000) {
      core = `${sign}${(abs / 1000).toFixed(decimals)}K`;
    } else {
      core = `${sign}${abs.toFixed(decimals)}`;
    }
  } else if (format === 'decimal') {
    core = value.toFixed(options.decimals ?? 1);
  } else {
    core = Format.groupedInteger(value);
  }
  return `${options.prefix ?? ''}${core}`;
}

export function statFlowScene(options: StatFlowChartOptions): StatFlowScene {
  const formattedValue = formatStatValue(options);
  const fullText = `${options.icon ? `${options.icon} ` : ''}${formattedValue}${options.suffix ?? ''}`;

  let deltaLabel: string | null = null;
  let deltaDown = false;
  if (
    options.previousValue !== undefined &&
    Number.isFinite(options.previousValue) &&
    options.previousValue !== 0
  ) {
    const pct = ((options.value - options.previousValue) / Math.abs(options.previousValue)) * 100;
    deltaDown = pct < 0;
    const sign = pct > 0 ? '+' : '';
    deltaLabel = `${sign}${pct.toFixed(1)}%`;
  }

  const sparkColor = toneColors[options.tone ?? (deltaDown ? 'negative' : 'accent')];
  const values = options.sparkline ?? [];
  if (values.length < 2) {
    return {
      formattedValue,
      fullText,
      deltaLabel,
      deltaDown,
      sparkColor,
      sparkLinePath: '',
      sparkAreaPath: '',
      hasSparkline: false,
    };
  }

  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const v of values) {
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  const span = Math.max(1e-6, max - min);
  const padY = 3;
  const innerH = statFlowSparkHeight - padY * 2;
  const stepX = statFlowSparkWidth / (values.length - 1);
  const coords = values.map((v, i) => ({
    x: i * stepX,
    y: padY + innerH - ((v - min) / span) * innerH,
  }));
  const sparkLinePath = coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(' ');
  const first = coords[0];
  const last = coords.at(-1);
  const sparkAreaPath =
    first && last
      ? `${sparkLinePath} L${last.x.toFixed(1)},${statFlowSparkHeight} L${first.x.toFixed(1)},${statFlowSparkHeight} Z`
      : '';

  return {
    formattedValue,
    fullText,
    deltaLabel,
    deltaDown,
    sparkColor,
    sparkLinePath,
    sparkAreaPath,
    hasSparkline: true,
  };
}
