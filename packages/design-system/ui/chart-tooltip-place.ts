type Point = { readonly x: number; readonly y: number };
type Size = { readonly width: number; readonly height: number };
type Box = Point & Size;

/**
 * The spot where `recharts` puts a tooltip: 10px beside the anchor, flipped to the other side when
 * it would leave the plot, and clamped to the plot's start.
 */
export function placeChartTooltip(bounds: Box, anchor: Point, size: Size) {
  const offset = 10;
  const place = (at: number, length: number, start: number, extent: number) => {
    if (at + offset + length > start + extent) {
      return Math.max(at - length - offset, start);
    }
    return Math.max(at + offset, start);
  };
  return {
    x: place(anchor.x, size.width, bounds.x, bounds.width),
    y: place(anchor.y, size.height, bounds.y, bounds.height),
  };
}

/** A tooltip size guess for a host that cannot measure the card. */
export function estimateChartTooltipSize(tip: {
  readonly heading?: string | undefined;
  readonly rows: ReadonlyArray<{ readonly label: string; readonly value: string }>;
}) {
  const label = Math.max(...tip.rows.map((row) => row.label.length));
  const value = Math.max(...tip.rows.map((row) => row.value.length));
  const row = 14 + label * 6.5 + 12 + value * 6.5;
  const heading = (tip.heading?.length ?? 0) * 6.8;
  return {
    width: Math.ceil(Math.max(row, heading) + 26),
    height:
      18 + (tip.heading === undefined ? 0 : 20) + tip.rows.length * 16 + (tip.rows.length - 1) * 4,
  };
}
