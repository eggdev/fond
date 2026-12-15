import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import type { FunnelProps } from '@repo/design-system/ui/funnel-chart-options';

export type FunnelStageScene = {
  readonly index: number;
  readonly label: string;
  readonly value: number;
  readonly displayValue: string;
  readonly color: string;
  readonly gradient: ReadonlyArray<{ readonly offset: number; readonly color: string }>;
  readonly path: string;
  readonly stripePath: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly pctOfFirst: number;
  readonly stepRetention: number;
  readonly dropOffPct: number;
};

export type FunnelScene = {
  readonly width: number;
  readonly height: number;
  readonly orientation: 'horizontal' | 'vertical';
  readonly stages: ReadonlyArray<FunnelStageScene>;
  readonly gridPath: string;
  readonly showPercentage: boolean;
  readonly labelAlign: 'center' | 'start';
  readonly labelLayout: 'spread' | 'grouped';
  readonly striped: boolean;
};

function horizontalStagePath(
  x0: number,
  x1: number,
  top0: number,
  bot0: number,
  top1: number,
  bot1: number,
  curved: boolean,
): string {
  if (!curved) {
    return `M${x0},${top0} L${x1},${top1} L${x1},${bot1} L${x0},${bot0} Z`;
  }
  const cx = (x0 + x1) / 2;
  return (
    `M${x0},${top0} ` +
    `C${cx},${top0} ${cx},${top1} ${x1},${top1} ` +
    `L${x1},${bot1} ` +
    `C${cx},${bot1} ${cx},${bot0} ${x0},${bot0} Z`
  );
}

function verticalStagePath(
  y0: number,
  y1: number,
  left0: number,
  right0: number,
  left1: number,
  right1: number,
  curved: boolean,
): string {
  if (!curved) {
    return `M${left0},${y0} L${right0},${y0} L${right1},${y1} L${left1},${y1} Z`;
  }
  const cy = (y0 + y1) / 2;
  return (
    `M${left0},${y0} L${right0},${y0} ` +
    `C${right0},${cy} ${right1},${cy} ${right1},${y1} ` +
    `L${left1},${y1} ` +
    `C${left1},${cy} ${left0},${cy} ${left0},${y0} Z`
  );
}

/** Diagonal hatch lines clipped cleanly to a stage's bounding box for native/web parity. */
function diagonalStripes(x: number, y: number, w: number, h: number, step = 10): string {
  const segs: string[] = [];
  for (let offset = -h; offset < w + h; offset += step) {
    const x1 = x + Math.max(0, offset);
    const y1 = y + Math.max(0, -offset);
    const len = Math.min(x + w - x1, y + h - y1);
    if (len > 1) {
      segs.push(`M${x1},${y1 + len} L${x1 + len},${y1}`);
    }
  }
  return segs.join(' ');
}

function stageMetrics(value: number, prevValue: number | null, firstVal: number, index: number) {
  const pctOfFirst = Math.round((value / firstVal) * 100);
  const stepRetention =
    prevValue !== null && prevValue > 0 ? Math.round((value / prevValue) * 100) : 100;
  const dropOffPct = index === 0 ? 0 : Math.max(0, 100 - stepRetention);
  return { pctOfFirst, stepRetention, dropOffPct };
}

function buildHorizontalStages(
  props: FunnelProps,
  padX: number,
  padY: number,
  innerW: number,
  innerH: number,
  firstVal: number,
  maxVal: number,
): ReadonlyArray<FunnelStageScene> {
  const count = props.data.length;
  const segW = (innerW - Math.max(0, count - 1) * props.gap) / count;
  const midY = padY + innerH / 2;
  const curved = props.edges === 'curved';
  const stages: FunnelStageScene[] = [];

  for (let i = 0; i < count; i++) {
    const cur = props.data[i];
    if (!cur) {
      continue;
    }
    const next = props.data[i + 1];
    const prev = i > 0 ? (props.data[i - 1]?.value ?? null) : null;
    const r0 = Math.max(0.14, cur.value / maxVal);
    const r1 = next ? Math.max(0.14, next.value / maxVal) : Math.max(0.12, r0 * 0.82);
    const x0 = padX + i * (segW + props.gap);
    const x1 = x0 + segW;
    const top0 = midY - (r0 * innerH) / 2;
    const bot0 = midY + (r0 * innerH) / 2;
    const top1 = midY - (r1 * innerH) / 2;
    const bot1 = midY + (r1 * innerH) / 2;
    const boxTop = Math.min(top0, top1);
    const boxBot = Math.max(bot0, bot1);
    stages.push({
      index: i,
      label: cur.label,
      value: cur.value,
      displayValue: cur.displayValue ?? Format.groupedInteger(cur.value),
      color: cur.color,
      gradient: cur.gradient,
      path: horizontalStagePath(x0, x1, top0, bot0, top1, bot1, curved),
      stripePath: props.striped ? diagonalStripes(x0, boxTop, segW, boxBot - boxTop) : '',
      x: x0,
      y: boxTop,
      w: segW,
      h: boxBot - boxTop,
      ...stageMetrics(cur.value, prev, firstVal, i),
    });
  }
  return stages;
}

function buildVerticalStages(
  props: FunnelProps,
  padX: number,
  padY: number,
  innerW: number,
  innerH: number,
  firstVal: number,
  maxVal: number,
): ReadonlyArray<FunnelStageScene> {
  const count = props.data.length;
  const segH = (innerH - Math.max(0, count - 1) * props.gap) / count;
  const midX = padX + innerW / 2;
  const curved = props.edges === 'curved';
  const stages: FunnelStageScene[] = [];

  for (let i = 0; i < count; i++) {
    const cur = props.data[i];
    if (!cur) {
      continue;
    }
    const next = props.data[i + 1];
    const prev = i > 0 ? (props.data[i - 1]?.value ?? null) : null;
    const r0 = Math.max(0.24, cur.value / maxVal);
    const r1 = next ? Math.max(0.24, next.value / maxVal) : Math.max(0.2, r0 * 0.82);
    const y0 = padY + i * (segH + props.gap);
    const y1 = y0 + segH;
    const left0 = midX - (r0 * innerW) / 2;
    const right0 = midX + (r0 * innerW) / 2;
    const left1 = midX - (r1 * innerW) / 2;
    const right1 = midX + (r1 * innerW) / 2;
    const boxLeft = Math.min(left0, left1);
    const boxRight = Math.max(right0, right1);
    stages.push({
      index: i,
      label: cur.label,
      value: cur.value,
      displayValue: cur.displayValue ?? Format.groupedInteger(cur.value),
      color: cur.color,
      gradient: cur.gradient,
      path: verticalStagePath(y0, y1, left0, right0, left1, right1, curved),
      stripePath: props.striped ? diagonalStripes(boxLeft, y0, boxRight - boxLeft, segH) : '',
      x: boxLeft,
      y: y0,
      w: boxRight - boxLeft,
      h: segH,
      ...stageMetrics(cur.value, prev, firstVal, i),
    });
  }
  return stages;
}

/** Computes conversion funnel stage paths, conversion metrics, and drop-off rates. */
export function funnelScene(props: FunnelProps, containerWidth: number): FunnelScene {
  const count = props.data.length;
  const isVertical = props.orientation === 'vertical';
  const width = Math.max(isVertical ? 180 : 300, containerWidth || (isVertical ? 220 : 520));
  const height = isVertical ? Math.max(240, count * 64) : 210;
  const padX = 8;
  const padY = 12;
  const innerW = Math.max(80, width - padX * 2);
  const innerH = Math.max(80, height - padY * 2);
  const firstVal = Math.max(1, props.data[0]?.value ?? 1);
  const maxVal = Math.max(1, ...props.data.map((d) => d.value));

  let stages: ReadonlyArray<FunnelStageScene> = [];
  if (count > 0) {
    stages = isVertical
      ? buildVerticalStages(props, padX, padY, innerW, innerH, firstVal, maxVal)
      : buildHorizontalStages(props, padX, padY, innerW, innerH, firstVal, maxVal);
  }

  let gridPath = '';
  if (props.grid) {
    const lines: string[] = [];
    for (let i = 0; i <= 4; i++) {
      const y = padY + (innerH * i) / 4;
      lines.push(`M${padX},${y} H${padX + innerW}`);
    }
    gridPath = lines.join(' ');
  }

  return {
    width,
    height,
    orientation: props.orientation,
    stages,
    gridPath,
    showPercentage: props.showPercentage,
    labelAlign: props.labelAlign,
    labelLayout: props.labelLayout,
    striped: props.striped,
  };
}

/** Hit-test a point in SVG coordinates against funnel stages. */
export function funnelStageAt(scene: FunnelScene, px: number, py: number): number {
  for (const stage of scene.stages) {
    if (px >= stage.x && px <= stage.x + stage.w && py >= stage.y && py <= stage.y + stage.h) {
      return stage.index;
    }
  }
  return -1;
}

/** Accessible summary for a funnel stage including conversion and drop-off. */
export function funnelSummary(stage: FunnelStageScene): string {
  const drop = stage.index > 0 ? `, -${stage.dropOffPct}% drop-off` : '';
  return `${stage.label}: ${stage.displayValue} (${stage.pctOfFirst}%${drop})`;
}
