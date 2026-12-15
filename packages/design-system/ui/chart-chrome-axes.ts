import type {
  AxisLabel,
  MiniAxis,
  MiniPath,
  MiniText,
  Paint,
} from '@repo/design-system/ui/chart-chrome-options';

/** The size of a tick label and the length of a tick line. */
const textSize = 12;
const tickLength = 6;

export type Plot = { left: number; right: number; top: number; bottom: number };

export function path(
  key: string,
  d: string,
  look: Partial<Omit<MiniPath, 'key' | 'd'>> = {},
): MiniPath {
  return {
    key,
    d,
    fill: 'none',
    stroke: 'none',
    strokeWidth: 1,
    opacity: 1,
    fillOpacity: 1,
    dash: false,
    ...look,
  };
}

function label(
  key: string,
  x: number,
  y: number,
  text: string,
  anchor: MiniText['anchor'],
  angle = 0,
  paint: Paint = 'fgMuted',
): MiniText {
  return { key, x, y, text, anchor, angle, paint };
}

export function circlePath(cx: number, cy: number, r: number) {
  return `M${cx - r},${cy} a${r},${r} 0 1,0 ${r * 2},0 a${r},${r} 0 1,0 ${-r * 2},0`;
}

type Side = NonNullable<MiniAxis['orientation']>;
type Box = { x: number; y: number; width: number; height: number };
type Vertical = 'start' | 'end' | 'middle';
type Spot = readonly [x: number, y: number, anchor: MiniText['anchor'], vertical: Vertical];

/** Where each position puts a label in its axis's box, as Recharts places a `Label`. */
const spots: Readonly<
  globalThis.Record<AxisLabel['position'], (box: Box, offset: number) => Spot>
> = {
  center: (box) => [box.x + box.width / 2, box.y + box.height / 2, 'middle', 'middle'],
  insideBottom: (box, offset) => [
    box.x + box.width / 2,
    box.y + box.height - offset,
    'middle',
    'end',
  ],
  insideBottomRight: (box, offset) => [
    box.x + box.width - offset,
    box.y + box.height - offset,
    'end',
    'end',
  ],
  insideTop: (box, offset) => [box.x + box.width / 2, box.y + offset, 'middle', 'start'],
  insideLeft: (box, offset) => [box.x + offset, box.y + box.height / 2, 'start', 'middle'],
  insideRight: (box, offset) => [
    box.x + box.width - offset,
    box.y + box.height / 2,
    'end',
    'middle',
  ],
  left: (box, offset) => [box.x - offset, box.y + box.height / 2, 'middle', 'middle'],
  top: (box, offset) => [box.x + box.width / 2, box.y - offset, 'middle', 'end'],
};
const shifts: Readonly<globalThis.Record<Vertical, number>> = {
  start: textSize / 2,
  end: -textSize / 2,
  middle: 0,
};

function axisLabel(id: string, box: Box, spec: AxisLabel): MiniText {
  const [x, y, anchor, vertical] = spots[spec.position](box, spec.offset ?? 5);
  return label(`${id}-label`, x, y + shifts[vertical], spec.text, anchor, spec.angle ?? 0);
}

export type Tick = { at: number; text: string };

/** The box of an axis: the strip beside the plot that its ticks and label fill. */
function axisBox(axis: MiniAxis, plot: Plot, side: Side): Box {
  if (side === 'bottom' || side === 'top') {
    return {
      x: plot.left,
      y: side === 'bottom' ? plot.bottom : plot.top - axis.size,
      width: plot.right - plot.left,
      height: axis.size,
    };
  }
  return {
    x: side === 'left' ? plot.left - axis.size : plot.right,
    y: plot.top,
    width: axis.size,
    height: plot.bottom - plot.top,
  };
}

/** One axis: its line, a tick line and a text per tick, and its label. */
export function axisShapes(
  id: string,
  axis: MiniAxis,
  ticks: ReadonlyArray<Tick>,
  plot: Plot,
  side: Side,
) {
  const paths: MiniPath[] = [];
  const texts: MiniText[] = [];
  if (axis.hide) {
    return { paths, texts };
  }
  const horizontal = side === 'bottom' || side === 'top';
  const sign = side === 'bottom' || side === 'right' ? 1 : -1;
  const edge = plot[side];
  const tickLine = axis.tickLine === false ? 0 : tickLength;
  const gap = tickLine + (axis.tickMargin ?? 2);
  if (axis.axisLine !== false) {
    paths.push(
      path(
        `${id}-axis`,
        horizontal
          ? `M${plot.left},${edge} H${plot.right}`
          : `M${edge},${plot.top} V${plot.bottom}`,
        { stroke: 'line' },
      ),
    );
  }
  const every = Math.max(1, axis.every ?? 1);
  for (const [index, tick] of ticks.entries()) {
    if (tickLine > 0) {
      paths.push(
        path(
          `${id}-tick-${index}`,
          horizontal
            ? `M${tick.at},${edge} V${edge + sign * tickLine}`
            : `M${edge},${tick.at} H${edge + sign * tickLine}`,
          { stroke: 'line' },
        ),
      );
    }
    if (index % every === 0) {
      const key = `${id}-text-${index}`;
      texts.push(
        horizontal
          ? label(key, tick.at, edge + sign * (gap + textSize / 2), tick.text, 'middle')
          : label(key, edge + sign * gap, tick.at, tick.text, side === 'left' ? 'end' : 'start'),
      );
    }
  }
  if (axis.label) {
    texts.push(axisLabel(id, axisBox(axis, plot, side), axis.label));
  }
  return { paths, texts };
}
