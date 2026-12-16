import type { Poly, Scene } from '@repo/design-system/ui/block-terrain-scene';
import * as BlockTerrainScene from '@repo/design-system/ui/block-terrain-scene';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';

/** A polygon as SVG path data. */
const outline = (poly: Poly) =>
  `${poly.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join('')}Z`;

type Ink = {
  /** The outline of the highlighted hour. */
  readonly fg: string;
  /** The axis labels, already dimmed when the view is flown in. */
  readonly muted: string;
};

/**
 * The scene as one SVG surface: a path per visible face, far to near, the
 * outline of the highlighted hour and the axis labels. The surface ignores
 * touches, so the view under it takes them.
 */
export function terrainSurface(scene: Scene, width: number, height: number, ink: Ink) {
  return ChartSvg.chartSurface
    .style({ position: 'absolute', left: 0, top: 0, width, height })
    .prop('vbWidth', width)
    .prop('vbHeight', height)
    .prop('bbWidth', width)
    .prop('bbHeight', height)
    .children(
      scene.faces.map((face) =>
        ChartSvg.chartPath
          .key(face.key)
          .prop('d', outline(face.poly))
          .prop('fill', BlockTerrainScene.rgbHex(face.color))
          .prop('stroke', 'none'),
      ),
      scene.outlines.map((box, index) =>
        ChartSvg.chartPath
          .key(`outline-${index}`)
          .prop('d', outline(box.poly))
          .prop('fill', 'none')
          .prop('stroke', ink.fg)
          .prop('strokeWidth', box.bold ? 2 : 1.5),
      ),
      scene.labels.map((text) =>
        ChartSvg.chartText(
          text.x,
          text.y,
          text.text,
          ink.muted,
          text.anchor,
          11,
          'normal',
          'central',
        ).key(`label-${text.text}`),
      ),
    );
}

const parts = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

/** A hex color a share of the way from `from` toward `to`. */
export function blendHex(from: string, to: string, share: number) {
  const [a = [0, 0, 0], b = [0, 0, 0]] = [parts(from), parts(to)];
  return `#${a
    .map((v, index) =>
      Math.round(v + ((b[index] ?? 0) - v) * share)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}
