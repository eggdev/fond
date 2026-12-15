import { expect, test } from 'bun:test';

import { gaugeGeometry } from '@repo/design-system/ui/gauge-chart';
import * as GaugeLayout from '@repo/design-system/ui/gauge-layout';
import * as GaugeSpring from '@repo/design-system/ui/gauge-spring';

test('a gauge pins its box with a width and height, or a width for a track, else it fills its parent', () => {
  expect(GaugeLayout.gaugeMode({ value: 1 })).toBe('arc-responsive');
  expect(GaugeLayout.gaugeMode({ value: 1, width: 260 })).toBe('arc-responsive');
  expect(GaugeLayout.gaugeMode({ value: 1, width: 260, height: 190 })).toBe('arc');
  expect(GaugeLayout.gaugeMode({ value: 1, orientation: 'linear' })).toBe('linear-responsive');
  expect(GaugeLayout.gaugeMode({ value: 1, orientation: 'linear', width: 420 })).toBe('linear');
  expect(GaugeLayout.gaugeMinWidth({ value: 1 })).toBe(300);
  expect(GaugeLayout.gaugeMinWidth({ value: 1, orientation: 'linear' })).toBe(200);
  expect(GaugeLayout.gaugeMinWidth({ value: 1, minWidth: 120 })).toBe(120);
});

test('a responsive gauge draws nothing until its box is measured', () => {
  expect(GaugeLayout.gaugeResponsiveSize({ value: 1 }, { width: 0, height: 0 })).toBeUndefined();
  expect(GaugeLayout.gaugeResponsiveSize({ value: 1 }, { width: 320, height: 0 })).toBeUndefined();
  expect(GaugeLayout.gaugeResponsiveSize({ value: 1 }, { width: 320, height: 240 })).toEqual({
    width: 320,
    height: 240,
  });
  expect(
    GaugeLayout.gaugeResponsiveSize(
      { value: 1, orientation: 'linear' },
      { width: 420, height: 99 },
    ),
  ).toEqual({
    width: 420,
    height: 24,
  });
  expect(
    GaugeLayout.gaugeResponsiveSize(
      { value: 1, orientation: 'linear', linearHeight: 16 },
      { width: 420, height: 0 },
    ),
  ).toEqual({ width: 420, height: 16 });
});

test('the center statistic sits in the donut hole less 16px, 8% of the size below the middle', () => {
  expect(GaugeLayout.gaugeCenterBox(243.8095238095238)).toEqual({
    size: 88,
    offset: 243.8095238095238 * 0.08,
  });
  // The hole never shrinks below a 52px radius.
  expect(GaugeLayout.gaugeCenterBox(190).size).toBe(88);
  expect(GaugeLayout.gaugeCenterBox(400).size).toBe(144);
});

const slots = (uniformWidth?: boolean) =>
  gaugeGeometry({
    value: 50,
    orientation: 'linear',
    width: 420,
    totalNotches: 4,
    ...(uniformWidth === undefined ? {} : { uniformWidth }),
  }).notches.map((n) => n.d);

test('a linear track is made of rectangles unless told otherwise, and an arc of wedges', () => {
  expect(slots()).toEqual(slots(true));
  expect(slots()).not.toEqual(slots(false));
  const arc = gaugeGeometry({ value: 50, width: 260, height: 190, totalNotches: 4 });
  expect(arc.notches).toHaveLength(4);
  expect(arc.notches.filter((n) => n.active)).toHaveLength(2);
});

test('notches enter in order: the track first, then the lit notches after 0.3s', () => {
  const { notches } = gaugeGeometry({ value: 50, width: 260, height: 190, totalNotches: 30 });
  expect(notches[0]?.delay).toBe(0);
  expect(notches[10]?.delay).toBeCloseTo(0.15, 10);
  expect(notches[0]?.activeDelay).toBeCloseTo(0.3, 10);
  expect(notches[10]?.activeDelay).toBeCloseTo(0.5, 10);
});

test('the center statistic is written to whole numbers with its prefix and suffix', () => {
  const scene = gaugeGeometry({ value: 1, centerValue: 72.4, prefix: '~', suffix: '%' });
  expect(scene.display).toBe('~72%');
  expect(gaugeGeometry({ value: 1, centerValue: 1234.6 }).display).toBe('1,235');
  expect(gaugeGeometry({ value: 91 }).display).toBe('91');
});

test('the entry spring starts at nothing, overshoots by a tenth and rests at one', () => {
  expect(GaugeSpring.gaugeSpring(-1)).toBe(0);
  expect(GaugeSpring.gaugeSpring(0)).toBe(0);
  expect(GaugeSpring.gaugeSpring(GaugeSpring.gaugeSpringSeconds)).toBe(1);
  expect(GaugeSpring.gaugeSpring(5)).toBe(1);
  const samples = globalThis.Array.from({ length: 80 }, (_, i) => GaugeSpring.gaugeSpring(i / 100));
  const peak = Math.max(...samples);
  expect(peak).toBeGreaterThan(1.09);
  expect(peak).toBeLessThan(1.12);
  // It rises monotonically to its first crossing of 1.
  const crossing = samples.findIndex((v) => v >= 1);
  expect(samples.slice(0, crossing).every((v, i, all) => i === 0 || v >= (all[i - 1] ?? 0))).toBe(
    true,
  );
  // And it is within a hundredth of rest by half a second.
  expect(Math.abs(GaugeSpring.gaugeSpring(0.5) - 1)).toBeLessThan(0.01);
});
