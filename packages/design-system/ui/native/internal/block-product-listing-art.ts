import * as BlockProductListingData from '@repo/design-system/ui/block-product-listing-data';
import type { GarmentKind, GarmentPart } from '@repo/design-system/ui/block-product-listing-data';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

function rectD(x: number, y: number, w: number, h: number): string {
  return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
}

function ellipseD(cx: number, cy: number, rx: number, ry: number): string {
  return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
}

function renderNativePart(
  palette: ReturnType<typeof BlockProductListingData.garmentPalette>,
  part: GarmentPart,
  key: string,
) {
  const [tag, attrs] = part;
  if (tag === 'path') {
    return ChartSvg.chartPath
      .key(key)
      .prop('d', attrs.d)
      .prop('fill', BlockProductListingData.paintGarmentColor(palette, attrs.fill))
      .prop('stroke', palette.outline)
      .prop('strokeWidth', attrs.strokeWidth ? Number(attrs.strokeWidth) : 1.2);
  }
  if (tag === 'rect') {
    return ChartSvg.chartPath
      .key(key)
      .prop('d', rectD(Number(attrs.x), Number(attrs.y), Number(attrs.width), Number(attrs.height)))
      .prop('fill', BlockProductListingData.paintGarmentColor(palette, attrs.fill))
      .prop('stroke', palette.outline)
      .prop('strokeWidth', 1.2);
  }
  const r = Number(attrs.r);
  return ChartSvg.chartPath
    .key(key)
    .prop('d', ellipseD(Number(attrs.cx), Number(attrs.cy), r, r))
    .prop('fill', BlockProductListingData.paintGarmentColor(palette, attrs.fill))
    .prop('stroke', palette.outline)
    .prop('strokeWidth', 1.2);
}

export function garmentArtNative<M>(
  _h: ThemedH<M>,
  options: {
    readonly kind: GarmentKind;
    readonly tone: string;
    readonly view?: 0 | 1;
    readonly width?: number;
    readonly height?: number;
  },
) {
  const viewIdx = options.view ?? 0;
  const parts = BlockProductListingData.GARMENTS[options.kind][viewIdx];
  const key = `${options.kind}-${viewIdx}`;
  const palette = BlockProductListingData.garmentPalette(options.tone);
  const w = options.width ?? 160;
  const hPx = options.height ?? 200;

  return ChartSvg.chartSurface
    .prop('vbWidth', 100)
    .prop('vbHeight', 125)
    .prop('bbWidth', w)
    .prop('bbHeight', hPx)
    .style({ width: w, height: hPx })
    .children(
      ChartSvg.chartPath
        .key(`${key}-tile`)
        .prop('d', rectD(0, 0, 100, 125))
        .prop('fill', palette.tile),
      ChartSvg.chartPath
        .key(`${key}-floor`)
        .prop('d', ellipseD(50, 108, 30, 4))
        .prop('fill', palette.floor),
      ...parts.map((p, i) => renderNativePart(palette, p, `${key}-${i}`)),
    );
}
