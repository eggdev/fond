import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';
import type { ComposedChartOptions } from '@repo/design-system/ui/composed-chart-options';

export const composedMargin = { top: 20, right: 20, bottom: 32, left: 48 } as const;
const composedDefaultWidth = 560;
const composedDefaultHeight = 280;

type ComposedBarRect = {
  readonly rowIndex: number;
  readonly seriesIndex: number;
  readonly seriesKey: string;
  readonly color: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly value: number;
};

type ComposedLineGeometry = {
  readonly seriesIndex: number;
  readonly key: string;
  readonly label: string;
  readonly color: string;
  readonly path: string;
  readonly points: ReadonlyArray<{
    readonly x: number;
    readonly y: number;
    readonly value: number;
  }>;
};

export type ComposedRowMeta = {
  readonly index: number;
  readonly dateLabel: string;
  readonly fullDate: string;
  readonly cx: number;
  readonly hitX: number;
  readonly hitWidth: number;
  readonly entries: ReadonlyArray<{
    readonly key: string;
    readonly label: string;
    readonly color: string;
    readonly value: number;
  }>;
};

type ComposedTick = {
  readonly position: number;
  readonly label: string;
};

export type ComposedScene = {
  readonly width: number;
  readonly height: number;
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly bars: ReadonlyArray<ComposedBarRect>;
  readonly lines: ReadonlyArray<ComposedLineGeometry>;
  readonly rows: ReadonlyArray<ComposedRowMeta>;
  readonly xTicks: ReadonlyArray<ComposedTick>;
  readonly yTicks: ReadonlyArray<ComposedTick>;
  readonly rangeLabel: string;
};

function numeric(row: Readonly<globalThis.Record<string, unknown>>, key: string): number {
  const value = row[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function composedSeriesOpacity(
  seriesIndex: number,
  legendHoveredIndex: number | null,
): number {
  if (legendHoveredIndex === null) {
    return 1;
  }
  return legendHoveredIndex === seriesIndex ? 1 : 0.25;
}

export function composedRowSummary(row: ComposedRowMeta): string {
  const parts = row.entries.map((entry) => `${entry.label} ${Format.groupedInteger(entry.value)}`);
  return `${row.fullDate}: ${parts.join(', ')}`;
}

export function composedIndexAt(scene: ComposedScene, plotX: number): number {
  if (plotX < 0 || plotX > scene.innerWidth || scene.rows.length === 0) {
    return -1;
  }
  const slot = scene.innerWidth / scene.rows.length;
  return Math.max(0, Math.min(scene.rows.length - 1, Math.floor(plotX / slot)));
}

function computeMaxValue(
  sorted: ReadonlyArray<{ readonly row: Readonly<globalThis.Record<string, unknown>> }>,
  options: ComposedChartOptions,
  stacked: boolean,
): number {
  let maxValue = 0;
  for (const { row } of sorted) {
    if (stacked) {
      let sum = 0;
      for (const bar of options.bars) {
        sum += Math.max(0, numeric(row, bar.key));
      }
      maxValue = Math.max(maxValue, sum);
    } else {
      for (const bar of options.bars) {
        maxValue = Math.max(maxValue, numeric(row, bar.key));
      }
    }
    for (const line of options.lines) {
      maxValue = Math.max(maxValue, numeric(row, line.key));
    }
  }
  return maxValue;
}

export function composedScene(
  options: ComposedChartOptions,
  measuredWidth: number,
  measuredHeight: number,
): ComposedScene {
  const width = measuredWidth > 0 ? measuredWidth : composedDefaultWidth;
  const height = measuredHeight > 0 ? measuredHeight : composedDefaultHeight;
  const innerWidth = Math.max(1, width - composedMargin.left - composedMargin.right);
  const innerHeight = Math.max(1, height - composedMargin.top - composedMargin.bottom);
  const stacked = options.stacked === true;
  const stackGap = options.stackGap ?? 2;

  const sorted = options.data
    .map((row) => ({ row, time: Scales.dateValue(row.date)?.getTime() ?? 0 }))
    .toSorted((a, b) => a.time - b.time);

  const maxValue = computeMaxValue(sorted, options, stacked);
  const [yMin, yMax] = Scales.niceDomain([0, Math.max(10, maxValue * 1.1)], 5);
  const ySpan = Math.max(1e-6, yMax - yMin);
  const yOf = (v: number) => innerHeight - ((v - yMin) / ySpan) * innerHeight;

  const count = Math.max(1, sorted.length);
  const slot = innerWidth / count;
  const groupPadding = slot * 0.16;
  const groupWidth = Math.max(4, slot - groupPadding * 2);
  const barCount = Math.max(1, options.bars.length);
  const groupedGap = barCount > 1 ? 4 : 0;
  const groupedBarWidth = Math.max(4, (groupWidth - groupedGap * (barCount - 1)) / barCount);

  const bars: ComposedBarRect[] = [];
  const rows: ComposedRowMeta[] = sorted.map(({ row, time }, rowIndex) => {
    const d = new Date(time);
    const cx = slot * (rowIndex + 0.5);
    let stackedBase = 0;
    for (const [barIndex, bar] of options.bars.entries()) {
      const value = Math.max(0, numeric(row, bar.key));
      if (stacked) {
        const yBottom = yOf(stackedBase) - (barIndex > 0 ? stackGap : 0);
        const nextTotal = stackedBase + value;
        const yTop = yOf(nextTotal);
        const h = Math.max(0, yBottom - yTop);
        bars.push({
          rowIndex,
          seriesIndex: barIndex,
          seriesKey: bar.key,
          color: bar.color,
          x: slot * rowIndex + groupPadding,
          y: yTop,
          width: groupWidth,
          height: h,
          value,
        });
        stackedBase = nextTotal;
      } else {
        const yTop = yOf(value);
        const x = slot * rowIndex + groupPadding + barIndex * (groupedBarWidth + groupedGap);
        bars.push({
          rowIndex,
          seriesIndex: barIndex,
          seriesKey: bar.key,
          color: bar.color,
          x,
          y: yTop,
          width: groupedBarWidth,
          height: Math.max(0, innerHeight - yTop),
          value,
        });
      }
    }

    const entries = [
      ...options.bars.map((bar) => ({
        key: bar.key,
        label: bar.label,
        color: bar.color,
        value: numeric(row, bar.key),
      })),
      ...options.lines.map((line) => ({
        key: line.key,
        label: line.label,
        color: line.color,
        value: numeric(row, line.key),
      })),
    ];

    return {
      index: rowIndex,
      dateLabel: Format.shortDate(d),
      fullDate: Format.weekdayDate(d),
      cx,
      hitX: slot * rowIndex,
      hitWidth: slot,
      entries,
    };
  });

  const lines: ComposedLineGeometry[] = options.lines.map((line, lineIdx) => {
    const points = sorted.map(({ row }, rowIndex) => {
      const value = numeric(row, line.key);
      return { x: slot * (rowIndex + 0.5), y: yOf(value), value };
    });
    const path = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
      .join(' ');
    return {
      seriesIndex: options.bars.length + lineIdx,
      key: line.key,
      label: line.label,
      color: line.color,
      path,
      points,
    };
  });

  const yTicks = Scales.linearTicks([yMin, yMax], 5).map((value) => ({
    position: yOf(value),
    label: Format.axisValue(Math.round(value)),
  }));
  const step = Math.max(1, Math.floor(rows.length / 5));
  const xTicks: ComposedTick[] = [];
  for (let i = 0; i < rows.length; i += step) {
    const row = rows[i];
    if (row) {
      xTicks.push({ position: row.cx, label: row.dateLabel });
    }
  }
  const lastRow = rows.at(-1);
  if (lastRow && xTicks.at(-1)?.label !== lastRow.dateLabel) {
    xTicks.push({ position: lastRow.cx, label: lastRow.dateLabel });
  }

  const firstLabel = rows[0]?.dateLabel ?? '';
  const lastLabel = lastRow?.dateLabel ?? '';
  const rangeLabel = firstLabel && lastLabel ? `${firstLabel} to ${lastLabel}` : options.title;

  return { width, height, innerWidth, innerHeight, bars, lines, rows, xTicks, yTicks, rangeLabel };
}
