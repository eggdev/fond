import { describe, expect, test } from 'bun:test';

import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as RadarChart from '@repo/design-system/ui/radar-chart';

describe('radar chart geometry', () => {
  test('exports every source variant through typed demo factories', () => {
    const called: string[] = [];
    const demos = RadarChart.radarDemos((name) => {
      called.push(name);
      return name;
    });
    expect(Object.keys(demos)).toEqual([...RadarChart.radarChartNames]);
    for (const name of RadarChart.radarChartNames) {
      expect(demos[name]()).toBe(name);
    }
    expect(called).toEqual([...RadarChart.radarChartNames]);
  });

  test('preserves variant titles, source data, labels, icons and series styling', () => {
    const standard = RadarChart.radarChartGeometry('chart-radar');
    expect(standard.title).toBe('Radar Chart');
    expect(standard.data.map((row) => row.label)).toEqual([
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
    ]);
    const palette = NativeTokens.nativeTokens.dark;
    expect(standard.data[0]?.values).toEqual({ desktop: 186 });
    expect(standard.polygons[0]).toMatchObject({
      color: palette.data1Fill,
      fillOpacity: 0.6,
      stroke: palette.data1Fill,
    });
    expect(
      RadarChart.radarChartGeometry('chart-radar-grid-circle-fill').polygons[0]?.fillOpacity,
    ).toBe(0.5);
    expect(
      RadarChart.radarChartGeometry('chart-radar-lines-only').polygons.map((item) => [
        item.fillOpacity,
        item.strokeWidth,
      ]),
    ).toEqual([
      [0, 2],
      [0, 2],
    ]);
    const icons = RadarChart.radarChartGeometry('chart-radar-icons');
    expect(icons.legend).toEqual([
      { key: 'desktop', label: 'Desktop', color: palette.data1Fill, icon: 'ArrowDownFromLine' },
      { key: 'mobile', label: 'Mobile', color: palette.data2Fill, icon: 'ArrowUpFromLine' },
    ]);
    expect(icons.polygons.map((item) => item.fillOpacity)).toEqual([0.6, 1]);
    expect(
      RadarChart.radarChartGeometry('chart-radar-grid-circle-no-lines').data[3]?.values,
    ).toEqual({
      desktop: 203,
    });
  });

  test('lays the 250px chart out as the source does: radius, nice ticks and clockwise axes', () => {
    const standard = RadarChart.radarChartGeometry('chart-radar');
    expect(standard).toMatchObject({ cx: 125, cy: 125, radius: 96, domain: 320 });
    expect(standard.ticks).toEqual([0, 80, 160, 240, 320]);
    expect(standard.grids.map((ring) => ring.radius)).toEqual([0, 24, 48, 72, 96]);
    expect(standard.radialLines).toHaveLength(6);
    expect(standard.axes[0]).toMatchObject({ label: 'January', x: 125, y: 21, anchor: 'middle' });
    expect(standard.axes[1]?.anchor).toBe('start');
    expect(standard.axes[1]?.x).toBeCloseTo(215.0666, 3);
    expect(standard.axes[1]?.y).toBeCloseTo(73, 6);
    expect(standard.axes[4]?.anchor).toBe('end');
    expect(standard.polygons[0]?.points[0]?.y).toBeCloseTo(69.2, 6);
    expect(standard.polygons[0]?.points[1]?.x).toBeCloseTo(204.2413, 3);
    expect(standard.polygons[0]?.path.startsWith('M125,69.2')).toBe(true);
    expect(RadarChart.radarChartGeometry('chart-radar-grid-fill').domain).toBe(300);
    expect(RadarChart.radarChartGeometry('chart-radar-lines-only').domain).toBe(220);
  });

  test('draws the grid, the grid-less and custom ring variants and the radius axis', () => {
    const circles = RadarChart.radarChartGeometry('chart-radar-grid-circle');
    expect(circles.grids.every((ring) => ring.circle)).toBe(true);
    expect(
      RadarChart.radarChartGeometry('chart-radar-grid-circle-no-lines').radialLines,
    ).toHaveLength(0);
    expect(RadarChart.radarChartGeometry('chart-radar-grid-none').grids).toHaveLength(0);
    expect(
      RadarChart.radarChartGeometry('chart-radar-grid-custom').grids.map((ring) => ring.radius),
    ).toEqual([90]);
    const radius = RadarChart.radarChartGeometry('chart-radar-radius');
    expect(radius.axes).toHaveLength(0);
    expect(radius.radiusAxis.map((tick) => tick.value)).toEqual([0, 80, 160, 240, 320]);
    expect(radius.radiusAxis[1]).toMatchObject({ rotate: 30 });
    expect(radius.radiusAxis[1]?.x).toBeCloseTo(137, 6);
    expect(radius.radiusAxis[1]?.y).toBeCloseTo(104.2154, 3);
  });

  test('keeps the margins and legend heights that size the plot', () => {
    const custom = RadarChart.radarChartGeometry('chart-radar-label-custom');
    expect(custom.margin).toEqual({ top: 10, right: 10, bottom: 10, left: 10 });
    expect(custom.radius).toBe(92);
    expect(custom.axes[0]).toMatchObject({ valueText: '186/80', label: 'January' });
    expect(RadarChart.radarChartGeometry('chart-radar-legend')).toMatchObject({
      cy: 125,
      radius: 96,
    });
    const icons = RadarChart.radarChartGeometry('chart-radar-icons');
    expect(icons.cy).toBe(125);
    expect(icons.radius).toBeCloseTo(92.8, 6);
    const small = RadarChart.radarChartGeometry('chart-radar', { width: 100, height: 80 });
    expect(small).toMatchObject({ width: 100, height: 80, cx: 50, cy: 40, radius: 28 });
    expect(small.bounds).toEqual({ x: 5, y: 5, width: 90, height: 70 });
  });

  test('picks round ticks like the source scale', () => {
    expect(RadarChart.radarTicks(305)).toEqual([0, 80, 160, 240, 320]);
    expect(RadarChart.radarTicks(285)).toEqual([0, 75, 150, 225, 300]);
    expect(RadarChart.radarTicks(207)).toEqual([0, 55, 110, 165, 220]);
    expect(RadarChart.radarTicks(8)).toEqual([0, 2, 4, 6, 8]);
    expect(RadarChart.radarTicks(0)).toHaveLength(5);
  });
});

describe('radar chart inspection', () => {
  const scene = RadarChart.radarChartGeometry('chart-radar');

  test('inspects the axis nearest the pointer while it is inside the outer ring', () => {
    expect(RadarChart.radarHit(scene, 168, 100)).toBe(1);
    expect(RadarChart.radarHit(scene, 125, 185)).toBe(3);
    expect(RadarChart.radarHit(scene, 125, 60)).toBe(0);
    expect(RadarChart.radarHit(scene, 90, 100)).toBe(5);
    expect(RadarChart.radarHit(scene, 125, 125)).toBe(0);
    expect(RadarChart.radarHit(scene, 5, 169)).toBe(-1);
    expect(
      RadarChart.radarHit(RadarChart.radarChartGeometry('chart-radar', { data: [] }), 125, 125),
    ).toBe(-1);
  });

  test('anchors the tooltip on the inspected axis at the pointer distance, as the source does', () => {
    const near = RadarChart.radarHover(scene, 168, 100);
    expect(near.index).toBe(1);
    expect(near.x).toBeCloseTo(168.08, 2);
    expect(near.y).toBeCloseTo(100.13, 2);
    const above = RadarChart.radarHover(
      RadarChart.radarChartGeometry('chart-radar-icons'),
      168,
      66,
    );
    expect(above.index).toBe(1);
    expect(above.x).toBeCloseTo(188.2, 1);
    expect(above.y).toBeCloseTo(88.5, 1);
    expect(RadarChart.radarHover(scene, 5, 169)).toEqual({ index: -1, x: 0, y: 0 });
  });

  test('says what the tooltip shows for each variant', () => {
    const palette = NativeTokens.nativeTokens.dark;
    expect(RadarChart.radarTooltip(scene, 1)).toMatchObject({
      heading: 'February',
      line: false,
      rows: [{ key: 'desktop', label: 'Desktop', color: palette.data1Fill, value: '305' }],
    });
    expect(RadarChart.radarTooltip(scene, 1)?.dots[0]?.x).toBeCloseTo(204.2413, 3);
    expect(RadarChart.radarTooltip(scene, 9)).toBeUndefined();
    expect(
      RadarChart.radarTooltip(RadarChart.radarChartGeometry('chart-radar-grid-circle'), 1)?.heading,
    ).toBeUndefined();
    const multiple = RadarChart.radarTooltip(
      RadarChart.radarChartGeometry('chart-radar-multiple'),
      1,
    );
    expect(multiple?.line).toBe(true);
    expect(multiple?.rows.map((row) => [row.label, row.value])).toEqual([
      ['Desktop', '305'],
      ['Mobile', '200'],
    ]);
    expect(
      RadarChart.radarTooltip(RadarChart.radarChartGeometry('chart-radar-radius'), 1)?.heading,
    ).toBe('1');
    expect(RadarChart.radarSummary(RadarChart.radarChartGeometry('chart-radar-multiple'), 1)).toBe(
      'February: Desktop 305, Mobile 200',
    );
    expect(RadarChart.radarSummary(scene, 9)).toBe('');
  });

  test('puts the tooltip beside the pointer, flipped and clamped inside the plot', () => {
    const size = { width: 122.265625, height: 54 };
    const beside = RadarChart.radarTooltipSpot(scene, { x: 168, y: 100 }, size);
    expect(beside.x).toBeCloseTo(35.734, 2);
    expect(beside.y).toBe(110);
    const clamped = RadarChart.radarTooltipSpot(scene, { x: 125, y: 185 }, size);
    expect(clamped).toEqual({ x: 5, y: 121 });
    expect(RadarChart.radarTooltipSpot(scene, { x: 40, y: 30 }, size)).toEqual({ x: 50, y: 40 });
  });

  test('steps through the axes by arrow key and clears on Escape', () => {
    expect(RadarChart.radarKeyStep(scene, -1, 'ArrowLeft')).toMatchObject({ index: 0 });
    expect(RadarChart.radarKeyStep(scene, 0, 'ArrowRight')?.index).toBe(1);
    expect(RadarChart.radarKeyStep(scene, 0, 'ArrowLeft')?.index).toBe(5);
    expect(RadarChart.radarKeyStep(scene, 5, 'ArrowDown')?.index).toBe(0);
    expect(RadarChart.radarKeyStep(scene, 2, 'Escape')).toEqual({ index: -1, x: 0, y: 0 });
    expect(RadarChart.radarKeyStep(scene, 2, 'a')).toBeUndefined();
    expect(
      RadarChart.radarKeyStep(
        RadarChart.radarChartGeometry('chart-radar', { data: [] }),
        0,
        'ArrowRight',
      ),
    ).toBe(undefined);
  });

  test('keeps the last pointer when the pointer leaves, and ignores an empty measurement', () => {
    const start = RadarChart.radarBehavior.init();
    const hovered = RadarChart.radarBehavior.update.Hover(
      { model: start },
      { index: 2, x: 30, y: 40 },
    );
    expect(hovered).toMatchObject({ index: 2, x: 30, y: 40 });
    expect(
      RadarChart.radarBehavior.update.Hover({ model: hovered }, { index: -1, x: 0, y: 0 }),
    ).toMatchObject({ index: -1, x: 30, y: 40 });
    expect(RadarChart.radarBehavior.update.Sized({ model: hovered }, { width: 0, height: 0 })).toBe(
      hovered,
    );
    expect(
      RadarChart.radarBehavior.update.Sized({ model: hovered }, { width: 120, height: 54 }),
    ).toMatchObject({ width: 120, height: 54 });
  });
});
