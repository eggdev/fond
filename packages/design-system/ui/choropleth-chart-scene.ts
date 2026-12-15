import * as UiChoroplethChartOptions from '@repo/design-system/ui/choropleth-chart-options';
import type {
  ChoroplethChartOptions,
  ChoroplethDatum,
} from '@repo/design-system/ui/choropleth-chart-options';
import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';
import type { Point } from '@repo/design-system/ui/specialty-chart-shared';

/** The map's extent in degrees: the longitudes of the world and the latitudes the regions span. */
const west = -180;
const north = 85;
const lonSpan = 360;
const latSpan = 145;

/** Renderer-neutral geometry of a choropleth: projected regions, their colors, the zoom, and the inspection card. */
export function choroplethScene(options: ChoroplethChartOptions = {}) {
  const data: ReadonlyArray<ChoroplethDatum> =
    options.data ?? UiChoroplethChartOptions.choroplethDataset('value');
  const colors = options.colors ?? UiChoroplethChartOptions.choroplethColors;
  const width = Math.max(200, options.width ?? 640);
  const height = Math.max(120, options.height ?? Math.round((width * latSpan) / lonSpan));
  const bucketSize = Math.max(1, options.bucketSize ?? 90);
  const pad = 8;
  const scale = Math.min((width - pad * 2) / lonSpan, (height - pad * 2) / latSpan);
  const project = ([lon, lat]: readonly [number, number]): Point => ({
    x: SpecialtyChartShared.round(pad + (lon - west) * scale),
    y: SpecialtyChartShared.round(pad + (north - lat) * scale),
  });
  const regions = data.map((datum, index) => {
    const points = datum.ring.map(project);
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const bounds = {
      x0: Math.min(...xs),
      x1: Math.max(...xs),
      y0: Math.min(...ys),
      y1: Math.max(...ys),
    };
    const bucket = SpecialtyChartShared.clamp(
      Math.floor(datum.value / bucketSize),
      0,
      colors.length - 1,
    );
    return {
      index,
      id: datum.id,
      name: datum.name,
      value: datum.value,
      points,
      path: SpecialtyChartShared.polygonPath(points),
      bounds,
      center: { x: (bounds.x0 + bounds.x1) / 2, y: (bounds.y0 + bounds.y1) / 2 },
      bucket,
      color: colors[bucket] ?? colors[0] ?? '',
      summary: `${datum.name}: ${SpecialtyChartShared.formatCount(datum.value)}`,
    };
  });
  const selected = regions.find((region) => region.id === options.selectedId);
  /** The part of the map in view: all of it, or the selected region with room around it and the box's shape. */
  const view = (() => {
    if (!selected) {
      return { x: 0, y: 0, width, height };
    }
    const { x0, x1, y0, y1 } = selected.bounds;
    const wide = Math.max((x1 - x0) * 1.6, 60);
    const tall = Math.max((y1 - y0) * 1.6, 60);
    const zoomWidth = Math.max(wide, (tall * width) / height);
    const zoomHeight = (zoomWidth * height) / width;
    return {
      x: SpecialtyChartShared.round((x0 + x1) / 2 - zoomWidth / 2),
      y: SpecialtyChartShared.round((y0 + y1) / 2 - zoomHeight / 2),
      width: SpecialtyChartShared.round(zoomWidth),
      height: SpecialtyChartShared.round(zoomHeight),
    };
  })();
  const toBox = (point: Point): Point => ({
    x: ((point.x - view.x) / view.width) * width,
    y: ((point.y - view.y) / view.height) * height,
  });
  const graticule = [
    ...globalThis.Array.from({ length: 11 }, (_, i) => west + (i + 1) * 30).map((lon) => ({
      key: `lon-${lon}`,
      path: `M${SpecialtyChartShared.round(project([lon, north]).x)},${SpecialtyChartShared.round(project([lon, north]).y)} L${SpecialtyChartShared.round(project([lon, -60]).x)},${SpecialtyChartShared.round(project([lon, -60]).y)}`,
    })),
    ...[60, 30, 0, -30, -60].map((lat) => ({
      key: `lat-${lat}`,
      path: `M${SpecialtyChartShared.round(project([west, lat]).x)},${SpecialtyChartShared.round(project([west, lat]).y)} L${SpecialtyChartShared.round(project([west + lonSpan, lat]).x)},${SpecialtyChartShared.round(project([west + lonSpan, lat]).y)}`,
    })),
  ];
  const label = options.valueLabel ?? 'Value';
  const box = { width, height };
  return {
    width,
    height,
    regions,
    graticule,
    view,
    selectedId: selected?.id ?? null,
    showGraticule: options.showGraticule ?? true,
    ariaLabel: options.ariaLabel ?? 'Choropleth map',
    legend: colors.map((color, step) => ({
      color,
      label:
        step === colors.length - 1
          ? `${step * bucketSize}+`
          : `${step * bucketSize}–${(step + 1) * bucketSize - 1}`,
    })),
    tooltip(index: number | null | undefined) {
      const region = index === null || index === undefined ? undefined : regions[index];
      if (!region) {
        return null;
      }
      return SpecialtyChartShared.placeTip(
        {
          title: region.name,
          rows: [
            { label, value: SpecialtyChartShared.formatCount(region.value), color: region.color },
          ],
        },
        toBox(region.center),
        box,
      );
    },
    /** The region under a point of the box. Later regions sit on top, so the last match wins. -1 for none. */
    hit(x: number, y: number) {
      const sx = view.x + (x / width) * view.width;
      const sy = view.y + (y / height) * view.height;
      const found = regions.findLast((region) =>
        SpecialtyChartShared.insidePolygon(region.points, sx, sy),
      );
      return found ? found.index : -1;
    },
    /** The region an arrow key moves the inspection to; null clears. false when the key is no step. */
    step: (current: number | null, key: string) =>
      SpecialtyChartShared.stepIndex(current, key, regions.length),
  };
}
