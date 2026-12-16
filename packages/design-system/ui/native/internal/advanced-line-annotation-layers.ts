import type { AdvancedLineAnnotationOptions } from '@repo/design-system/ui/advanced-line-annotation-options';
import type {
  AnnotationHover,
  AnnotationScene,
} from '@repo/design-system/ui/advanced-line-annotation-scene';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type Theme = ThemedH<never>['reads']['theme'];

const roundCap = 1;
const rectPath = (x: number, y: number, w: number, h: number) => `M${x},${y} h${w} v${h} h${-w} Z`;
const circlePath = (cx: number, cy: number, r: number) =>
  `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 ${-r * 2},0`;

export const strokePath = (
  key: string,
  d: string,
  stroke: string,
  strokeWidth: number,
  dash?: ReadonlyArray<number>,
  opacity = 1,
) =>
  ChartSvg.chartPath
    .key(key)
    .prop('d', d)
    .prop('fill', 'none')
    .prop('stroke', stroke)
    .prop('strokeWidth', strokeWidth)
    .prop('strokeOpacity', opacity)
    .prop('strokeLinecap', roundCap)
    .prop('strokeDasharray', dash ?? []);

const fillPath = (key: string, d: string, color: string, opacity = 1) =>
  ChartSvg.chartPath.key(key).prop('d', d).prop('fill', color).prop('fillOpacity', opacity);

export function renderBackdropShapes(
  scene: AnnotationScene,
  props: AdvancedLineAnnotationOptions,
  t: Theme,
) {
  const shapes: ReturnType<typeof fillPath>[] = [];
  if (props.showGrid !== false) {
    shapes.push(
      strokePath(
        'grid',
        scene.yTicks.map((tk) => `M0,${tk.y} H${scene.innerWidth}`).join(' '),
        t.line,
        1,
        [4, 4],
      ),
    );
  }
  for (const hy of scene.highlightYs) {
    shapes.push(strokePath(`hy-${hy.value}`, `M0,${hy.y} H${scene.innerWidth}`, t.lineStrong, 1.5));
  }
  for (const wk of scene.weekendBands) {
    shapes.push(
      fillPath(
        wk.key,
        rectPath(wk.x, 0, wk.width, scene.innerHeight),
        wk.color,
        wk.fillType === 'solid' ? 0.16 : 0.09,
      ),
    );
  }
  for (const ra of scene.referenceAreas) {
    shapes.push(
      fillPath(
        `${ra.key}-box`,
        rectPath(0, ra.yTop, scene.innerWidth, ra.height),
        ra.color,
        ra.pattern === 'diagonal' ? 0.08 : 0.14,
      )
        .prop('stroke', ra.color)
        .prop('strokeOpacity', 0.45)
        .prop('strokeWidth', 1),
    );
    if (ra.hatchPath) {
      shapes.push(strokePath(`${ra.key}-hatch`, ra.hatchPath, ra.color, 1, undefined, 0.45));
    }
    if (ra.showMarkers) {
      for (const [i, lbl] of ra.labels.entries()) {
        shapes.push(fillPath(`${ra.key}-m-${i}`, circlePath(0, lbl.y, 3), ra.color));
      }
    }
  }
  for (const dl of scene.deadlines) {
    const dash = dl.dashed ? [4, 4] : [];
    if (dl.x2 !== null) {
      shapes.push(
        fillPath(
          `${dl.key}-win`,
          rectPath(
            Math.min(dl.x1, dl.x2),
            0,
            Math.max(2, Math.abs(dl.x2 - dl.x1)),
            scene.innerHeight,
          ),
          dl.color,
          dl.fillType === 'gradient' ? 0.14 : 0.1,
        ),
        strokePath(`${dl.key}-l2`, `M${dl.x2},0 V${scene.innerHeight}`, dl.color, 1.5, dash),
      );
    }
    shapes.push(
      strokePath(`${dl.key}-l1`, `M${dl.x1},0 V${scene.innerHeight}`, dl.color, 1.5, dash),
    );
  }
  for (const ms of scene.milestones) {
    shapes.push(
      strokePath(
        `${ms.key}-drop`,
        `M${ms.x},-12 V${scene.innerHeight}`,
        ms.items[0]?.color ?? t.lineStrong,
        1,
        [3, 3],
        0.65,
      ),
    );
  }
  return shapes;
}

export function renderDataShapes(scene: AnnotationScene, hover: AnnotationHover | null, t: Theme) {
  const defs: ReturnType<typeof ChartSvg.chartGradient>[] = [];
  const shapes: ReturnType<typeof fillPath>[] = [];
  if (scene.segment) {
    const seg = scene.segment;
    defs.push(
      ChartSvg.chartGradient('ala-seg-to', false, [
        [0, seg.color, 1],
        [1, seg.color, 0.15],
      ]),
    );
    shapes.push(
      fillPath(
        'seg-bg',
        rectPath(seg.x1, 0, Math.max(1, seg.x2 - seg.x1), scene.innerHeight),
        seg.color,
        0.12,
      ),
      strokePath('seg-from', `M${seg.x1},0 V${scene.innerHeight}`, seg.color, 1.5),
      fillPath('seg-to', rectPath(seg.x2 - 1, 0, 2, scene.innerHeight), 'url(#ala-seg-to)'),
    );
  }
  if (scene.profitLoss) {
    const pl = scene.profitLoss;
    shapes.push(
      strokePath(
        'pl-profit',
        pl.profitPath,
        pl.profitColor,
        2.5,
        undefined,
        pl.highlightSide === 'loss' ? 0.25 : 1,
      ),
      strokePath(
        'pl-loss',
        pl.lossPath,
        pl.lossColor,
        2.5,
        undefined,
        pl.highlightSide === 'profit' ? 0.25 : 1,
      ),
    );
  } else {
    for (const s of scene.series) {
      if (s.kind === 'area') {
        shapes.push(fillPath(`${s.key}-area`, s.area, s.color, s.fillOpacity));
        if (s.hatchPath) {
          shapes.push(strokePath(`${s.key}-hatch`, s.hatchPath, s.color, 1, undefined, 0.45));
        }
      }
      shapes.push(strokePath(`${s.key}-line`, s.line, s.color, 2));
      if (s.showMarkers) {
        shapes.push(
          ChartSvg.chartPath
            .key(`${s.key}-markers`)
            .prop('d', s.points.map((pt) => circlePath(pt.x, pt.y, s.markerRadius)).join(' '))
            .prop('fill', s.markerStrokeWidth > 0 ? t.bg : s.color)
            .prop('stroke', s.color)
            .prop('strokeWidth', s.markerStrokeWidth),
        );
      }
    }
  }
  if (scene.projection) {
    const p = scene.projection;
    shapes.push(
      strokePath('proj-line', p.line, p.color, 2, p.dashed ? [4, 4] : []),
      fillPath('proj-end', circlePath(p.endPoint.x, p.endPoint.y, 4.5), p.endMarkerColor)
        .prop('stroke', t.bg)
        .prop('strokeWidth', 1.5),
    );
  }
  for (const tl of scene.trendLines) {
    const gradId = `ala-${tl.key}`;
    if (tl.gradientEnd) {
      defs.push(
        ChartSvg.chartGradient(gradId, true, [
          [0, tl.color, 1],
          [1, tl.gradientEnd, 1],
        ]),
      );
    }
    shapes.push(
      strokePath(
        tl.key,
        `M${tl.x1},${tl.y1} L${tl.x2},${tl.y2}`,
        tl.gradientEnd ? `url(#${gradId})` : tl.color,
        tl.strokeWidth,
        tl.dashed ? [6, 4] : [],
      ),
    );
  }
  if (hover) {
    shapes.push(
      strokePath('crosshair', `M${hover.x},0 V${scene.innerHeight}`, t.fg, 1, undefined, 0.35),
      ...hover.items.map((item) =>
        fillPath(`hdot-${item.key}`, circlePath(hover.x, item.y, 4.5), item.color)
          .prop('stroke', t.bg)
          .prop('strokeWidth', 1.5),
      ),
    );
  }
  return { defs, shapes };
}
