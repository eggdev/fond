import type {
  OverlayHover,
  OverlayScene,
} from '@repo/design-system/ui/advanced-line-overlay-scene';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type Theme = ThemedH<never>['reads']['theme'];

const roundCap = 1;
const circlePath = (cx: number, cy: number, r: number) =>
  `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 ${-r * 2},0`;

export function strokePath(
  key: string,
  d: string,
  stroke: string,
  width: number,
  dash?: ReadonlyArray<number>,
) {
  const base = ChartSvg.chartPath
    .key(key)
    .prop('d', d)
    .prop('fill', 'none')
    .prop('stroke', stroke)
    .prop('strokeWidth', width)
    .prop('strokeLinecap', roundCap);
  return dash ? base.prop('strokeDasharray', [...dash]) : base;
}

function buildDefs(scene: OverlayScene) {
  const defs: ReturnType<typeof ChartSvg.chartGradient>[] = [];
  if (scene.backdrop?.style === 'radial') {
    const b = scene.backdrop;
    defs.push(
      ChartSvg.chartGradient(`backdrop-${b.side}`, false, [
        [0, b.color, b.side === 'above' ? b.opacity : 0],
        [1, b.color, b.side === 'above' ? 0 : b.opacity],
      ]),
    );
  }
  if (scene.band) {
    const b = scene.band;
    const right = b.fadeEdges === 'right';
    const endOp = b.fillType === 'gradient' ? 0.04 : b.fillOpacity;
    defs.push(
      ChartSvg.chartGradient(
        'overlay-band',
        right,
        right
          ? [
              [0, b.color, b.fillOpacity],
              [0.75, b.color, b.fillOpacity],
              [1, b.color, 0],
            ]
          : [
              [0, b.color, b.fillOpacity],
              [1, b.color, endOp],
            ],
      ),
    );
  }
  for (const s of scene.series) {
    if (scene.kind === 'area') {
      defs.push(
        ChartSvg.chartGradient(`overlay-area-${s.spec.key}`, false, [
          [0, s.spec.color, 0.36],
          [1, s.spec.color, 0.02],
        ]),
      );
    }
    if (s.spec.strokeGradient) {
      defs.push(
        ChartSvg.chartGradient(`overlay-stroke-${s.spec.key}`, true, [
          [0, s.spec.strokeGradient[0], 1],
          [1, s.spec.strokeGradient[1], 1],
        ]),
      );
    }
  }
  return defs;
}

function renderSeriesShapes(scene: OverlayScene) {
  return scene.series.flatMap((s) => {
    const sw = s.spec.strokeWidth ?? (scene.kind === 'line' ? 2.25 : 2);
    const paint = s.spec.strokeGradient ? `url(#overlay-stroke-${s.spec.key})` : s.spec.color;
    return [
      scene.kind === 'area' &&
        ChartSvg.chartPath
          .key(`area-${s.spec.key}`)
          .prop('d', s.area)
          .prop('fill', `url(#overlay-area-${s.spec.key})`),
      s.solidLine === '' ? null : strokePath(`solid-${s.spec.key}`, s.solidLine, paint, sw),
      s.dashedLine === ''
        ? null
        : strokePath(`dashed-${s.spec.key}`, s.dashedLine, paint, sw, s.spec.dashArray ?? [5, 5]),
    ];
  });
}

function renderBrushAndHover(scene: OverlayScene, hover: OverlayHover | null, t: Theme) {
  const br = scene.brush;
  return [
    br &&
      ChartSvg.chartPath
        .key('brush-box')
        .prop('d', `M${br.x0},0 H${br.x1} V${scene.innerHeight} H${br.x0} Z`)
        .prop('fill', br.color)
        .prop('fillOpacity', br.opacity),
    br && br.hatchPath !== ''
      ? strokePath('brush-hatch', br.hatchPath, br.color, 1).prop('strokeOpacity', 0.55)
      : null,
    br &&
      strokePath(
        'brush-handles',
        `M${br.x0},0 V${scene.innerHeight} M${br.x1},0 V${scene.innerHeight}`,
        br.color,
        2,
      ),
    hover &&
      strokePath('crosshair', `M${hover.x},0 V${scene.innerHeight}`, t.fg, 1).prop(
        'strokeOpacity',
        0.35,
      ),
    ...(hover
      ? hover.dots.map((dot) =>
          ChartSvg.chartPath
            .key(`dot-${dot.key}`)
            .prop('d', circlePath(hover.x, dot.y, 4.5))
            .prop('fill', dot.color)
            .prop('stroke', t.bg)
            .prop('strokeWidth', 2),
        )
      : []),
  ];
}

export function renderOverlayShapes(scene: OverlayScene, hover: OverlayHover | null, t: Theme) {
  const defs = buildDefs(scene);
  return [
    defs.length > 0 && ChartSvg.chartDefs.children(defs),
    scene.background &&
      ChartSvg.chartPath
        .key('bg')
        .prop('d', scene.background.path)
        .prop('fill', scene.background.pattern === 'dots' ? t.lineStrong : 'none')
        .prop('stroke', scene.background.pattern === 'grid' ? t.line : 'none')
        .prop('strokeWidth', 1)
        .prop('strokeOpacity', scene.background.opacity)
        .prop('fillOpacity', scene.background.opacity),
    scene.showGrid &&
      strokePath(
        'grid',
        scene.yTicks.map((tk) => `M0,${tk.y} H${scene.innerWidth}`).join(' '),
        t.line,
        1,
        [4, 4],
      ),
    scene.backdrop &&
      ChartSvg.chartPath
        .key('backdrop')
        .prop('d', scene.backdrop.path)
        .prop(
          'fill',
          scene.backdrop.style === 'radial'
            ? `url(#backdrop-${scene.backdrop.side})`
            : scene.backdrop.color,
        )
        .prop('fillOpacity', scene.backdrop.style === 'tint' ? scene.backdrop.opacity : 1),
    scene.band &&
      ChartSvg.chartPath
        .key('band-area')
        .prop('d', scene.band.areaPath)
        .prop('fill', 'url(#overlay-band)'),
    scene.band?.upperDash
      ? strokePath(
          'band-upper',
          scene.band.upperPath,
          scene.band.color,
          1.25,
          scene.band.upperDash,
        ).prop('strokeOpacity', 0.75)
      : null,
    ...renderSeriesShapes(scene),
    ...renderBrushAndHover(scene, hover, t),
  ];
}
