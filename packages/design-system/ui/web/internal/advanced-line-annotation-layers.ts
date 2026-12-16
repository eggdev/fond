import type {
  AdvancedLineAnnotationOptions,
  PatternSwatchItem,
} from '@repo/design-system/ui/advanced-line-annotation-options';
import type {
  AnnotationHover,
  AnnotationScene,
} from '@repo/design-system/ui/advanced-line-annotation-scene';
import { annotationMotion } from '@repo/design-system/ui/web/internal/advanced-line-annotation.stylex';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export const AnnotationChartMessage = UiSchema.TaggedEnum({
  Hovered: { index: Schema.Number },
  Step: { delta: Schema.Number },
  Edge: { end: Schema.Boolean },
});

type H = Html.H<typeof AnnotationChartMessage.Type>;

function patternSpec(kind: PatternSwatchItem['kind']) {
  if (kind === 'waves') {
    return { size: '12', d: 'M0,6 q3,-4 6,0 t6,0' };
  }
  if (kind === 'hexagons') {
    return { size: '14', d: 'M3,7 L5,3.5 L9,3.5 L11,7 L9,10.5 L5,10.5 Z' };
  }
  if (kind === 'path') {
    return { size: '10', d: 'M0,0 L10,10 M10,0 L0,10' };
  }
  return { size: '8', d: 'M0,8 L8,0' };
}

export function renderPatternDef<M>(h: Html.H<M>, item: PatternSwatchItem) {
  if (item.kind === 'circles') {
    return h.pattern
      .key(item.id)
      .attrs({ id: item.id, width: '10', height: '10', patternUnits: 'userSpaceOnUse' })
      .children(h.circle.attrs({ cx: '5', cy: '5', r: '2', fill: item.color }));
  }
  const spec = patternSpec(item.kind);
  return h.pattern
    .key(item.id)
    .attrs({ id: item.id, width: spec.size, height: spec.size, patternUnits: 'userSpaceOnUse' })
    .children(h.path.attrs({ d: spec.d, fill: 'none', stroke: item.color, 'stroke-width': '1' }));
}

function renderDefs(h: H, scene: AnnotationScene, id: string) {
  const refPats = scene.referenceAreas
    .filter((a) => a.pattern === 'diagonal')
    .map((a) =>
      renderPatternDef(h, { id: `${id}-${a.key}-pat`, label: '', kind: 'lines', color: a.color }),
    );
  const seriesPats = scene.series
    .filter((s) => s.patternFill)
    .map((s) =>
      renderPatternDef(h, { id: `${id}-${s.key}-pat`, label: '', kind: 'lines', color: s.color }),
    );
  const trendGrads = scene.trendLines.flatMap((tl) =>
    tl.gradientEnd
      ? [
          h.linearGradient
            .key(`${tl.key}-grad`)
            .attrs({ id: `${id}-${tl.key}-grad`, x1: '0%', x2: '100%', y1: '0%', y2: '0%' })
            .children(
              h.stop.key('0').attr('offset', '0%').style({ stopColor: tl.color }),
              h.stop.key('1').attr('offset', '100%').style({ stopColor: tl.gradientEnd }),
            ),
        ]
      : [],
  );
  const segGrad = scene.segment
    ? [
        h.linearGradient
          .key('seg-to')
          .attrs({ id: `${id}-seg-to`, x1: '0%', x2: '0%', y1: '0%', y2: '100%' })
          .children(
            h.stop
              .key('0')
              .attr('offset', '0%')
              .style({ stopColor: scene.segment.color, stopOpacity: '1' }),
            h.stop
              .key('1')
              .attr('offset', '100%')
              .style({ stopColor: scene.segment.color, stopOpacity: '0.15' }),
          ),
      ]
    : [];
  const hasDefs = refPats.length + seriesPats.length + trendGrads.length + segGrad.length > 0;
  return hasDefs ? h.defs.children(...refPats, ...seriesPats, ...trendGrads, ...segGrad) : null;
}

export function renderPlotSvg(
  h: H,
  props: AdvancedLineAnnotationOptions,
  scene: AnnotationScene,
  hover: AnnotationHover | null,
  id: string,
) {
  const ih = String(scene.innerHeight);
  const iw = String(scene.innerWidth);
  const vline = (
    key: string,
    x: number,
    stroke: string,
    width: string,
    dash?: string,
    op?: string,
  ) =>
    h.line.key(key).attrs({
      x1: String(x),
      y1: '0',
      x2: String(x),
      y2: ih,
      stroke,
      'stroke-width': width,
      'stroke-dasharray': dash,
      'stroke-opacity': op,
    });
  return h.svg
    .class(stylex.props(annotationMotion.svg).className)
    .attrs({ viewBox: `0 0 ${scene.width} ${scene.height}`, 'aria-hidden': 'true' })
    .children(
      renderDefs(h, scene, id),
      h.g
        .attr('transform', `translate(${scene.margin.left},${scene.margin.top})`)
        .on('pointerleave', AnnotationChartMessage.Hovered({ index: -1 }))
        .children(
          ...(props.showGrid === false
            ? []
            : scene.yTicks.map((t) =>
                h.line.key(`g-${t.value}`).attrs({
                  x1: '0',
                  y1: String(t.y),
                  x2: iw,
                  y2: String(t.y),
                  stroke: 'var(--line)',
                  'stroke-width': '1',
                  'stroke-dasharray': '4,4',
                }),
              )),
          ...scene.highlightYs.map((hy) =>
            h.line.key(`hy-${hy.value}`).attrs({
              x1: '0',
              y1: String(hy.y),
              x2: iw,
              y2: String(hy.y),
              stroke: 'var(--line-strong)',
              'stroke-width': '1.5',
            }),
          ),
          ...scene.weekendBands.map((wk) =>
            h.rect.key(wk.key).attrs({
              x: String(wk.x),
              y: '0',
              width: String(wk.width),
              height: ih,
              fill: wk.color,
              'fill-opacity': wk.fillType === 'solid' ? '0.16' : '0.09',
            }),
          ),
          ...scene.referenceAreas.flatMap((ra) => [
            h.rect.key(`${ra.key}-box`).attrs({
              x: '0',
              y: String(ra.yTop),
              width: iw,
              height: String(ra.height),
              fill: ra.pattern === 'diagonal' ? `url(#${id}-${ra.key}-pat)` : ra.color,
              'fill-opacity': ra.pattern === 'diagonal' ? '0.55' : '0.14',
              stroke: ra.color,
              'stroke-opacity': '0.45',
              'stroke-width': '1',
            }),
            ...(ra.showMarkers
              ? ra.labels.map((lbl, idx) =>
                  h.circle
                    .key(`${ra.key}-m-${idx}`)
                    .attrs({ cx: '0', cy: String(lbl.y), r: '3', fill: ra.color }),
                )
              : []),
          ]),
          ...(scene.segment
            ? [
                h.rect.key('seg-bg').attrs({
                  x: String(scene.segment.x1),
                  y: '0',
                  width: String(Math.max(1, scene.segment.x2 - scene.segment.x1)),
                  height: ih,
                  fill: scene.segment.color,
                  'fill-opacity': '0.12',
                }),
                vline('seg-from', scene.segment.x1, scene.segment.color, '1.5'),
                h.rect.key('seg-to').attrs({
                  x: String(scene.segment.x2 - 1),
                  y: '0',
                  width: '2',
                  height: ih,
                  fill: `url(#${id}-seg-to)`,
                }),
              ]
            : []),
          ...scene.deadlines.flatMap((dl) => [
            ...(dl.x2 === null
              ? []
              : [
                  h.rect.key(`${dl.key}-win`).attrs({
                    x: String(Math.min(dl.x1, dl.x2)),
                    y: '0',
                    width: String(Math.max(2, Math.abs(dl.x2 - dl.x1))),
                    height: ih,
                    fill: dl.color,
                    'fill-opacity': dl.fillType === 'gradient' ? '0.14' : '0.1',
                  }),
                  vline(`${dl.key}-l2`, dl.x2, dl.color, '1.5', dl.dashed ? '4,4' : undefined),
                ]),
            vline(`${dl.key}-l1`, dl.x1, dl.color, '1.5', dl.dashed ? '4,4' : undefined),
          ]),
          ...scene.milestones.map((ms) =>
            h.line.key(`${ms.key}-drop`).attrs({
              x1: String(ms.x),
              y1: '-14',
              x2: String(ms.x),
              y2: ih,
              stroke: ms.items[0]?.color ?? 'var(--line-strong)',
              'stroke-width': '1',
              'stroke-dasharray': '3,3',
              'stroke-opacity': '0.65',
            }),
          ),
          ...(scene.profitLoss
            ? [
                h.path.key('pl-profit').attrs({
                  d: scene.profitLoss.profitPath,
                  fill: 'none',
                  stroke: scene.profitLoss.profitColor,
                  'stroke-width': '2.5',
                  'stroke-linecap': 'round',
                  opacity: scene.profitLoss.highlightSide === 'loss' ? '0.25' : '1',
                }),
                h.path.key('pl-loss').attrs({
                  d: scene.profitLoss.lossPath,
                  fill: 'none',
                  stroke: scene.profitLoss.lossColor,
                  'stroke-width': '2.5',
                  'stroke-linecap': 'round',
                  opacity: scene.profitLoss.highlightSide === 'profit' ? '0.25' : '1',
                }),
              ]
            : scene.series.flatMap((s) => [
                ...(s.kind === 'area'
                  ? [
                      h.path.key(`${s.key}-area`).attrs({
                        d: s.area,
                        fill: s.patternFill ? `url(#${id}-${s.key}-pat)` : s.color,
                        'fill-opacity': s.patternFill ? '0.85' : String(s.fillOpacity),
                      }),
                    ]
                  : []),
                h.path.key(`${s.key}-line`).attrs({
                  d: s.line,
                  fill: 'none',
                  stroke: s.color,
                  'stroke-width': '2',
                  'stroke-linecap': 'round',
                }),
                ...(s.showMarkers
                  ? s.points.map((pt, idx) =>
                      h.circle.key(`${s.key}-pt-${idx}`).attrs({
                        cx: String(pt.x),
                        cy: String(pt.y),
                        r: String(s.markerRadius),
                        fill: s.markerStrokeWidth > 0 ? 'var(--bg)' : s.color,
                        stroke: s.color,
                        'stroke-width': String(s.markerStrokeWidth),
                      }),
                    )
                  : []),
              ])),
          ...(scene.projection
            ? [
                h.path.key('proj-line').attrs({
                  d: scene.projection.line,
                  fill: 'none',
                  stroke: scene.projection.color,
                  'stroke-width': '2',
                  'stroke-dasharray': scene.projection.dashed ? '4,4' : undefined,
                  'stroke-linecap': 'round',
                }),
                h.circle.key('proj-end').attrs({
                  cx: String(scene.projection.endPoint.x),
                  cy: String(scene.projection.endPoint.y),
                  r: '4.5',
                  fill: scene.projection.endMarkerColor,
                  stroke: 'var(--bg)',
                  'stroke-width': '1.5',
                }),
              ]
            : []),
          ...scene.trendLines.map((tl) =>
            h.line.key(tl.key).attrs({
              x1: String(tl.x1),
              y1: String(tl.y1),
              x2: String(tl.x2),
              y2: String(tl.y2),
              stroke: tl.gradientEnd ? `url(#${id}-${tl.key}-grad)` : tl.color,
              'stroke-width': String(tl.strokeWidth),
              'stroke-dasharray': tl.dashed ? '6,4' : undefined,
              'stroke-opacity': '0.9',
            }),
          ),
          ...(hover
            ? [
                vline('crosshair', hover.x, 'var(--fg)', '1', undefined, '0.35'),
                ...hover.items.map((item) =>
                  h.circle.key(`hdot-${item.key}`).attrs({
                    cx: String(hover.x),
                    cy: String(item.y),
                    r: '4.5',
                    fill: item.color,
                    stroke: 'var(--bg)',
                    'stroke-width': '1.5',
                  }),
                ),
              ]
            : []),
          ...scene.columns.map((col) =>
            h.rect
              .key(`col-${col.index}`)
              .attrs({
                x: String(col.x),
                y: '0',
                width: String(col.width),
                height: ih,
                fill: 'transparent',
                'data-row': String(col.index),
              })
              .on('pointerenter', AnnotationChartMessage.Hovered({ index: col.index }))
              .on('pointerdown', AnnotationChartMessage.Hovered({ index: col.index })),
          ),
        ),
    );
}
