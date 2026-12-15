import * as CartesianState from '@repo/design-system/ui/cartesian-state';
import type { CartesianModel, CartesianProps } from '@repo/design-system/ui/cartesian-state';
import * as ChartMotion from '@repo/design-system/ui/chart-motion';

type Rect = { x: number; y: number; width: number; height: number };
type Corner = 'top' | 'bottom' | 'right' | 'all' | 'none';
export type SceneText = {
  text: string;
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
  /** Vertical offset in em, as an SVG `dy`. */
  dy: number;
  tone: 'fg' | 'fg-muted';
};

/** A bar outline with the rounded corners of its outer end. */
function barPath({ x, y, width: w, height: h }: Rect, radius: number, corner: Corner) {
  const r = corner === 'none' ? 0 : Math.min(radius, w / 2, h / 2);
  if (r <= 0) {
    return `M ${x},${y} h ${w} v ${h} h ${-w} Z`;
  }
  const tl = corner === 'top' || corner === 'all' ? r : 0;
  const tr = corner === 'top' || corner === 'right' || corner === 'all' ? r : 0;
  const br = corner === 'bottom' || corner === 'right' || corner === 'all' ? r : 0;
  const bl = corner === 'bottom' || corner === 'all' ? r : 0;
  return [
    `M ${x},${y + tl}`,
    tl ? `A ${tl},${tl},0,0,1,${x + tl},${y}` : '',
    `L ${x + w - tr},${y}`,
    tr ? `A ${tr},${tr},0,0,1,${x + w},${y + tr}` : '',
    `L ${x + w},${y + h - br}`,
    br ? `A ${br},${br},0,0,1,${x + w - br},${y + h}` : '',
    `L ${x + bl},${y + h}`,
    bl ? `A ${bl},${bl},0,0,1,${x},${y + h - bl}` : '',
    'Z',
  ].join(' ');
}

export const chartText = (
  value: string,
  x: number,
  y: number,
  anchor: SceneText['anchor'] = 'middle',
  dy = 0.355,
  tone: SceneText['tone'] = 'fg-muted',
): SceneText => ({ text: value, x, y, anchor, dy, tone });

/** Drops ticks that would overlap each other or run past either edge of the chart. */
export function spacedTicks(
  ticks: ReadonlyArray<SceneText>,
  measure: (s: string) => number,
  limit: number,
) {
  let end = 0;
  return ticks.filter((t) => {
    const half = measure(t.text) / 2;
    if (t.x - half < end || t.x + half > limit) {
      return false;
    }
    end = t.x + half + 8;
    return true;
  });
}

/** A text cut with an ellipsis to fit `room` px; the tooltip and the table keep it whole. */
export function fitText(value: string, room: number, measure: (s: string) => number) {
  if (measure(value) <= room) {
    return value;
  }
  let cut = value;
  while (cut.length > 1 && measure(`${cut}…`) > room) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

/** Room under the plot for the value labels of negative upright bars. */
const labelRoom = (props: CartesianProps) =>
  props.valueLabels && !props.horizontal && props.lo < 0 ? 16 : 0;

/** Keeps a centred text inside the chart's width. */
const inside = (x: number, text: string, width: number, measure: (s: string) => number) => {
  const half = measure(text) / 2;
  return Math.min(Math.max(x, half), width - half);
};

/** The plot box inside the chart, leaving room for the axes and the value labels. */
function frame(props: CartesianProps, measure: (s: string) => number, width: number) {
  const widest = (texts: ReadonlyArray<string>) => Math.max(0, ...texts.map(measure));
  const ticks = props.rows.map((r) => r.tick);
  const texts = props.rows.flatMap((r) => r.texts);
  if (props.horizontal) {
    // Category names take at most 40% of the width, value labels 25%.
    return {
      left: props.categoryAxis ? Math.min(widest(ticks), width * 0.4) + 12 : 4,
      right: props.valueLabels ? Math.min(widest(texts), width * 0.25) + 12 : 8,
      top: 4,
      bottom: props.valueAxis ? 28 : 4,
    };
  }
  return {
    left: props.valueAxis ? Math.min(widest(props.valueTicks), width * 0.3) + 12 : 4,
    right: 4,
    top: props.valueLabels ? 22 : 8,
    // A label under a negative bar needs a line of its own above the axis.
    bottom: (props.categoryAxis ? 28 : 4) + labelRoom(props),
  };
}
type Box = ReturnType<typeof frame>;

/** Which corners a bar rounds: the outer end of its stack, flipped below zero. */
function cornerOf(props: CartesianProps, value: number, series: number): Corner {
  if (props.stacked && props.series.length > 1 && series !== props.series.length - 1) {
    return series === 0 && !props.horizontal ? 'bottom' : 'none';
  }
  if (value < 0) {
    return props.horizontal ? 'all' : 'bottom';
  }
  return props.horizontal ? 'right' : 'top';
}

/** The line at zero when values fall below it. */
function zeroLine(props: CartesianProps, box: Box, w: number, h: number, at: number) {
  if (props.lo >= 0) {
    return;
  }
  return props.horizontal
    ? { x1: box.left + at, y1: box.top, x2: box.left + at, y2: box.top + h }
    : { x1: box.left, y1: box.top + h - at, x2: box.left + w, y2: box.top + h - at };
}

/** The hovered category's band, shaded behind its bars. */
function cursorBand(
  horizontal: boolean,
  box: Box,
  w: number,
  h: number,
  band: number,
  hover: number,
) {
  if (hover < 0) {
    return;
  }
  return horizontal
    ? { x: box.left, y: box.top + hover * band, width: w, height: band }
    : { x: box.left + hover * band, y: box.top, width: band, height: h };
}

/** Everything a host draws for a bar chart at its measured size. */
export function barScene(
  props: CartesianProps,
  model: CartesianModel,
  measure = (s: string) => model.widths[s] ?? s.length * 6.8,
) {
  const { width, height } = model;
  const box = frame(props, measure, width);
  const w = Math.max(0, width - box.left - box.right);
  const h = Math.max(0, height - box.top - box.bottom);
  const n = Math.max(1, props.rows.length);
  const band = (props.horizontal ? h : w) / n;
  const count = props.stacked ? 1 : Math.max(1, props.series.length);
  const gap = count > 1 && band * 0.8 > 4 * count ? 4 : 0;
  const available = (band * 0.8 - gap * (count - 1)) / count;
  const barWidth = available > 1 ? Math.trunc(available) : Math.max(available, 0);
  const span = props.hi - props.lo || 1;
  const reach = props.horizontal ? w : h;
  // Where a value falls along the value axis, in px from the axis start.
  const along = (v: number) => ((v - props.lo) / span) * reach;
  const progress = props.reducedMotion
    ? 1
    : ChartMotion.chartEase(model.elapsed / CartesianState.BAR_DRAW_MS);
  const hover = CartesianState.hoverOf(props, model);

  const bars = props.rows.flatMap((row, index) => {
    let up = 0;
    let down = 0;
    return row.values.flatMap((given, j) => {
      if (given === null) {
        return [];
      }
      const value = given;
      let base = 0;
      if (props.stacked && value < 0) {
        base = down;
        down += value;
      } else if (props.stacked) {
        base = up;
        up += value;
      }
      const start = along(base);
      const end = start + (along(base + value) - start) * progress;
      const offset = index * band + band * 0.1 + (props.stacked ? 0 : j * (barWidth + gap));
      const rect = props.horizontal
        ? {
            x: box.left + Math.min(start, end),
            y: box.top + offset,
            width: Math.abs(end - start),
            height: barWidth,
          }
        : {
            x: box.left + offset,
            y: box.top + h - Math.max(start, end),
            width: barWidth,
            height: Math.abs(end - start),
          };
      const series = props.series[j];
      return [
        {
          key: `${index}-${j}`,
          index,
          value,
          text: row.texts[j] ?? '',
          ...rect,
          d: barPath(rect, props.radius, cornerOf(props, value, j)),
          token: CartesianState.barToken(props, row.token, value, series?.token ?? 'data-1'),
          selected: props.selectedIndex === index,
        },
      ];
    });
  });

  const center = (i: number) => (i + 0.5) * band;
  const categoryTicks = props.categoryAxis
    ? props.rows.map((row, i) =>
        props.horizontal
          ? chartText(
              fitText(row.tick, box.left - 12, measure),
              box.left - 8,
              box.top + center(i),
              'end',
            )
          : chartText(
              fitText(row.tick, band - 4, measure),
              box.left + center(i),
              box.top + h + labelRoom(props) + 8,
              'middle',
              0.71,
            ),
      )
    : [];
  const levels = [0, 1, 2, 3, 4].map((k) => k / 4);
  const valueTicks = props.valueAxis
    ? levels.map((part, k) =>
        props.horizontal
          ? chartText(
              props.valueTicks[k] ?? '',
              inside(box.left + w * part, props.valueTicks[k] ?? '', width, measure),
              box.top + h + 8,
              'middle',
              0.71,
            )
          : chartText(props.valueTicks[k] ?? '', box.left - 8, box.top + h * (1 - part), 'end'),
      )
    : [];
  const valueLabels =
    props.valueLabels && progress >= 1
      ? bars
          // An upright label wider than its bar's band would run over its neighbour.
          .filter((bar) => props.horizontal || measure(bar.text) <= band)
          .map((bar) =>
            props.horizontal
              ? chartText(
                  fitText(bar.text, Math.max(0, width - bar.x - bar.width - 8), measure),
                  bar.x + bar.width + 6,
                  bar.y + bar.height / 2,
                  'start',
                  0.355,
                  'fg',
                )
              : chartText(
                  bar.text,
                  bar.x + bar.width / 2,
                  bar.value < 0 ? bar.y + bar.height + 6 : bar.y - 6,
                  'middle',
                  bar.value < 0 ? 0.71 : 0,
                  'fg',
                ),
          )
      : [];
  const grid = props.grid
    ? levels.map((part) =>
        props.horizontal
          ? { x1: box.left + w * part, y1: box.top, x2: box.left + w * part, y2: box.top + h }
          : { x1: box.left, y1: box.top + h * part, x2: box.left + w, y2: box.top + h * part },
      )
    : [];
  const focus = props.rows[hover];
  return {
    width,
    height,
    box,
    w,
    h,
    band,
    horizontal: props.horizontal,
    bars,
    grid,
    zero: zeroLine(props, box, w, h, along(0)),
    texts: [
      ...(props.horizontal ? categoryTicks : spacedTicks(categoryTicks, measure, width)),
      ...(props.horizontal ? spacedTicks(valueTicks, measure, width) : valueTicks),
      ...valueLabels,
    ],
    hover,
    focus,
    cursor: cursorBand(props.horizontal, box, w, h, band, focus === undefined ? -1 : hover),
    tip: model.tip,
    pointer: { x: model.x, y: model.y },
  };
}
export type BarScene = ReturnType<typeof barScene>;

/** The category under a point, or -1 outside the plot. */
export function locateBar(props: CartesianProps, model: CartesianModel, x: number, y: number) {
  const s = barScene(props, model);
  const outside = x < s.box.left || x > s.box.left + s.w || y < s.box.top || y > s.box.top + s.h;
  if (outside || props.rows.length === 0) {
    return -1;
  }
  const along = s.horizontal ? y - s.box.top : x - s.box.left;
  return Math.max(0, Math.min(props.rows.length - 1, Math.floor(along / s.band)));
}

/** The hover message for the category `direction` steps from the current one. */
export function stepBar(s: BarScene, rows: number, direction: number) {
  const index = Math.max(0, Math.min(rows - 1, s.hover < 0 ? 0 : s.hover + direction));
  const along = (index + 0.5) * s.band;
  return {
    index,
    x: s.box.left + (s.horizontal ? s.w / 2 : along),
    y: s.box.top + (s.horizontal ? along : s.h / 2),
  };
}

/** Where the tooltip sits beside the hovered category, flipped to stay inside the plot. */
export function barTooltip(s: BarScene, estimate: { width: number; height: number }) {
  if (s.focus === undefined) {
    return;
  }
  const along = (s.hover + 0.5) * s.band;
  const x = s.horizontal ? s.pointer.x : s.box.left + along;
  const y = s.horizontal ? s.box.top + along : s.pointer.y;
  const width = s.tip.width || estimate.width;
  const height = s.tip.height || estimate.height;
  return {
    x,
    y,
    right: x + 10 + width > s.box.left + s.w,
    bottom: y + 10 + height > s.box.top + s.h,
  };
}
