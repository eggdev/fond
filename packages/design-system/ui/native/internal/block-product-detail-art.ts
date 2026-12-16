import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockProductDetailData from '@repo/design-system/ui/block-product-detail-data';
import type { StoolPart } from '@repo/design-system/ui/block-product-detail-data';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const STAR_PATH = 'M8 1.5l1.9 4 4.3.5-3.2 3 .9 4.3L8 11.1l-3.9 2.2.9-4.3-3.2-3 4.3-.5Z';

function rectD(x: number, y: number, w: number, h: number): string {
  return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
}

function ellipseD(cx: number, cy: number, rx: number, ry: number): string {
  return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
}

function paintStool(
  palette: ReturnType<typeof BlockProductDetailData.stoolPalette>,
  val: string,
): string {
  if (val === 'C') {
    return palette.base;
  }
  if (val === 'D') {
    return palette.darker;
  }
  return val;
}

function renderStoolPartNative(
  palette: ReturnType<typeof BlockProductDetailData.stoolPalette>,
  part: StoolPart,
  key: string,
) {
  const [tag, attrs] = part;
  if (tag === 'ellipse') {
    return ChartSvg.chartPath
      .key(key)
      .prop('d', ellipseD(Number(attrs.cx), Number(attrs.cy), Number(attrs.rx), Number(attrs.ry)))
      .prop('fill', paintStool(palette, attrs.fill))
      .prop('stroke', palette.outline)
      .prop('strokeWidth', 1.2);
  }
  if (tag === 'rect') {
    return ChartSvg.chartPath
      .key(key)
      .prop('d', rectD(Number(attrs.x), Number(attrs.y), Number(attrs.width), Number(attrs.height)))
      .prop('fill', paintStool(palette, attrs.fill))
      .prop('stroke', palette.outline)
      .prop('strokeWidth', 1.2);
  }
  if (tag === 'path') {
    return ChartSvg.chartPath
      .key(key)
      .prop('d', attrs.d)
      .prop('fill', paintStool(palette, attrs.fill))
      .prop('strokeWidth', Number(attrs.strokeWidth))
      .prop('stroke', paintStool(palette, attrs.stroke));
  }
  const r = Number(attrs.r);
  return ChartSvg.chartPath
    .key(key)
    .prop('d', ellipseD(Number(attrs.cx), Number(attrs.cy), r, r))
    .prop('fill', paintStool(palette, attrs.fill));
}

export function stoolArtNative<M>(
  _h: ThemedH<M>,
  options: {
    readonly view: number;
    readonly tone: string;
    readonly width?: number;
    readonly height?: number;
  },
) {
  const palette = BlockProductDetailData.stoolPalette(options.tone);
  const key = `stool-${options.view}`;
  const parts = BlockProductDetailData.stoolParts(options.view === 1 ? 6 : 9);
  const w = options.width ?? 220;
  const hPx = options.height ?? 275;

  const backdrop =
    options.view === 3
      ? [
          ChartSvg.chartPath
            .key(`${key}-tile`)
            .prop('d', rectD(0, 0, 100, 125))
            .prop('fill', palette.tile),
          ChartSvg.chartPath
            .key(`${key}-floor`)
            .prop('d', rectD(0, 100, 100, 25))
            .prop('fill', palette.roomFloor),
          ChartSvg.chartPath
            .key(`${key}-window`)
            .prop('d', rectD(8, 14, 26, 34))
            .prop('fill', palette.window),
        ]
      : [
          ChartSvg.chartPath
            .key(`${key}-tile`)
            .prop('d', rectD(0, 0, 100, 125))
            .prop('fill', palette.tile),
          ChartSvg.chartPath
            .key(`${key}-floor`)
            .prop('d', ellipseD(50, 108, 30, 4))
            .prop('fill', palette.floor),
        ];

  return ChartSvg.chartSurface
    .prop('vbWidth', 100)
    .prop('vbHeight', 125)
    .prop('bbWidth', w)
    .prop('bbHeight', hPx)
    .style({ width: w, height: hPx })
    .children(
      ...backdrop,
      ...parts.map((p, i) => renderStoolPartNative(palette, p, `${key}-${i}`)),
    );
}

export function starsNative<M>(
  h: ThemedH<M>,
  options: { readonly value: number; readonly key: string },
) {
  const starColor = nativeColor(BlockColors.hueColors.orange.fill);
  return h.view
    .key(options.key)
    .prop('accessible', true)
    .prop('accessibilityLabel', `Rated ${options.value} out of 5`)
    .style({ flexDirection: 'row', alignItems: 'center', gap: 2 })
    .children(
      [0, 1, 2, 3, 4].map((i) => {
        const filled = options.value - i >= 0.5;
        return ChartSvg.chartSurface
          .key(`star-${i}`)
          .prop('vbWidth', 16)
          .prop('vbHeight', 16)
          .prop('bbWidth', 14)
          .prop('bbHeight', 14)
          .style({ width: 14, height: 14 })
          .children(
            ChartSvg.chartPath
              .prop('d', STAR_PATH)
              .prop('fill', filled ? starColor : 'none')
              .prop('stroke', starColor)
              .prop('strokeWidth', 1.2),
          );
      }),
    );
}
