import { describe, expect, test } from 'bun:test';

import * as PieGeometry from '@repo/design-system/ui/pie-geometry';

describe('advanced pie and donut geometry', () => {
  test('builds source fixture slices in data order with values, colors, and complete-circle bounds', () => {
    const scene = PieGeometry.pieGeometry({
      data: PieGeometry.advancedPieData,
      width: 200,
      height: 120,
    });
    expect(scene.arcs).toHaveLength(5);
    expect(scene.arcs[0]).toMatchObject({
      label: 'Chrome',
      value: 420,
      color: '#5e6ad2',
      startAngle: -Math.PI / 2,
    });
    expect(scene.arcs.at(-1)?.endAngle).toBeCloseTo(scene.startAngle + Math.PI * 2);
    expect(scene.arcs[0]?.path).toContain('A60,60');
  });

  test('supports donuts, angle direction, gaps, and rounded corner options', () => {
    const scene = PieGeometry.donutGeometry({
      innerRadius: 24,
      outerRadius: 50,
      padAngle: 0.08,
      cornerRadius: 6,
      startAngle: 0,
      endAngle: -Math.PI * 2,
    });
    expect(scene).toMatchObject({
      innerRadius: 24,
      outerRadius: 50,
      padAngle: 0.08,
      cornerRadius: 6,
    });
    expect(scene.arcs[0]?.endAngle).toBeLessThan(scene.arcs[0]?.startAngle ?? 0);
    expect(scene.arcs[0]?.path).toContain('A50,50');
    expect(scene.arcs[0]?.cornerRadius).toBe(6);
  });

  test('creates inside/outside labels and legend entries and handles updated data', () => {
    const first = PieGeometry.pieGeometry({ labels: 'inside', legend: true });
    const updated = PieGeometry.pieGeometry({
      data: PieGeometry.advancedPieShuffleData,
      labels: 'outside',
      legend: true,
    });
    expect(first.labels[0]?.anchor).toBe('middle');
    expect(first.legend.map(({ label }) => label)).toEqual(
      PieGeometry.advancedPieData.map(({ label }) => label),
    );
    expect(updated.total).toBe(1030);
    expect(updated.arcs[0]?.value).toBe(250);
    // Slices start at 9 o'clock, so the first of the shuffled data middles in the upper left.
    expect(updated.labels[0]?.anchor).toBe('end');
  });

  test('hit tests slices and excludes donut holes and tooltip lookup is safe', () => {
    const pie = PieGeometry.pieGeometry({ width: 200, height: 200 });
    expect(PieGeometry.pieHit(pie, 100, 30)).toBe(0);
    expect(PieGeometry.pieHit(pie, 100, 100)).toBe(0);
    const donut = PieGeometry.donutGeometry({ width: 200, height: 200 });
    expect(PieGeometry.pieHit(donut, 100, 100)).toBe(-1);
    expect(PieGeometry.pieHit(donut, 100, 30)).toBe(0);
    expect(PieGeometry.pieTooltip(donut, 0)).toMatchObject({
      label: 'Chrome',
      value: 420,
      color: '#5e6ad2',
    });
    expect(PieGeometry.pieTooltip(pie, 99)).toBeUndefined();
  });

  test('keeps empty, zero, and invalid values finite and clamps radii', () => {
    const empty = PieGeometry.pieGeometry({ data: [] });
    expect(empty.arcs).toEqual([]);
    const zero = PieGeometry.pieGeometry({
      data: [{ label: 'none', value: 0 }],
      innerRadius: 90,
      outerRadius: 20,
    });
    expect(zero.arcs[0]?.path).toBe('');
    expect(zero.innerRadius).toBe(20);
  });

  test("lays slices out as the source does: d3 angles from 9 o'clock, the pad shared out, 10px of hover room", () => {
    const scene = PieGeometry.advancedPieScene({
      data: PieGeometry.advancedPieData,
      size: 280,
      innerRadius: 70,
      padAngle: 0.02,
      cornerRadius: 4,
    });
    expect(scene).toMatchObject({ width: 280, outerRadius: 130, innerRadius: 70, hoverOffset: 10 });
    // The source gallery's first slice path, from its running page.
    expect(scene.arcs[0]?.path).toMatch(
      /^M-125\.88\d*,-1\.47\d*A4,4,0,0,1,-129\.87\d*,-5\.6\d*A130,130/u,
    );
    expect(scene.arcs[0]?.startAngle).toBeCloseTo(-Math.PI / 2);
    // Every slice owns an equal pad on top of its value share, so the last one ends at the full turn.
    expect(scene.arcs.at(-1)?.endAngle).toBeCloseTo(-Math.PI / 2 + Math.PI * 2);
    expect(scene.arcs[0]?.grownPath).toContain('A140,140');
    // Chrome's middle points up and to the right: moving it along its direction lifts it.
    expect(scene.arcs[0]?.direction.y).toBeLessThan(0);
    const pie = PieGeometry.advancedPieScene({ data: PieGeometry.advancedPieData, size: 220 });
    expect(pie.outerRadius).toBe(100);
    expect(pie.arcs[0]?.path).toMatch(/^M-100,0A100,100,0,0,1,82\.29/u);
  });

  test('hit tests use the same angles as the drawing', () => {
    const scene = PieGeometry.advancedPieScene({ data: PieGeometry.advancedPieData, size: 220 });
    // 9 o'clock is where Chrome starts; 3 o'clock is inside Safari's turn after Chrome's 145 degrees.
    expect(PieGeometry.pieHit(scene, 20, 105)).toBe(0);
    expect(PieGeometry.pieHit(scene, 200, 115)).toBe(1);
    expect(PieGeometry.pieHit(scene, 110, 200)).toBe(2);
    expect(PieGeometry.pieHit(scene, 5, 5)).toBe(-1);
  });

  test('moves a path of absolute commands and sizes the donut hole text', () => {
    expect(PieGeometry.translatePath('M1,2A3,4,0,0,1,5,6L7,8Z', 10, 20)).toBe(
      'M11,22A3,4,0,0,1,15,26L17,28Z',
    );
    expect(PieGeometry.translatePath('', 1, 1)).toBe('');
    expect(PieGeometry.pieCenterMetrics(70)).toEqual({
      box: 124,
      value: 124 * 0.22,
      label: 124 * 0.09,
    });
    expect(PieGeometry.pieCenterMetrics(0).box).toBe(0);
    expect(
      PieGeometry.withPieColors([
        { label: 'a', value: 1 },
        { label: 'b', value: 1, color: 'red' },
      ]),
    ).toEqual([
      { label: 'a', value: 1, color: '#5e6ad2' },
      { label: 'b', value: 1, color: 'red' },
    ]);
  });
});
