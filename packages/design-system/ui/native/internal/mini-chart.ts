import type * as Native from '@effect/ui-native/Native';
import type {
  LegendIcon,
  MiniScene,
  MiniText,
  Paint,
} from '@repo/design-system/ui/chart-chrome-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { chartsChrome } from '@repo/design-system/ui/native/styles/charts-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as ShadcnChartShowcaseScene from '@repo/design-system/ui/shadcn-chart-showcase-scene';

type Children<M> = ReadonlyArray<Native.ViewElement<M, never, Native.ViewEvents, 'view'>>;

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
/** Fabric's round line cap. */
const roundCap = 1;
/** A rotated label's box: wide enough for any label, and as tall as a line. */
const turnedWidth = 240;
const turnedHeight = 16;
const align = { start: 'left', middle: 'center', end: 'right' } as const;

const isHex = (paint: Paint): paint is `#${string}` => paint.startsWith('#');

/** A paint as a native color: a theme role reads the palette and a series color stays a hex. */
function nativePaint(t: NativePalette, paint: Paint) {
  if (paint === 'none' || isHex(paint)) {
    return paint;
  }
  const roles = {
    line: t.line,
    lineStrong: t.lineStrong,
    fg: t.fg,
    fgMuted: t.fgMuted,
    hover: t.hover,
    surface: t.surface,
  };
  return roles[paint];
}

const percent = (value: number, total: number) => `${(value / total) * 100}%` as const;

export type MiniChartOptions<M> = {
  readonly scene: MiniScene;
  /** The inspected row, or -1. */
  readonly hovered?: number;
  /** The message for a row a touch, a pointer or a screen reader's swipe reaches. A chart without it is not interactive. */
  readonly inspect?: (index: number) => M;
  readonly clear?: () => M;
  /** What a screen reader hears for the inspected row. */
  readonly announce?: string;
  /** Layers over the chart, such as a tooltip. */
  readonly overlay?: Children<M>;
};

/** A label turned about its anchor, as a view: an SVG text cannot be rotated on Fabric. */
function turned<M>(h: ThemedH<M>, label: MiniText, scene: MiniScene) {
  const pivot = { start: 0, middle: turnedWidth / 2, end: turnedWidth }[label.anchor];
  return h.view
    .key(label.key)
    .style({
      position: 'absolute',
      left: percent(label.x, scene.width),
      top: percent(label.y, scene.height),
      width: 0,
      height: 0,
    })
    .children(
      h.text
        .style({
          position: 'absolute',
          left: -pivot,
          top: -turnedHeight / 2,
          width: turnedWidth,
          height: turnedHeight,
          textAlign: align[label.anchor],
          color: nativePaint(h.reads.theme, label.paint),
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 12,
          lineHeight: turnedHeight,
          transformOrigin: [pivot, turnedHeight / 2, 0],
          transform: [{ rotate: `${label.angle}deg` }],
        })
        .prop('numberOfLines', 1)
        .children(label.text),
    );
}

function plot<M>(h: ThemedH<M>, scene: MiniScene) {
  const t = h.reads.theme;
  return ChartSvg.chartSurface
    .key('plot')
    .style(fill)
    .prop('vbWidth', scene.width)
    .prop('vbHeight', scene.height)
    .prop('bbWidth', '100%')
    .prop('bbHeight', '100%')
    .children(
      scene.paths.map((shape) => {
        const node = ChartSvg.chartPath
          .key(shape.key)
          .prop('d', shape.d)
          .prop('fill', nativePaint(t, shape.fill))
          .prop('fillOpacity', shape.fillOpacity * shape.opacity)
          .prop('stroke', nativePaint(t, shape.stroke))
          .prop('strokeOpacity', shape.opacity)
          .prop('strokeWidth', shape.strokeWidth)
          .prop('strokeLinecap', roundCap);
        return shape.dash ? node.prop('strokeDasharray', [4, 4]) : node;
      }),
      scene.texts
        .filter((label) => label.angle === 0)
        .map((label) =>
          ChartSvg.chartText(
            label.x,
            label.y,
            label.text,
            nativePaint(t, label.paint),
            label.anchor,
            12,
            'normal',
            'central',
          ).key(label.key),
        ),
    );
}

function step(at: number, action: string, count: number) {
  if (action === 'decrement') {
    return at <= 0 ? 0 : at - 1;
  }
  return Math.min(count - 1, at + 1);
}

/**
 * A mini chart: its SVG, one touch area per row and, when it can inspect rows, a screen reader that
 * steps through the rows with swipes. A touch shows a row, and a second touch clears it.
 */
export function miniChart<M>(h: ThemedH<M>, options: MiniChartOptions<M>) {
  const { scene, inspect, clear } = options;
  const at = options.hovered ?? -1;
  const count = scene.columns.length;
  const frame = h.view
    .key(scene.id)
    .style({ position: 'relative', width: '100%', aspectRatio: scene.width / scene.height })
    .prop('accessible', true)
    .prop('accessibilityLabel', scene.title)
    .prop('accessibilityHint', scene.desc);
  const live =
    inspect !== undefined && clear !== undefined
      ? frame
          .prop('accessibilityRole', 'adjustable')
          .prop('accessibilityValue', { text: options.announce || `${count} points` })
          .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
          .on('accessibilityAction', ({ actionName }) => inspect(step(at, actionName, count)))
          .on('pointerLeave', () => clear())
      : frame.prop('accessibilityRole', 'image');
  return live.children(
    plot(h, scene),
    scene.texts.filter((label) => label.angle !== 0).map((label) => turned(h, label, scene)),
    !(inspect === undefined || clear === undefined) &&
      scene.columns.map((column) =>
        h.view
          .key(`column-${column.index}`)
          .prop('testID', `column-${column.index}`)
          .style({
            position: 'absolute',
            left: percent(column.x, scene.width),
            top: percent(column.y, scene.height),
            width: percent(column.width, scene.width),
            height: percent(column.height, scene.height),
          })
          .on('press', () => (at === column.index ? clear() : inspect(column.index)))
          .on('pointerEnter', () => inspect(column.index)),
      ),
    ...(options.overlay ?? []),
  );
}

/** A legend icon: its outline on a 32 point square, in the color of its series. */
export function legendGlyph<M>(h: ThemedH<M>, icon: LegendIcon, color: string) {
  const s = chartsChrome(h.reads.theme);
  return ChartSvg.chartSurface
    .style(s.legendIcon.view)
    .prop('vbWidth', ShadcnChartShowcaseScene.legendIconSize)
    .prop('vbHeight', ShadcnChartShowcaseScene.legendIconSize)
    .prop('bbWidth', '100%')
    .prop('bbHeight', '100%')
    .children(
      ChartSvg.chartPath
        .prop('d', ShadcnChartShowcaseScene.legendIconPaths[icon])
        .prop('fill', color),
    );
}
