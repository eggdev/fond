import type { LegendIcon, MiniScene, Paint } from '@repo/design-system/ui/chart-chrome-options';
import * as ShadcnChartShowcaseScene from '@repo/design-system/ui/shadcn-chart-showcase-scene';
import { chartsChrome as styles } from '@repo/design-system/ui/styles/charts-chrome';
import { chromeMotion as motion } from '@repo/design-system/ui/web/internal/charts-chrome.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

type Style = false | null | undefined | stylex.StyleXStyles;
const cx = (...styleList: ReadonlyArray<Style>) => stylex.props(...styleList).className;

/** A paint as CSS: a theme role reads its variable and a series color stays a hex. */
function chartPaint(paint: Paint) {
  if (paint === 'none' || paint.startsWith('#')) {
    return paint;
  }
  return `var(--${paint.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`)})`;
}

const percent = (value: number, total: number) => `${(value / total) * 100}%`;

export type MiniChartOptions<M> = {
  readonly scene: MiniScene;
  /** The inspected row, or -1. */
  readonly hovered?: number;
  /** The message for a row a pointer, a touch or the arrow keys reach. A chart without it is not interactive. */
  readonly inspect?: (index: number) => M;
  readonly clear?: () => M;
  /** What a screen reader hears when the inspected row changes. */
  readonly announce?: string;
  /** Layers over the chart, such as a tooltip. */
  readonly overlay?: View.Children<M, never>;
};

/** The next row for a key, or null for a key that does not move. */
function nextRow(key: string, at: number, count: number) {
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return count - 1;
  }
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    return Math.min(count - 1, at + 1);
  }
  if (key === 'ArrowLeft' || key === 'ArrowUp') {
    return Math.max(0, at < 0 ? 0 : at - 1);
  }
  return null;
}

function drawn<M>(h: Html.H<M>, scene: MiniScene) {
  return h.svg
    .class(cx(motion.svg))
    .attrs({
      viewBox: `0 0 ${scene.width} ${scene.height}`,
      'aria-hidden': 'true',
    })
    .children(
      scene.paths.map((shape) =>
        h.path
          .key(shape.key)
          .class(cx(motion.dim))
          .attrs({
            d: shape.d,
            fill: chartPaint(shape.fill),
            'fill-opacity': String(shape.fillOpacity),
            stroke: chartPaint(shape.stroke),
            'stroke-width': String(shape.strokeWidth),
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            'stroke-dasharray': shape.dash ? '4 4' : 'none',
            opacity: String(shape.opacity),
          }),
      ),
      scene.texts.map((label) =>
        h.svgText
          .key(label.key)
          .attrs({
            x: String(label.x),
            y: String(label.y),
            fill: chartPaint(label.paint),
            'text-anchor': label.anchor,
            'dominant-baseline': 'central',
            'font-size': '12',
            ...(label.angle === 0
              ? {}
              : { transform: `rotate(${label.angle} ${label.x} ${label.y})` }),
          })
          .children(label.text),
      ),
    );
}

/**
 * A mini chart: its SVG over the page, one hit area per row, and, when it can inspect rows, a group a
 * keyboard reaches with the arrow keys, Home, End and Escape, and a live region for a screen reader.
 */
export function miniChart<M>(h: Html.H<M>, options: MiniChartOptions<M>) {
  const { scene, inspect, clear } = options;
  const at = options.hovered ?? -1;
  const interactive = inspect !== undefined && clear !== undefined;
  const hint = interactive ? 'Use the arrow keys to inspect each point.' : '';
  const description = [scene.desc, hint].filter((part) => part !== '').join(' ');
  const describedBy = h.id(`${scene.id}-desc`);
  const frame = h.div
    .key(scene.id)
    .class(cx(styles.chart, motion.frame))
    .attrs({
      role: 'group',
      'aria-label': scene.title,
      ...(description === '' ? {} : { 'aria-describedby': describedBy }),
      ...(interactive ? { tabindex: '0' } : {}),
    });
  const wired =
    interactive && inspect !== undefined && clear !== undefined
      ? frame
          .on('pointerleave', clear())
          .on('focus', () => (at < 0 ? inspect(0) : undefined))
          .on('blur', clear())
          .on('keydown', (event) => {
            if (event.key === 'Escape') {
              return clear();
            }
            const next = nextRow(event.key, at, scene.columns.length);
            return next === null ? undefined : inspect(next);
          })
      : frame;
  return wired.children(
    description !== '' &&
      h.span.key('desc').class(cx(motion.hidden)).attrs({ id: describedBy }).children(description),
    drawn(h, scene),
    scene.columns.map((column) => {
      const cell = h.div
        .key(`column-${column.index}`)
        .class(cx(styles.column, interactive && motion.hit))
        .attrs({ 'aria-hidden': 'true', 'data-column': String(column.index) })
        .style({
          left: percent(column.x, scene.width),
          top: percent(column.y, scene.height),
          width: percent(column.width, scene.width),
          height: percent(column.height, scene.height),
        });
      return inspect === undefined
        ? cell
        : cell.on('pointerenter', inspect(column.index)).on('pointerdown', inspect(column.index));
    }),
    h.span
      .key('live')
      .class(cx(motion.hidden))
      .attrs({ 'aria-live': 'polite', 'aria-atomic': 'true' })
      .children(options.announce ?? ''),
    ...(options.overlay ?? []),
  );
}

/** A legend icon: its outline on a 32 point square, in the color of its series. */
export function legendGlyph<M>(h: Html.H<M>, icon: LegendIcon, color: string) {
  return h.svg
    .class(cx(styles.legendIcon))
    .attrs({
      viewBox: `0 0 ${ShadcnChartShowcaseScene.legendIconSize} ${ShadcnChartShowcaseScene.legendIconSize}`,
      'aria-hidden': 'true',
    })
    .children(h.path.attrs({ d: ShadcnChartShowcaseScene.legendIconPaths[icon], fill: color }));
}
