import * as ChartPalette from '@repo/design-system/ui/chart-palette';
import * as GaugeLayout from '@repo/design-system/ui/gauge-layout';
import { createNotchPath } from '@repo/design-system/ui/gauge-notch';
import type { GaugeOptions } from '@repo/design-system/ui/gauge-options';
import { formatHex, interpolate } from 'culori';

type Geometry = GaugeOptions & { readonly width: number; readonly height: number };

/** Seconds a notch waits before it springs in: the track first, then the lit notches. */
const enterDelays = (index: number) => ({
  delay: index * 0.015,
  activeDelay: 0.3 + index * 0.02,
});
const wholeNumbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

function arcNotches({
  width,
  height,
  value,
  spacing = 25,
  totalNotches = 40,
  notchLengthPercent = 100,
  notchCornerRadius = 0,
  uniformWidth = false,
  startAngle = 135,
  endAngle = 405,
}: Geometry) {
  const size = Math.min(width, height);
  const centerX = width / 2;
  const centerY = height / 2;
  const outerRadius = size * 0.42;
  const innerRadiusBase = size * 0.28;
  const defaultRadialDepth = outerRadius - innerRadiusBase;
  const depthFactor = Math.min(100, Math.max(5, notchLengthPercent)) / 100;
  const notchLength = defaultRadialDepth * depthFactor;
  const innerRadius = outerRadius - notchLength;

  const activeNotches = Math.round((value / 100) * totalNotches);
  const totalAngle = endAngle - startAngle;
  const availableAngle = totalAngle * (1 - spacing / 100);
  const notchAngle = totalNotches > 0 ? availableAngle / totalNotches : 0;
  const gapDen = totalNotches - 1 > 0 ? totalNotches - 1 : 1;
  const gapAngle = (totalAngle * (spacing / 100)) / gapDen;

  return globalThis.Array.from({ length: totalNotches }, (_, i) => {
    const angle = startAngle + i * (notchAngle + gapAngle) + notchAngle / 2;
    const radians = (angle * Math.PI) / 180;
    const arcNotchWidth = notchAngle * 0.8;
    const halfWidth = (arcNotchWidth * Math.PI) / 180 / 2;

    const x1 = centerX + Math.cos(radians - halfWidth) * outerRadius;
    const y1 = centerY + Math.sin(radians - halfWidth) * outerRadius;
    const x2 = centerX + Math.cos(radians + halfWidth) * outerRadius;
    const y2 = centerY + Math.sin(radians + halfWidth) * outerRadius;

    let x3: number;
    let y3: number;
    let x4: number;
    let y4: number;

    if (uniformWidth) {
      const perpX = Math.cos(radians);
      const perpY = Math.sin(radians);
      x3 = x2 - perpX * notchLength;
      y3 = y2 - perpY * notchLength;
      x4 = x1 - perpX * notchLength;
      y4 = y1 - perpY * notchLength;
    } else {
      x3 = centerX + Math.cos(radians + halfWidth) * innerRadius;
      y3 = centerY + Math.sin(radians + halfWidth) * innerRadius;
      x4 = centerX + Math.cos(radians - halfWidth) * innerRadius;
      y4 = centerY + Math.sin(radians - halfWidth) * innerRadius;
    }

    const d = createNotchPath({ x1, y1, x2, y2, x3, y3, x4, y4 }, notchCornerRadius, notchLength);
    return { index: i, d, active: i < activeNotches, ...enterDelays(i) };
  });
}

function linearNotches({
  width,
  height,
  value,
  spacing = 25,
  totalNotches = 40,
  notchLengthPercent = 100,
  notchCornerRadius = 0,
  uniformWidth = true,
  notchWidthPercent = 80,
}: Geometry) {
  const centerY = height / 2;
  const depthFactor = Math.min(100, Math.max(5, notchLengthPercent)) / 100;
  const outerOffset = (height / 2) * depthFactor;
  const taperRatio = 28 / 42;
  const innerOffset = uniformWidth ? outerOffset : outerOffset * taperRatio;
  const notchDepth = uniformWidth ? outerOffset * 2 : outerOffset - innerOffset;
  const cornerVerticalDepth = uniformWidth ? notchDepth : outerOffset * 2;
  const widthFactor = Math.min(100, Math.max(10, notchWidthPercent)) / 100;

  const activeNotches = Math.round((value / 100) * totalNotches);
  const availableWidth = width * (1 - spacing / 100);
  const slotWidth = totalNotches > 0 ? availableWidth / totalNotches : 0;
  const gapDen = totalNotches - 1 > 0 ? totalNotches - 1 : 1;
  const gapWidth = (width * (spacing / 100)) / gapDen;

  return globalThis.Array.from({ length: totalNotches }, (_, i) => {
    const xCenter = i * (slotWidth + gapWidth) + slotWidth / 2;
    const halfWidth = (slotWidth * widthFactor) / 2;

    let x1: number;
    let y1: number;
    let x2: number;
    let y2: number;
    let x3: number;
    let y3: number;
    let x4: number;
    let y4: number;

    if (uniformWidth) {
      const halfHeight = notchDepth / 2;
      x1 = xCenter - halfWidth;
      y1 = centerY - halfHeight;
      x2 = xCenter + halfWidth;
      y2 = centerY - halfHeight;
      x3 = xCenter + halfWidth;
      y3 = centerY + halfHeight;
      x4 = xCenter - halfWidth;
      y4 = centerY + halfHeight;
    } else {
      x1 = xCenter - halfWidth;
      y1 = centerY - outerOffset;
      x2 = xCenter + halfWidth;
      y2 = centerY - outerOffset;
      const innerHalfWidth = halfWidth * (innerOffset / outerOffset);
      x3 = xCenter + innerHalfWidth;
      y3 = centerY + outerOffset;
      x4 = xCenter - innerHalfWidth;
      y4 = centerY + outerOffset;
    }

    const d = createNotchPath(
      { x1, y1, x2, y2, x3, y3, x4, y4 },
      notchCornerRadius,
      cornerVerticalDepth,
    );
    return { index: i, d, active: i < activeNotches, ...enterDelays(i) };
  });
}
export function gaugeGeometry(options: GaugeOptions) {
  const linear = options.orientation === 'linear';
  const width = options.width ?? 320;
  const height = options.height ?? (linear ? (options.linearHeight ?? 24) : (width * 16) / 21);
  const geometry = { ...options, width, height };
  const slots = linear ? linearNotches(geometry) : arcNotches(geometry);
  const active = options.activeGradient && interpolate([...options.activeGradient], 'rgb');
  const inactiveColors = options.inactiveGradient ?? options.activeGradient;
  const inactive = inactiveColors && interpolate([...inactiveColors], 'rgb');
  const themeGradient = options.useGradient && !options.activeFill && !active;
  const notches = slots.map((slot) => {
    const t = slot.index / Math.max(1, slots.length - 1);
    const color =
      options.activeFill ??
      (options.useGradient && active ? formatHex(active(t)) : ChartPalette.scale[2]);
    const background =
      options.inactiveFill ??
      (options.useGradient && inactive ? formatHex(inactive(t)) : undefined);
    return { ...slot, color, background };
  });
  return {
    width,
    height,
    cx: width / 2,
    cy: height / 2,
    notches,
    themeGradient,
    linear,
    value: options.centerValue ?? options.value,
    label: options.defaultLabel ?? 'Total',
    prefix: options.prefix ?? '',
    suffix: options.suffix ?? '',
    /** The center statistic as written, rounded to whole numbers like the source's number flow. */
    display: `${options.prefix ?? ''}${wholeNumbers.format(options.centerValue ?? options.value)}${options.suffix ?? ''}`,
    center: GaugeLayout.gaugeCenterBox(Math.min(width, height)),
  };
}
