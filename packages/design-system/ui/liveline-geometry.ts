import type {
  LivelineMomentum,
  LivelinePadding,
  LivelinePoint,
  LivelineReferenceLine,
  LivelineSeries,
} from '@repo/design-system/ui/liveline-options';
import { area as makeArea, curveMonotoneX, line as makeLine } from 'd3-shape';

const LIVELINE_SERIES_COLORS: ReadonlyArray<string> = [
  '#5e6ad2',
  '#34d399',
  '#f97316',
  '#8b5cf6',
  '#38bdf8',
  '#f43f5e',
];
const LIVELINE_VIEW_WIDTH = 320;
const LIVELINE_VIEW_HEIGHT = 160;

function detectLivelineMomentum(
  points: ReadonlyArray<LivelinePoint>,
  lookback = 20,
): LivelineMomentum {
  if (points.length < 5) {
    return 'flat';
  }
  const slice = points.slice(Math.max(0, points.length - lookback)).map((p) => p.value);
  const range = Math.max(...slice) - Math.min(...slice);
  if (range === 0) {
    return 'flat';
  }
  const tailStart = Math.max(0, slice.length - 5);
  const delta = (slice.at(-1) ?? 0) - (slice[tailStart] ?? 0);
  if (delta > range * 0.12) {
    return 'up';
  }
  return delta < -range * 0.12 ? 'down' : 'flat';
}

function computeLivelineRange(
  points: ReadonlyArray<LivelinePoint>,
  currentValue: number,
  referenceValue: number | undefined,
  exaggerate: boolean,
) {
  const values = points.map((p) => p.value);
  if (Number.isFinite(currentValue)) {
    values.push(currentValue);
  }
  if (referenceValue !== undefined) {
    values.push(referenceValue);
  }
  if (values.length === 0) {
    return { min: 0, max: 1 };
  }
  const targetMin = Math.min(...values);
  const targetMax = Math.max(...values);
  const rawRange = targetMax - targetMin;
  const minRange = rawRange * (exaggerate ? 0.04 : 0.1) || (exaggerate ? 0.04 : 0.4);
  if (rawRange < minRange) {
    const mid = (targetMin + targetMax) / 2;
    return { min: mid - minRange / 2, max: mid + minRange / 2 };
  }
  const margin = rawRange * (exaggerate ? 0.02 : 0.12);
  return { min: targetMin - margin, max: targetMax + margin };
}

type LivelineTraceScene = {
  readonly id: string;
  readonly label: string;
  readonly color: string;
  readonly lineD: string;
  readonly areaD: string;
  readonly endX: number;
  readonly endY: number;
  readonly value: number;
};

export type LivelineScene = {
  readonly width: number;
  readonly height: number;
  readonly status: 'loading' | 'empty' | 'ready';
  readonly emptyText: string;
  readonly plotLeft: number;
  readonly plotRight: number;
  readonly plotTop: number;
  readonly plotBottom: number;
  readonly traces: ReadonlyArray<LivelineTraceScene>;
  readonly gridLines: ReadonlyArray<{ readonly y: number; readonly label: string }>;
  readonly timeLabels: ReadonlyArray<{ readonly x: number; readonly label: string }>;
  readonly reference?: { readonly y: number; readonly label?: string | undefined } | undefined;
  readonly badge?: { readonly x: number; readonly y: number; readonly label: string } | undefined;
  readonly loadingWaveD: string;
  readonly momentum: LivelineMomentum;
  readonly formattedValue: string;
  readonly hover?:
    | { readonly x: number; readonly y: number; readonly label: string; readonly time: string }
    | undefined;
  readonly pointCount: number;
};

export type LivelineSceneInput = {
  readonly data: ReadonlyArray<LivelinePoint>;
  readonly value: number;
  readonly series?: ReadonlyArray<LivelineSeries> | undefined;
  readonly hidden: ReadonlyArray<string>;
  readonly color: string;
  readonly grid: boolean;
  readonly badge: boolean;
  readonly fill: boolean;
  readonly momentum: boolean | LivelineMomentum;
  readonly loading: boolean;
  readonly emptyText?: string | undefined;
  readonly exaggerate: boolean;
  readonly referenceLine?: LivelineReferenceLine | undefined;
  readonly formatValue: (v: number) => string;
  readonly formatTime: (t: number) => string;
  readonly padding?: LivelinePadding | undefined;
  readonly hoverIndex: number;
};

function loadingWavePath(left: number, right: number, midY: number): string {
  const pts = globalThis.Array.from({ length: 29 }, (_, i): readonly [number, number] => {
    const t = i / 28;
    return [left + (right - left) * t, midY + Math.sin(t * Math.PI * 3.5) * 14];
  });
  return makeLine<readonly [number, number]>().curve(curveMonotoneX)(pts) ?? '';
}

function resolvePlotBounds(
  isMulti: boolean,
  badge: boolean,
  grid: boolean,
  padding?: LivelinePadding,
) {
  let defaultRight = 12;
  if (!isMulti && badge) {
    defaultRight = 62;
  } else if (grid) {
    defaultRight = 46;
  }
  const plotLeft = padding?.left ?? 10;
  const plotTop = padding?.top ?? 12;
  const plotRight = Math.max(plotLeft + 40, LIVELINE_VIEW_WIDTH - (padding?.right ?? defaultRight));
  const plotBottom = Math.max(plotTop + 40, LIVELINE_VIEW_HEIGHT - (padding?.bottom ?? 24));
  return { plotLeft, plotRight, plotTop, plotBottom };
}

function resolveMomentum(setting: boolean | LivelineMomentum, pts: ReadonlyArray<LivelinePoint>) {
  if (typeof setting === 'string') {
    return setting;
  }
  return setting ? detectLivelineMomentum(pts) : 'flat';
}

function buildTraces(
  visibleSeries: ReadonlyArray<LivelineSeries>,
  isMulti: boolean,
  fill: boolean,
  defaultColor: string,
  plotBottom: number,
  plotRight: number,
  mapX: (t: number) => number,
  mapY: (v: number) => number,
): ReadonlyArray<LivelineTraceScene> {
  return visibleSeries
    .filter((s) => s.data.length >= 2)
    .map((s, idx) => {
      const coords = s.data.map((p): readonly [number, number] => [mapX(p.time), mapY(p.value)]);
      const lineD = makeLine<readonly [number, number]>().curve(curveMonotoneX)(coords) ?? '';
      const areaD =
        !isMulti && fill
          ? (makeArea<readonly [number, number]>()
              .x((d) => d[0])
              .y0(plotBottom)
              .y1((d) => d[1])
              .curve(curveMonotoneX)(coords) ?? '')
          : '';
      const last = coords.at(-1) ?? [plotRight, plotBottom];
      const color =
        s.color ?? LIVELINE_SERIES_COLORS[idx % LIVELINE_SERIES_COLORS.length] ?? defaultColor;
      return {
        id: s.id,
        label: s.label ?? s.id,
        color,
        lineD,
        areaD,
        endX: last[0],
        endY: last[1],
        value: s.value,
      };
    });
}

function buildAnnotations(
  input: LivelineSceneInput,
  isMulti: boolean,
  bounds: ReturnType<typeof resolvePlotBounds>,
  traces: ReadonlyArray<LivelineTraceScene>,
  primaryPoints: ReadonlyArray<LivelinePoint>,
  mapX: (t: number) => number,
  mapY: (v: number) => number,
) {
  const reference =
    input.referenceLine === undefined
      ? undefined
      : {
          y: Math.max(bounds.plotTop, Math.min(bounds.plotBottom, mapY(input.referenceLine.value))),
          label: input.referenceLine.label,
        };
  const firstTrace = traces[0];
  const badge =
    !isMulti && input.badge && firstTrace
      ? { x: bounds.plotRight + 4, y: firstTrace.endY, label: input.formatValue(firstTrace.value) }
      : undefined;
  const pt =
    input.hoverIndex >= 0 && input.hoverIndex < primaryPoints.length
      ? primaryPoints[input.hoverIndex]
      : undefined;
  const hover = pt
    ? {
        x: mapX(pt.time),
        y: mapY(pt.value),
        label: input.formatValue(pt.value),
        time: input.formatTime(pt.time),
      }
    : undefined;
  return { reference, badge, hover };
}

function resolveStatus(loading: boolean, pointCount: number): LivelineScene['status'] {
  if (loading) {
    return 'loading';
  }
  return pointCount < 2 ? 'empty' : 'ready';
}

export function buildLivelineScene(input: LivelineSceneInput): LivelineScene {
  const isMulti = Boolean(input.series && input.series.length > 0);
  const bounds = resolvePlotBounds(isMulti, input.badge, input.grid, input.padding);
  const loadingWaveD = loadingWavePath(
    bounds.plotLeft,
    bounds.plotRight,
    (bounds.plotTop + bounds.plotBottom) / 2,
  );
  const rawSeries: ReadonlyArray<LivelineSeries> = isMulti
    ? (input.series ?? [])
    : [{ id: 'primary', data: input.data, value: input.value, color: input.color, label: 'Value' }];
  const visibleSeries = rawSeries.filter((s) => !input.hidden.includes(s.id));
  const allPoints = visibleSeries.flatMap((s) => s.data);
  const primaryPoints = visibleSeries[0]?.data ?? [];
  const primaryValue = visibleSeries[0]?.value ?? input.value;
  const momentum = resolveMomentum(input.momentum, primaryPoints);
  const status = resolveStatus(input.loading, allPoints.length);
  const base = {
    width: LIVELINE_VIEW_WIDTH,
    height: LIVELINE_VIEW_HEIGHT,
    status,
    emptyText: input.emptyText ?? 'No data',
    ...bounds,
    loadingWaveD,
    momentum,
    formattedValue: status === 'ready' ? input.formatValue(primaryValue) : '—',
  };
  if (status !== 'ready') {
    return { ...base, traces: [], gridLines: [], timeLabels: [], pointCount: 0 };
  }
  const range = computeLivelineRange(
    allPoints,
    primaryValue,
    input.referenceLine?.value,
    input.exaggerate,
  );
  const minTime = Math.min(...allPoints.map((p) => p.time));
  const maxTime = Math.max(...allPoints.map((p) => p.time));
  const timeSpan = Math.max(1, maxTime - minTime);
  const valueSpan = Math.max(1e-6, range.max - range.min);
  const mapX = (t: number) =>
    bounds.plotLeft + ((t - minTime) / timeSpan) * (bounds.plotRight - bounds.plotLeft);
  const mapY = (v: number) =>
    bounds.plotBottom - ((v - range.min) / valueSpan) * (bounds.plotBottom - bounds.plotTop);
  const traces = buildTraces(
    visibleSeries,
    isMulti,
    input.fill,
    input.color,
    bounds.plotBottom,
    bounds.plotRight,
    mapX,
    mapY,
  );
  const gridLines = input.grid
    ? [0.15, 0.5, 0.85].map((r) => ({
        y: bounds.plotTop + r * (bounds.plotBottom - bounds.plotTop),
        label: input.formatValue(range.min + (1 - r) * valueSpan),
      }))
    : [];
  const timeLabels = input.grid
    ? [0, 0.5, 1].map((r) => ({
        x: bounds.plotLeft + r * (bounds.plotRight - bounds.plotLeft),
        label: input.formatTime(minTime + r * timeSpan),
      }))
    : [];
  const annotations = buildAnnotations(input, isMulti, bounds, traces, primaryPoints, mapX, mapY);
  return {
    ...base,
    traces,
    gridLines,
    timeLabels,
    ...annotations,
    pointCount: primaryPoints.length,
  };
}
