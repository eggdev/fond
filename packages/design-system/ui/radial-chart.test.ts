import { describe, expect, test } from 'bun:test';

import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as RadialChart from '@repo/design-system/ui/radial-chart';
import * as RadialChartGeometry from '@repo/design-system/ui/radial-chart-geometry';
import * as RadialSector from '@repo/design-system/ui/radial-sector';

const numbers = (path: string | undefined) =>
  (path ?? '').match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/gu)?.map(Number) ?? [];
const close = (path: string | undefined, golden: string) => {
  const got = numbers(path);
  const want = numbers(golden);
  expect(got).toHaveLength(want.length);
  for (const [i, value] of got.entries()) {
    expect(value).toBeCloseTo(want[i] ?? Number.NaN, 5);
  }
};
/** [inner, outer, start, end] of every bar of one series, rounded to a thousandth. */
const bars = (name: (typeof RadialChart.radialChartNames)[number], item = 0) =>
  RadialChartGeometry.radialChartGeometry(name).items[item]?.bars.map((bar) =>
    [bar.innerRadius, bar.outerRadius, bar.startAngle, bar.endAngle].map(
      (n) => Math.round(n * 1000) / 1000,
    ),
  );
// The page is a 960px stage in a 40px main, so the plot's origin is at (395, 115).
const at = (pageX: number, pageY: number) => [pageX - 395, pageY - 115] as const;

describe('radial chart geometry', () => {
  test('exports every radial variant through a typed demo factory', () => {
    const called: string[] = [];
    const demos = RadialChart.radialDemos((name) => {
      called.push(name);
      return name;
    });
    expect(Object.keys(demos)).toEqual([...RadialChart.radialChartNames]);
    for (const name of RadialChart.radialChartNames) {
      expect(demos[name]()).toBe(name);
    }
    expect(called).toEqual([...RadialChart.radialChartNames]);
  });

  test('lays bars out as the source does: radius slots, then angles scaled to the peak', () => {
    // Each expectation is what the source's own layout computes for that demo.
    expect(bars('chart-radial')).toEqual([
      [23.6, 35.6, 0, 360],
      [39.6, 51.6, 0, 261.818],
      [55.6, 67.6, 0, 244.8],
      [71.6, 83.6, 0, 226.473],
      [87.6, 99.6, 0, 117.818],
    ]);
    expect(bars('chart-radial-label')).toEqual([
      [23.6, 35.6, -90, 380],
      [39.6, 51.6, -90, 251.818],
      [55.6, 67.6, -90, 229.6],
      [71.6, 83.6, -90, 205.673],
      [87.6, 99.6, -90, 63.818],
    ]);
    expect(bars('chart-radial-grid')?.[0]).toEqual([24.4, 35.4, 0, 360]);
    expect(bars('chart-radial-shape')).toEqual([[59, 71, 0, 100]]);
    expect(bars('chart-radial-text')).toEqual([[78, 82, 0, 250]]);
    expect(bars('chart-radial-stacked', 0)).toEqual([[74, 86, 0, 56.066]]);
    expect(bars('chart-radial-stacked', 1)).toEqual([[74, 86, 56.066, 180]]);
  });

  test('draws the same shapes as the source, rounded corners included', () => {
    const stacked = RadialChartGeometry.radialChartGeometry('chart-radial-stacked');
    close(
      stacked.items[0]?.bars[0]?.path,
      'M 205.84553172563096,125 A5,5,0,0,0,210.83599664696618,119.69135802469135 A86,86,0,0,0,177.32186447218203,56.74736270183682 A5,5,0,0,0,170.1315105397572,57.92432067880502 L169.01283570257482,59.58692566911296 A5,5,0,0,0,170.1130422405697,66.34155286916834 A74,74,0,0,1,198.8516378474734,120.31645569620252 A5,5,0,0,0,203.8416133777081,125Z',
    );
    // A bar of 4px thickness rounds its corners to 2px, half of the thickness.
    const text = RadialChartGeometry.radialChartGeometry('chart-radial-text');
    close(
      text.items[0]?.bars[0]?.path,
      'M 204.97499609252884,125 A2,2,0,0,0,206.97437099484205,122.95 A82,82,0,1,0,95.03674401070145,201.32957022360185 A2,2,0,0,0,97.6469403739635,200.1519136755312 L97.6469403739635,200.1519136755312 A2,2,0,0,0,96.49836625408187,197.60617655415786 A78,78,0,1,1,202.9756211902156,123.05 A2,2,0,0,0,204.97499609252884,125Z',
    );
    const plain = RadialChartGeometry.radialChartGeometry('chart-radial');
    close(
      plain.items[0]?.bars[1]?.path,
      'M 176.6,125 A 51.6,51.6,0, 1,0, 117.65655434509848,176.07478640105614 L 119.3643324043779,164.19692909848493 A 39.6,39.6,0, 1,1, 164.6,125 Z',
    );
    // The track spans the chart's angles, however short the bar is.
    expect(plain.items[0]?.bars[4]?.track).toContain('A 99.6,99.6,0,1,0');
    expect(
      RadialSector.sectorPath({
        cx: 0,
        cy: 0,
        innerRadius: 1,
        outerRadius: 2,
        startAngle: 5,
        endAngle: 5,
      }),
    ).toBeUndefined();
  });

  test('lays out the grid, the discs, the row names and the totals', () => {
    const grid = RadialChartGeometry.radialChartGeometry('chart-radial-grid');
    expect(grid.rings).toEqual([30, 44, 58, 72, 86]);
    expect(grid.spokes).toHaveLength(14);
    expect(grid.spokes[0]?.from.x).toBeCloseTo(155, 6);
    expect(grid.spokes[0]?.to.x).toBeCloseTo(225, 6);
    expect(grid.spokes[1]?.from.x).toBeCloseTo(151.92195286074076, 6);
    expect(RadialChartGeometry.radialChartGeometry('chart-radial-shape').discs).toEqual([86, 74]);
    expect(RadialChartGeometry.radialChartGeometry('chart-radial-text').discs).toEqual([90, 80]);
    const label = RadialChartGeometry.radialChartGeometry('chart-radial-label');
    expect(label.labels.map((item) => item.text)).toEqual([
      'Chrome',
      'Safari',
      'Firefox',
      'Edge',
      'Other',
    ]);
    expect(numbers(label.labels[0]?.path).slice(0, 2)).toEqual([
      127.57980998533068, 154.48736306351566,
    ]);
    expect(RadialChartGeometry.radialChartGeometry('chart-radial-shape').center).toMatchObject({
      value: '1,260',
      size: 'large',
    });
    expect(RadialChartGeometry.radialChartGeometry('chart-radial-text').center?.value).toBe('200');
    expect(RadialChartGeometry.radialChartGeometry('chart-radial-stacked').center).toMatchObject({
      value: '1,830',
      size: 'medium',
    });
    expect(RadialChartGeometry.radialChartGeometry('chart-radial').center).toBeUndefined();
  });

  test('inspects the row whose radius tick is nearest, as the source tooltip does', () => {
    const scene = RadialChartGeometry.radialChartGeometry('chart-radial');
    // The midpoint (38) between the first two ticks splits the first row from the second.
    expect(RadialChartGeometry.radialHover(scene, 125 + 37, 125).index).toBe(0);
    expect(RadialChartGeometry.radialHover(scene, 125 + 39, 125).index).toBe(1);
    expect(RadialChartGeometry.radialHover(scene, ...at(547, 213)).index).toBe(1);
    const far = RadialChartGeometry.radialHover(scene, ...at(581, 179));
    expect(far.index).toBe(4);
    // The anchor is at the tick's radius along the pointer's angle.
    expect(far.x).toBeCloseTo(191.468, 2);
    expect(far.y).toBeCloseTo(58.532, 2);
    expect(RadialChartGeometry.radialHover(scene, 125 + 20, 125).index).toBe(-1);
    expect(RadialChartGeometry.radialHover(scene, 125 + 111, 125).index).toBe(-1);
    expect(
      RadialChartGeometry.radialHover(
        RadialChartGeometry.radialChartGeometry('chart-radial-shape'),
        125 + 65,
        125,
      ).index,
    ).toBe(-1);
  });

  test('keeps the angles of the chart and the spare radius slot of a stacked chart', () => {
    const scene = RadialChartGeometry.radialChartGeometry('chart-radial-stacked');
    expect(scene.ticks).toEqual([80, 95]);
    // The pointer must be on the upper half, and past the first tick's half it inspects nothing.
    expect(RadialChartGeometry.radialHover(scene, 125, 125 - 85)).toMatchObject({
      index: 0,
      x: 125,
      y: 45,
    });
    expect(RadialChartGeometry.radialHover(scene, 125, 125 + 85).index).toBe(-1);
    expect(RadialChartGeometry.radialHover(scene, ...at(587, 173)).index).toBe(-1);
    expect(RadialChartGeometry.radialHover(scene, ...at(453, 173)).index).toBe(-1);
    expect(RadialSector.angleWithin(350, -90, 380)).toBe(true);
    expect(RadialSector.angleWithin(45, 0, 180)).toBe(true);
    expect(RadialSector.angleWithin(200, 0, 180)).toBe(false);
  });

  test('says what the source tooltip says', () => {
    const palette = NativeTokens.nativeTokens.dark;
    const plain = RadialChartGeometry.radialChartGeometry('chart-radial');
    expect(RadialChartGeometry.radialTooltip(plain, 1)).toEqual({
      heading: '1',
      rows: [{ key: 'visitors', label: 'Visitors', color: palette.data2Fill, value: '200' }],
    });
    expect(
      RadialChartGeometry.radialTooltip(
        RadialChartGeometry.radialChartGeometry('chart-radial-simple'),
        0,
      ),
    ).toEqual({
      heading: undefined,
      rows: [{ key: 'visitors', label: 'Chrome', color: palette.data1Fill, value: '275' }],
    });
    expect(
      RadialChartGeometry.radialTooltip(
        RadialChartGeometry.radialChartGeometry('chart-radial-stacked'),
        0,
      )?.rows,
    ).toEqual([
      { key: 'mobile', label: 'Mobile', color: palette.data2Fill, value: '570' },
      { key: 'desktop', label: 'Desktop', color: palette.data1Fill, value: '1,260' },
    ]);
    expect(
      RadialChartGeometry.radialTooltip(
        RadialChartGeometry.radialChartGeometry('chart-radial-shape'),
        0,
      ),
    ).toBeUndefined();
    expect(RadialChartGeometry.radialTooltip(plain, -1)).toBeUndefined();
  });

  test('flips the tooltip to the left of an anchor near the edge, as the source does', () => {
    const scene = RadialChartGeometry.radialChartGeometry('chart-radial');
    const spot = RadialChartGeometry.radialTooltipSpot(
      scene,
      { x: 191.468, y: 58.532 },
      { width: 108, height: 54 },
    );
    expect(spot.x).toBeCloseTo(73.468, 2);
    expect(spot.y).toBeCloseTo(68.532, 2);
    expect(
      RadialChartGeometry.radialTooltipSpot(scene, { x: 20, y: 20 }, { width: 100, height: 50 }),
    ).toEqual({
      x: 30,
      y: 30,
    });
  });

  test('steps through the rows by arrow key and clears on Escape', () => {
    const scene = RadialChartGeometry.radialChartGeometry('chart-radial-grid');
    expect(RadialChartGeometry.radialKeyStep(scene, -1, 'ArrowRight')?.index).toBe(0);
    expect(RadialChartGeometry.radialKeyStep(scene, 4, 'ArrowRight')?.index).toBe(0);
    expect(RadialChartGeometry.radialKeyStep(scene, 0, 'ArrowLeft')?.index).toBe(4);
    expect(RadialChartGeometry.radialKeyStep(scene, 2, 'Escape')).toEqual({
      index: -1,
      x: 0,
      y: 0,
    });
    expect(RadialChartGeometry.radialKeyStep(scene, 2, 'a')).toBeUndefined();
    expect(
      RadialChartGeometry.radialKeyStep(
        RadialChartGeometry.radialChartGeometry('chart-radial-text'),
        -1,
        'ArrowRight',
      ),
    ).toBeUndefined();
    expect(
      RadialChartGeometry.radialSummary(
        RadialChartGeometry.radialChartGeometry('chart-radial-stacked'),
      ),
    ).toBe('January: Mobile 570, Desktop 1,260');
  });
});
