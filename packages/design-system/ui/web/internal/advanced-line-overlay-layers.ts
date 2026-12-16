import type {
  OverlayHover,
  OverlayScene,
} from '@repo/design-system/ui/advanced-line-overlay-scene';
import { advancedLineOverlay as styles } from '@repo/design-system/ui/styles/advanced-line-overlay';
import { overlayMotion } from '@repo/design-system/ui/web/internal/advanced-line-overlay.stylex';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export const OverlayChartMessage = UiSchema.TaggedEnum({
  Hovered: { index: Schema.Number },
  Step: { delta: Schema.Number },
  Edge: { end: Schema.Boolean },
});

type ChartH = Html.H<typeof OverlayChartMessage.Type>;
type StopList = ReadonlyArray<readonly [string, string, number]>;

function grad(h: ChartH, key: string, id: string, horiz: boolean, list: StopList) {
  return h.linearGradient
    .key(key)
    .attrs({ id, x1: '0%', x2: horiz ? '100%' : '0%', y1: '0%', y2: horiz ? '0%' : '100%' })
    .children(
      list.map(([offset, color, opacity]) =>
        h.stop
          .key(offset)
          .attr('offset', offset)
          .style({ stopColor: color, stopOpacity: String(opacity) }),
      ),
    );
}

function bandStopsFor(band: OverlayScene['band']): StopList {
  if (!band) {
    return [];
  }
  if (band.fadeEdges === 'right') {
    return [
      ['0%', band.color, band.fillOpacity],
      ['75%', band.color, band.fillOpacity],
      ['100%', band.color, 0],
    ];
  }
  const endOp = band.fillType === 'gradient' ? 0.04 : band.fillOpacity;
  return [
    ['0%', band.color, band.fillOpacity],
    ['100%', band.color, endOp],
  ];
}

function svgDefs(h: ChartH, scene: OverlayScene, id: string) {
  const { backdrop: b, band } = scene;
  const bandRight = band?.fadeEdges === 'right';
  const bandStops = bandStopsFor(band);
  return h.defs.children(
    scene.background?.fadeVertical &&
      grad(h, 'bg-fade', `${id}-bg-fade`, false, [
        ['0%', 'white', 0.15],
        ['35%', 'white', 1],
        ['65%', 'white', 1],
        ['100%', 'white', 0.15],
      ]),
    scene.background?.fadeVertical &&
      h.mask
        .key('bg-mask')
        .attr('id', `${id}-bg-mask`)
        .children(
          h.rect.attrs({
            x: '0',
            y: '0',
            width: String(scene.innerWidth),
            height: String(scene.innerHeight),
            fill: `url(#${id}-bg-fade)`,
          }),
        ),
    b?.style === 'radial' &&
      h.radialGradient
        .key('backdrop')
        .attrs({
          id: `${id}-backdrop`,
          cx: '50%',
          cy: b.side === 'above' ? '15%' : '85%',
          r: '75%',
        })
        .children(
          h.stop
            .key('0%')
            .attr('offset', '0%')
            .style({ stopColor: b.color, stopOpacity: String(b.opacity) }),
          h.stop.key('100%').attr('offset', '100%').style({ stopColor: b.color, stopOpacity: '0' }),
        ),
    band && grad(h, 'band-fill', `${id}-band`, bandRight, bandStops),
    ...scene.series.flatMap((s) => [
      scene.kind === 'area' &&
        grad(h, `area-${s.spec.key}`, `${id}-area-${s.spec.key}`, false, [
          ['0%', s.spec.color, 0.36],
          ['100%', s.spec.color, 0.02],
        ]),
      s.spec.strokeGradient &&
        grad(h, `stroke-${s.spec.key}`, `${id}-stroke-${s.spec.key}`, true, [
          ['0%', s.spec.strokeGradient[0], 1],
          ['100%', s.spec.strokeGradient[1], 1],
        ]),
      !s.spec.strokeGradient &&
        s.spec.fadeEdges &&
        grad(h, `fade-${s.spec.key}`, `${id}-stroke-${s.spec.key}`, true, [
          ['0%', s.spec.color, 0.15],
          ['12%', s.spec.color, 1],
          ['88%', s.spec.color, 1],
          ['100%', s.spec.color, 0.15],
        ]),
    ]),
  );
}

export function renderSvgPlot(
  h: ChartH,
  scene: OverlayScene,
  hover: OverlayHover | null,
  interactive: boolean,
  id: string,
) {
  const colW = scene.xs.length > 1 ? scene.innerWidth / (scene.xs.length - 1) : scene.innerWidth;
  return h.svg
    .class(stylex.props(overlayMotion.svg).className)
    .attrs({ 'aria-hidden': 'true', viewBox: `0 0 ${scene.width} ${scene.height}` })
    .children(
      svgDefs(h, scene, id),
      h.g
        .class(interactive ? stylex.props(overlayMotion.hit).className : undefined)
        .attr('transform', `translate(${scene.margin.left},${scene.margin.top})`)
        .on('pointerleave', OverlayChartMessage.Hovered({ index: -1 }))
        .children(
          scene.background &&
            h.path.key('background').attrs({
              d: scene.background.path,
              fill: scene.background.pattern === 'dots' ? 'var(--line-strong)' : 'none',
              stroke: scene.background.pattern === 'grid' ? 'var(--line)' : 'none',
              'stroke-width': '1',
              opacity: String(scene.background.opacity),
              mask: scene.background.fadeVertical ? `url(#${id}-bg-mask)` : undefined,
              'data-overlay-background': scene.background.pattern,
            }),
          scene.showGrid &&
            h.g.key('grid').children(
              scene.yTicks.map((tick) =>
                h.line.key(String(tick.value)).attrs({
                  x1: '0',
                  y1: String(tick.y),
                  x2: String(scene.innerWidth),
                  y2: String(tick.y),
                  stroke: 'var(--line)',
                  'stroke-width': '1',
                  'stroke-dasharray': '4,4',
                }),
              ),
            ),
          scene.backdrop &&
            h.path.key('backdrop').attrs({
              d: scene.backdrop.path,
              fill:
                scene.backdrop.style === 'radial' ? `url(#${id}-backdrop)` : scene.backdrop.color,
              'fill-opacity':
                scene.backdrop.style === 'tint' ? String(scene.backdrop.opacity) : undefined,
              'data-overlay-backdrop': scene.backdrop.side,
            }),
          scene.band &&
            h.g
              .key('band')
              .attrs({ 'data-overlay-band': scene.band.label })
              .children(
                h.path.attrs({ d: scene.band.areaPath, fill: `url(#${id}-band)` }),
                scene.band.upperDash &&
                  h.path.attrs({
                    d: scene.band.upperPath,
                    fill: 'none',
                    stroke: scene.band.color,
                    'stroke-width': '1.25',
                    'stroke-dasharray': scene.band.upperDash.join(','),
                    'stroke-opacity': '0.75',
                  }),
              ),
          ...scene.series.map((s) => {
            const stroke =
              s.spec.strokeGradient || s.spec.fadeEdges
                ? `url(#${id}-stroke-${s.spec.key})`
                : s.spec.color;
            const sw = String(s.spec.strokeWidth ?? (scene.kind === 'line' ? 2.25 : 2));
            return h.g.key(`series-${s.spec.key}`).children(
              scene.kind === 'area' &&
                h.path.attrs({ d: s.area, fill: `url(#${id}-area-${s.spec.key})` }),
              s.solidLine &&
                h.path.attrs({
                  d: s.solidLine,
                  fill: 'none',
                  stroke,
                  'stroke-width': sw,
                  'stroke-linecap': 'round',
                }),
              s.dashedLine &&
                h.path.attrs({
                  d: s.dashedLine,
                  fill: 'none',
                  stroke,
                  'stroke-width': sw,
                  'stroke-linecap': 'round',
                  'stroke-dasharray': (s.spec.dashArray ?? [5, 5]).join(','),
                  'data-dashed-tail': s.spec.key,
                }),
            );
          }),
          scene.brush &&
            h.g
              .key('brush')
              .attrs({ 'data-brush-pattern': scene.brush.pattern })
              .children(
                h.rect.attrs({
                  x: String(scene.brush.x0),
                  y: '0',
                  width: String(scene.brush.width),
                  height: String(scene.innerHeight),
                  fill: scene.brush.color,
                  'fill-opacity': String(scene.brush.opacity),
                }),
                scene.brush.hatchPath &&
                  h.path.attrs({
                    d: scene.brush.hatchPath,
                    fill: 'none',
                    stroke: scene.brush.color,
                    'stroke-width': '1',
                    'stroke-opacity': '0.55',
                  }),
                h.line.attrs({
                  x1: String(scene.brush.x0),
                  y1: '0',
                  x2: String(scene.brush.x0),
                  y2: String(scene.innerHeight),
                  stroke: scene.brush.color,
                  'stroke-width': '2',
                }),
                h.line.attrs({
                  x1: String(scene.brush.x1),
                  y1: '0',
                  x2: String(scene.brush.x1),
                  y2: String(scene.innerHeight),
                  stroke: scene.brush.color,
                  'stroke-width': '2',
                }),
              ),
          hover &&
            h.g.key('hover-overlay').children(
              h.line.attrs({
                x1: String(hover.x),
                y1: '0',
                x2: String(hover.x),
                y2: String(scene.innerHeight),
                stroke: 'var(--fg)',
                'stroke-opacity': '0.35',
                'stroke-width': '1',
              }),
              ...hover.dots.map((dot) =>
                h.circle.key(dot.key).attrs({
                  cx: String(hover.x),
                  cy: String(dot.y),
                  r: '4.5',
                  fill: dot.color,
                  stroke: 'var(--bg)',
                  'stroke-width': '2',
                }),
              ),
            ),
          interactive &&
            h.g.key('hits').children(
              scene.xs.map((x, index) =>
                h.rect
                  .key(`col-${index}`)
                  .attrs({
                    x: String(Math.max(0, x - colW / 2)),
                    y: '0',
                    width: String(colW),
                    height: String(scene.innerHeight),
                    fill: 'transparent',
                    'data-row': String(index),
                  })
                  .on('pointerenter', OverlayChartMessage.Hovered({ index }))
                  .on('pointerdown', OverlayChartMessage.Hovered({ index })),
              ),
            ),
        ),
    );
}

export function tooltipLayer(h: ChartH, scene: OverlayScene, hover: OverlayHover) {
  const onLeft = hover.x > scene.innerWidth * 0.58;
  const xPct = ((hover.x + scene.margin.left) / scene.width) * 100;
  return h.div
    .key('tooltip')
    .class(stylex.props(styles.tooltipBox).className)
    .style(
      onLeft
        ? { right: `${Math.max(4, 100 - xPct + 2)}%` }
        : { left: `${Math.min(62, xPct + 2)}%` },
    )
    .children(
      h.div.class(stylex.props(styles.tooltipHeader).className).children(hover.title),
      hover.rows.map((row) =>
        h.div
          .key(row.key)
          .class(stylex.props(styles.tooltipRow).className)
          .children(
            h.div
              .class(stylex.props(styles.tooltipName).className)
              .children(
                h.span
                  .class(stylex.props(styles.tooltipDot).className)
                  .style({ backgroundColor: row.color }),
                h.span.class(stylex.props(styles.tooltipLabel).className).children(row.label),
              ),
            h.span.class(stylex.props(styles.tooltipValue).className).children(row.value),
          ),
      ),
    );
}
