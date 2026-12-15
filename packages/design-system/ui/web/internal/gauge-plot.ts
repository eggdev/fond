import * as ChartPalette from '@repo/design-system/ui/chart-palette';
import { gaugeGeometry } from '@repo/design-system/ui/gauge-chart';
import type { GaugeOptions } from '@repo/design-system/ui/gauge-options';
import * as GaugeEnter from '@repo/design-system/ui/web/internal/gauge-enter';
import { gauge } from '@repo/design-system/ui/web/internal/gauge-styles';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type Scene = ReturnType<typeof gaugeGeometry>;
type Size = { readonly width: number; readonly height: number };

/** The notches: a track of them, and the lit ones over it, each springing in after its delay. */
function notchSvg<M>(h: Html.H<M>, scene: Scene, options: GaugeOptions) {
  const gradientId = h.id('gauge-gradient', options.key ?? '');
  const notch = stylex.props(gauge.notch).className;
  return h.svg
    .class(stylex.props(gauge.svg).className)
    .attrs({
      viewBox: `0 0 ${scene.width} ${scene.height}`,
      width: String(scene.width),
      height: String(scene.height),
      role: 'img',
      'aria-label': `${scene.label}: ${scene.display}`,
    })
    .children(
      scene.themeGradient &&
        h.defs.children(
          h.linearGradient
            .attrs({ id: gradientId, x1: '0%', x2: '100%', y1: '0%', y2: '0%' })
            .children(
              h.stop.attrs({ offset: '0%', 'stop-color': ChartPalette.scale[2] }),
              h.stop.attrs({ offset: '100%', 'stop-color': ChartPalette.scale[0] }),
            ),
        ),
      scene.notches.map((n) => {
        let fill = 'var(--line)';
        if (scene.linear) {
          fill = scene.themeGradient ? ChartPalette.scale[2] : 'var(--press)';
        }
        return h.path
          .key(`background-${n.index}`)
          .class(notch)
          .style(GaugeEnter.notchHidden)
          .onMount(GaugeEnter.enterNotch({ delay: n.delay }))
          .attrs({
            d: n.d,
            fill: n.background ?? fill,
            'fill-opacity': String(options.inactiveFillOpacity ?? 0.8),
          });
      }),
      scene.notches
        .filter((n) => n.active)
        .map((n) =>
          h.path
            .key(`active-${n.index}`)
            .class(notch)
            .style(GaugeEnter.notchHidden)
            .onMount(GaugeEnter.enterNotch({ delay: n.activeDelay }))
            .attrs({
              d: n.d,
              fill: scene.themeGradient ? `url(#${gradientId})` : n.color,
              'fill-opacity': String(options.activeFillOpacity ?? 1),
            }),
        ),
    );
}

/** The value and its name, in a box that scales their type to its own width. */
function stat<M>(h: Html.H<M>, scene: Scene, arc: boolean, align: 'start' | 'center' | 'end') {
  const byAlign = { start: 'statStart', center: 'statMiddle', end: 'statEnd' } as const;
  const alignment = gauge[arc ? 'statCenter' : byAlign[align]];
  return h.div
    .class(stylex.props(gauge.stat, alignment).className)
    .children(
      h.div
        .class(stylex.props(gauge.value, arc && gauge.valueArc).className)
        .children(scene.display),
      h.div.class(stylex.props(gauge.label, arc && gauge.labelArc).className).children(scene.label),
    );
}

function arcBody<M>(h: Html.H<M>, options: GaugeOptions, { width, height }: Size) {
  const scene = gaugeGeometry({ ...options, width, height });
  const hasStat = options.centerValue !== undefined && options.centerValue !== null;
  return h.div
    .class(stylex.props(gauge.plot).className)
    .style({ height: `${height}px`, width: `${width}px` })
    .children(
      notchSvg(h, scene, options),
      hasStat &&
        h.div
          .key('center')
          .class(stylex.props(gauge.center).className)
          .style({ paddingTop: `${scene.center.offset}px` })
          .children(
            stat(h, scene, true, 'center').style({
              width: `${scene.center.size}px`,
              height: `${scene.center.size}px`,
            }),
          ),
    );
}

const cross = { start: gauge.crossStart, center: gauge.crossCenter, end: gauge.crossEnd };
const main = { start: gauge.mainStart, center: gauge.mainCenter, end: gauge.mainEnd };
const self = { start: gauge.selfStart, center: gauge.selfCenter, end: gauge.selfEnd };

function linearBody<M>(h: Html.H<M>, options: GaugeOptions, { width, height }: Size) {
  const scene = gaugeGeometry({ ...options, width, height });
  const align = options.labelAlign ?? 'start';
  const placement = options.labelPlacement ?? 'top';
  const track = h.div
    .class(stylex.props(gauge.plot).className)
    .style({ height: `${height}px`, width: `${width}px` })
    .children(notchSvg(h, scene, options));
  if (options.centerValue === undefined || options.centerValue === null) {
    return h.div.class(stylex.props(gauge.full).className).children(track);
  }
  const label = stat(h, scene, false, align);
  if (placement === 'top' || placement === 'bottom') {
    const labelBox = h.div.key('label').class(stylex.props(self[align]).className).children(label);
    const trackBox = h.div.key('track').class(stylex.props(gauge.full).className).children(track);
    const stack = h.div.class(stylex.props(gauge.stack, cross[align]).className);
    return placement === 'top'
      ? stack.children(labelBox, trackBox)
      : stack.children(trackBox, labelBox);
  }
  const labelBox = h.div
    .key('label')
    .class(stylex.props(gauge.shrinkNone).className)
    .children(label);
  const trackBox = h.div.key('track').class(stylex.props(gauge.grow).className).children(track);
  const row = h.div.class(stylex.props(gauge.row, main[align]).className);
  return placement === 'left' ? row.children(labelBox, trackBox) : row.children(trackBox, labelBox);
}

/** The chart inside its box, at a size the box already has. */
export function gaugeBody<M>(h: Html.H<M>, options: GaugeOptions, size: Size) {
  return options.orientation === 'linear'
    ? linearBody(h, options, size)
    : arcBody(h, options, size);
}
