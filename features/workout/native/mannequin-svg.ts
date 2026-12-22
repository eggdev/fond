import * as Native from '@effect/ui-native/Native';
import type { StagePath } from '@features/workout/model/mannequin-svg-context';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as SvgPaint from '@repo/design-system/ui/native/internal/svg-paint';
import { converter } from 'culori';

const rgb = converter('rgb');
const caps = { butt: 0, round: 1, square: 2 };
const joins = { miter: 0, round: 1, bevel: 2 };

const surface = Native.defineView(() => new Native.ViewElement<never, never>('mannequinSvg'), {
  viewName: (_, host) => (host.os === 'android' ? 'RNSVGSvgViewAndroid' : 'RNSVGSvgView'),
  defaults: {
    minX: 0,
    minY: 0,
    align: 'xMidYMid',
    meetOrSlice: 0,
  },
});
const path = Native.defineView(() => new Native.Element<never, never>('mannequinPath'), {
  viewName: 'RNSVGPath',
  props: SvgPaint.svgPaints,
});
const linearGradient = Native.defineView(
  () => new Native.Element<never, never>('mannequinLinear'),
  {
    viewName: 'RNSVGLinearGradient',
    defaults: { gradientUnits: 1 },
  },
);
const radialGradient = Native.defineView(
  () => new Native.Element<never, never>('mannequinRadial'),
  {
    viewName: 'RNSVGRadialGradient',
    defaults: { gradientUnits: 1 },
  },
);

const byte = (channel: number) => Math.round(Math.min(1, Math.max(0, channel)) * 255);

function gradientColor(value: string) {
  const color = rgb(value);
  if (!color) {
    return 0;
  }
  return (
    (byte(color.alpha ?? 1) << 24) | (byte(color.r) << 16) | (byte(color.g) << 8) | byte(color.b)
  );
}

export function mannequinSvg(paths: ReadonlyArray<StagePath>, width: number, height: number) {
  const gradients = [];
  const shapes = [];
  for (const [index, entry] of paths.entries()) {
    const name = `studio-${index}`;
    let paint: string;
    if (typeof entry.paint === 'string') {
      ({ paint } = entry);
    } else {
      const { geometry } = entry.paint;
      const node =
        geometry.kind === 'linear'
          ? linearGradient
              .prop('x1', geometry.x1)
              .prop('y1', geometry.y1)
              .prop('x2', geometry.x2)
              .prop('y2', geometry.y2)
          : radialGradient
              .prop('fx', geometry.fx)
              .prop('fy', geometry.fy)
              .prop('cx', geometry.cx)
              .prop('cy', geometry.cy)
              .prop('rx', geometry.rx)
              .prop('ry', geometry.ry);
      gradients.push(
        node
          .key(name)
          .prop('name', name)
          .prop(
            'gradient',
            entry.paint.stops.flatMap(([offset, color]) => [offset, gradientColor(color)]),
          ),
      );
      paint = `url(#${name})`;
    }
    shapes.push(
      path
        .key(name)
        .prop('d', entry.d)
        .prop('opacity', entry.opacity)
        .prop('fill', entry.strokeWidth === null ? paint : 'none')
        .prop('stroke', entry.strokeWidth === null ? 'none' : paint)
        .prop('strokeWidth', entry.strokeWidth ?? 0)
        .prop('strokeLinecap', caps[entry.lineCap])
        .prop('strokeLinejoin', joins[entry.lineJoin])
        .prop('propList', ['fill', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin']),
    );
  }

  return (
    surface
      .prop('testID', 'workout-stage-art')
      // Keep the first unmeasured frame out of Yoga's column sizing on tablets.
      .style({ position: 'absolute', width, height })
      .prop('vbWidth', width)
      .prop('vbHeight', height)
      .prop('bbWidth', width)
      .prop('bbHeight', height)
      .prop('pointerEvents', 'none')
      .children(ChartSvg.chartDefs.children(gradients), shapes)
  );
}
