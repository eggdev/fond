import { describe, expect, it } from 'bun:test';

import * as AdvancedSeriesOptions from '@repo/design-system/ui/advanced-cartesian/advanced-series-options';
import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as Geometry from '@repo/design-system/ui/advanced-cartesian/geometry';
import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';
import * as Scene from '@repo/design-system/ui/advanced-cartesian/scene';
import { selectEvenlySpacedIndices } from '@repo/design-system/ui/advanced-cartesian/x-ticks';
import * as AdvancedSeriesState from '@repo/design-system/ui/advanced-series-state';

const area = Scene.advancedSeriesScene(
  AdvancedSeriesState.advancedSeriesProps(AdvancedSeriesOptions.advancedSeriesDemos['charts-area']),
  0,
  0,
);

describe('advanced series scales', () => {
  it('matches d3 ticks and nice bounds', () => {
    expect(Scales.niceDomain([0, 1573])).toEqual([0, 1600]);
    expect(Scales.linearTicks([0, 1600], 5)).toEqual([0, 500, 1000, 1500]);
    expect(Scales.linearTicks([0, 1], 5)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    expect(Scales.niceDomain([0.13, 0.87], 10)).toEqual([0.1, 0.9]);
    expect(Scales.linearTicks([5, 5], 5)).toEqual([5]);
  });

  it('labels rows the way the source x-axis does', () => {
    expect(selectEvenlySpacedIndices(24, 5)).toEqual([0, 8, 16, 23]);
    expect(selectEvenlySpacedIndices(3, 5)).toEqual([0, 1, 2]);
    expect(selectEvenlySpacedIndices(0, 5)).toEqual([]);
  });

  it('formats like the source en-US formatters', () => {
    expect(Format.axisValue(1500)).toBe('1.5k');
    expect(Format.axisValue(1000)).toBe('1k');
    expect(Format.axisValue(500)).toBe('500');
    expect(Format.groupedInteger(1284)).toBe('1,284');
    expect(Format.groupedInteger(-1_234_567)).toBe('-1,234,567');
    expect(Format.weekdayDate(new Date(2025, 0, 15))).toBe('Wed, Jan 15');
  });
});

describe('advanced series scene', () => {
  it('lays the demo out on the source 960 by 480 stage', () => {
    expect(area.innerWidth).toBe(880);
    expect(area.yTicks.map((tick) => [tick.y, tick.label])).toEqual([
      [400, '0'],
      [275, '500'],
      [150, '1k'],
      [25, '1.5k'],
    ]);
    expect(area.xTicks.map((tick) => tick.label)).toEqual(['Jan 1', 'Jan 9', 'Jan 17', 'Jan 24']);
    expect(area.xTicks[3]?.container).toBe(920);
    expect(area.months.map((segment) => segment.value)).toEqual(['Jan']);
    expect(area.days).toHaveLength(24);
  });

  it('finds the nearest row, ties going to the earlier one, and nothing outside the plot', () => {
    const step = 880 / 23;
    expect(Scene.advancedSeriesIndexAt(area, 0, 10)).toBe(0);
    expect(Scene.advancedSeriesIndexAt(area, step * 0.5, 10)).toBe(0);
    expect(Scene.advancedSeriesIndexAt(area, step * 0.51, 10)).toBe(1);
    expect(Scene.advancedSeriesIndexAt(area, 880, 400)).toBe(23);
    expect(Scene.advancedSeriesIndexAt(area, -1, 10)).toBe(-1);
    expect(Scene.advancedSeriesIndexAt(area, 10, 401)).toBe(-1);
  });

  it('places the tooltip right of the crosshair and flips it near the edge', () => {
    const middle = Scene.advancedSeriesHover(area, 14, 160);
    expect(middle?.title).toBe('Wed, Jan 15');
    expect(middle?.rows.map((row) => row.value)).toEqual(['1,284', '636']);
    expect(middle?.box).toEqual({ flipped: false, top: 40, left: (880 / 23) * 14 + 56 });
    expect(middle?.day).toBe(14);
    const edge = Scene.advancedSeriesHover(area, 22, 163);
    expect(edge?.box).toEqual({ flipped: true, top: 40, left: (880 / 23) * 22 + 40 - 16 - 163 });
    expect(Scene.advancedSeriesHover(area, 22, 0)?.box).toEqual({
      flipped: true,
      top: 40,
      right: 960 - ((880 / 23) * 22 + 40) + 16,
    });
    expect(Scene.advancedSeriesHover(area, 24, 0)).toBeNull();
  });

  it('hides axis labels under the date pill and fades the ones beside it', () => {
    expect(Scene.advancedSeriesHover(area, 0, 0)?.tickOpacity).toEqual([0, 1, 1, 1]);
    expect(Scene.advancedSeriesHover(area, 7, 0)?.tickOpacity).toEqual([1, 0, 1, 1]);
    const narrow = Scene.advancedSeriesScene(
      AdvancedSeriesState.advancedSeriesProps(
        AdvancedSeriesOptions.advancedSeriesDemos['charts-area'],
      ),
      400,
      200,
    );
    const distance = (320 / 23) * 4;
    expect(Scene.advancedSeriesHover(narrow, 4, 0)?.tickOpacity[0]).toBeCloseTo(
      (distance - 50) / 20,
      6,
    );
  });

  it('dims series while inspecting or while another legend row is hovered', () => {
    expect(Scene.advancedSeriesOpacity(area, 0, -1, null)).toBe(1);
    expect(Scene.advancedSeriesOpacity(area, 0, 3, null)).toBe(0.6);
    expect(Scene.advancedSeriesOpacity(area, 0, -1, 1)).toBe(0.6);
    expect(Scene.advancedSeriesOpacity(area, 1, -1, 1)).toBe(1);
  });

  it('draws the span around a row from the series curve', () => {
    const points = [
      { x: 0, y: 10 },
      { x: 10, y: 5 },
      { x: 20, y: 8 },
    ];
    const segments = Geometry.seriesSegments('line', points);
    expect(segments).toHaveLength(2);
    expect(Geometry.seriesSpanPath(points, segments, 0, 1)).toBe(`M0,10${segments[0]}`);
    expect(Geometry.seriesSpanPath(points, segments, 1, 1)).toBe('');
  });
});
