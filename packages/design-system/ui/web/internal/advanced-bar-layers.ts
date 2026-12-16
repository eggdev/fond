import type { AdvancedBarMessage } from '@repo/design-system/ui/advanced-bar-options';
import * as UiAdvancedBarScene from '@repo/design-system/ui/advanced-bar-scene';
import type { AdvancedBarScene } from '@repo/design-system/ui/advanced-bar-scene';
import { barMotion } from '@repo/design-system/ui/web/internal/advanced-bar-chart.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type Msg = typeof AdvancedBarMessage.Type;
type H = Html.H<Msg>;

export function defsLayer(h: H, scene: AdvancedBarScene, id: string) {
  return h.defs.children(
    scene.weekendStyle === 'stripes' &&
      h.pattern
        .attrs({
          id: `${id}-wk`,
          width: '8',
          height: '8',
          patternUnits: 'userSpaceOnUse',
          patternTransform: 'rotate(45)',
        })
        .children(
          h.line.attrs({
            x1: '0',
            y1: '0',
            x2: '0',
            y2: '8',
            stroke: 'var(--line-strong)',
            'stroke-opacity': '0.35',
            'stroke-width': '2',
          }),
        ),
    ...scene.series
      .filter((s) => s.gradientStops.length > 0)
      .map((s) =>
        h.linearGradient
          .key(`grad-${s.key}`)
          .attrs({ id: `${id}-series-${s.key}`, x1: '0%', y1: '100%', x2: '0%', y2: '0%' })
          .children(
            s.gradientStops.map((stop) =>
              h.stop
                .key(String(stop.offset))
                .attr('offset', `${Math.round(stop.offset * 100)}%`)
                .style({ stopColor: stop.color }),
            ),
          ),
      ),
    ...scene.trendLines
      .filter((tl) => tl.gradientEnd !== null)
      .map((tl) =>
        h.linearGradient
          .key(`tl-${tl.key}`)
          .attrs({ id: `${id}-${tl.key}`, x1: '0%', y1: '0%', x2: '100%', y2: '0%' })
          .children(
            h.stop.key('0').attr('offset', '0%').style({ stopColor: tl.color }),
            h.stop
              .key('1')
              .attr('offset', '100%')
              .style({ stopColor: tl.gradientEnd ?? tl.color }),
          ),
      ),
    scene.pulseBar &&
      h.linearGradient
        .attrs({ id: `${id}-pulse`, x1: '0%', y1: '0%', x2: '0%', y2: '100%' })
        .children(
          h.stop.key('0').attr('offset', '0%').style({ stopColor: '#ffffff', stopOpacity: '0' }),
          h.stop
            .key('50')
            .attr('offset', '50%')
            .style({ stopColor: '#ffffff', stopOpacity: '0.85' }),
          h.stop
            .key('100')
            .attr('offset', '100%')
            .style({ stopColor: '#ffffff', stopOpacity: '0' }),
        ),
  );
}

export function barsLayer(
  h: H,
  scene: AdvancedBarScene,
  hovered: number,
  legendHovered: number | null,
  id: string,
  reveal: string,
) {
  if (scene.status === 'loading') {
    return scene.skeletonBars.map((sk) =>
      h.rect
        .key(sk.key)
        .class(stylex.props(barMotion.skeletonBar).className)
        .attrs({
          x: String(sk.x),
          y: String(sk.y),
          width: String(sk.width),
          height: String(sk.height),
          rx: '4',
          fill: scene.loadingFill,
          'data-skeleton': 'true',
        }),
    );
  }
  return [
    ...scene.squareTracks.map((sq) =>
      h.rect.key(sq.key).attrs({
        x: String(sq.x),
        y: String(sq.y),
        width: String(sq.size),
        height: String(sq.size),
        rx: '2',
        fill: 'var(--line)',
        'fill-opacity': '0.35',
      }),
    ),
    ...scene.bars.map((bar) => {
      const opacity = UiAdvancedBarScene.advancedBarOpacity(
        bar.seriesIndex,
        bar.categoryIndex,
        hovered,
        legendHovered,
      );
      const fill =
        bar.gradientStops.length > 0
          ? `url(#${id}-series-${scene.series[bar.seriesIndex]?.key})`
          : bar.color;
      if (bar.squareCells) {
        return h.g
          .key(`${bar.key}-${reveal}`)
          .class(stylex.props(barMotion.bar).className)
          .attrs({ opacity: String(opacity), 'data-series': String(bar.seriesIndex) })
          .children(
            bar.squareCells.map((cell, ci) =>
              h.rect.key(`${bar.key}-sq-${ci}`).attrs({
                x: String(cell.x),
                y: String(cell.y),
                width: String(cell.size),
                height: String(cell.size),
                rx: '2',
                fill,
              }),
            ),
          );
      }
      return h.g
        .key(`${bar.key}-${reveal}`)
        .class(stylex.props(barMotion.bar).className)
        .attrs({ opacity: String(opacity), 'data-series': String(bar.seriesIndex) })
        .children(
          bar.depth &&
            scene.depthShadow > 0 &&
            h.path.attrs({
              d: bar.depth.shadowPath,
              fill: '#000000',
              'fill-opacity': String(scene.depthShadow),
            }),
          bar.depth &&
            h.path.attrs({ d: bar.depth.sidePath, fill: bar.color, 'fill-opacity': '0.62' }),
          bar.depth &&
            h.path.attrs({ d: bar.depth.lidPath, fill: bar.color, 'fill-opacity': '0.82' }),
          h.rect.attrs({
            x: String(bar.x),
            y: String(bar.y),
            width: String(bar.width),
            height: String(bar.height),
            rx: String(bar.radius),
            fill,
          }),
          bar.depth &&
            h.rect.attrs({
              x: String(bar.x),
              y: String(bar.depth.topGlassY),
              width: String(bar.width),
              height: String(bar.depth.topGlassHeight),
              rx: String(bar.radius),
              fill: '#ffffff',
              'fill-opacity': '0.2',
            }),
        );
    }),
    scene.pulseBar &&
      h.rect
        .key(`pulse-${scene.pulsePaused ? 'paused' : 'running'}`)
        .class(
          stylex.props(scene.pulsePaused ? barMotion.pulsePaused : barMotion.pulseRunning)
            .className,
        )
        .attrs({
          x: String(scene.pulseBar.x),
          y: String(scene.pulseBar.y),
          width: String(scene.pulseBar.width),
          height: String(scene.pulseBar.height),
          rx: String(scene.pulseBar.radius),
          fill: `url(#${id}-pulse)`,
          'data-pulse': scene.pulsePaused ? 'paused' : 'running',
        }),
  ];
}

export function annotationsLayer(h: H, scene: AdvancedBarScene, id: string) {
  return [
    ...scene.weekends.map((wk) =>
      h.rect.key(wk.key).attrs({
        x: String(wk.x),
        y: String(wk.y),
        width: String(wk.width),
        height: String(wk.height),
        fill: scene.weekendStyle === 'stripes' ? `url(#${id}-wk)` : 'var(--line)',
        'fill-opacity': scene.weekendStyle === 'stripes' ? '1' : '0.3',
      }),
    ),
    ...scene.referenceAreas.map((area) =>
      h.rect.key(area.key).attrs({
        x: String(area.x),
        y: String(area.y),
        width: String(area.width),
        height: String(area.height),
        fill: area.color,
        'fill-opacity': '0.14',
        stroke: area.color,
        'stroke-opacity': '0.4',
        'stroke-dasharray': '3,3',
      }),
    ),
    ...scene.trendLines.map((tl) =>
      h.line.key(tl.key).attrs({
        x1: String(tl.x1),
        y1: String(tl.y1),
        x2: String(tl.x2),
        y2: String(tl.y2),
        stroke: tl.gradientEnd ? `url(#${id}-${tl.key})` : tl.color,
        'stroke-width': '2',
        'stroke-dasharray': '5,4',
      }),
    ),
    ...scene.deadlines.map((dl) =>
      h.line.key(dl.key).attrs({
        x1: String(dl.x1),
        y1: String(dl.y1),
        x2: String(dl.x2),
        y2: String(dl.y2),
        stroke: dl.color,
        'stroke-width': '1.5',
        'stroke-dasharray': '4,3',
      }),
    ),
  ];
}
