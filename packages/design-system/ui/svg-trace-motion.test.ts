import { expect, test } from 'bun:test';

import * as SvgTraceLength from '@repo/design-system/ui/svg-trace-length';
import * as SvgTraceMotion from '@repo/design-system/ui/svg-trace-motion';
import * as SvgTracePaths from '@repo/design-system/ui/svg-trace-paths';

const some = <T>(value: T | undefined): T => {
  if (value === undefined) {
    throw new Error('Expected a value');
  }
  return value;
};

test('pathLength measures lines, relative moves and closed shapes', () => {
  expect(SvgTraceLength.pathLength('M0 0L3 4')).toBe(5);
  expect(SvgTraceLength.pathLength('M0 0H10V10')).toBe(20);
  expect(SvgTraceLength.pathLength('M0 0h10v10z')).toBeCloseTo(20 + Math.hypot(10, 10), 6);
  expect(SvgTraceLength.pathLength('M0 0 10 0 10 10')).toBe(20);
});

test('pathLength measures curves and arcs', () => {
  expect(SvgTraceLength.pathLength('M0 0Q5 0 10 0')).toBeCloseTo(10, 6);
  expect(SvgTraceLength.pathLength('M0 0C0 0 10 0 10 0')).toBeCloseTo(10, 6);
  expect(SvgTraceLength.pathLength('M0 0C0 10 10 10 10 0S20 -10 20 0')).toBeGreaterThan(20);
  expect(SvgTraceLength.pathLength('M-10 0a10 10 0 1 0 20 0a10 10 0 1 0 -20 0Z')).toBeCloseTo(
    2 * Math.PI * 10,
    1,
  );
  expect(SvgTraceLength.pathLength('M0 0a10 10 0 0 1 20 0')).toBeCloseTo(Math.PI * 10, 1);
  expect(SvgTraceLength.pathLength(SvgTracePaths.SAMPLE_SIGNATURE)).toBeGreaterThan(900);
});

test('the logo outline is as long as its constant says', () => {
  expect(SvgTraceLength.pathLength(SvgTracePaths.LOGO_OUTLINE)).toBeCloseTo(
    SvgTracePaths.LOGO_OUTLINE_LENGTH,
    0,
  );
});

test('the lettering is two smooth strokes and the mark is a few dot layers', () => {
  expect(SvgTracePaths.HELLO_PATHS).toHaveLength(2);
  expect(SvgTracePaths.HELLO_PATHS.every((d) => d.startsWith('M') && d.includes('C'))).toBe(true);
  expect(SvgTracePaths.LOGO_DOT_LAYERS.map((layer) => layer.opacity)).toContain(1);
  expect(SvgTracePaths.LOGO_DOT_LAYERS.length).toBeLessThanOrEqual(5);
  expect(SvgTracePaths.LOGO_DOT_LAYERS.every((layer) => layer.d.length > 0)).toBe(true);
});

test('easeAt follows CSS cubic-bezier easing', () => {
  expect(SvgTraceMotion.easeAt([0.25, 0.1, 0.25, 1], 0)).toBe(0);
  expect(SvgTraceMotion.easeAt([0.25, 0.1, 0.25, 1], 1)).toBe(1);
  expect(SvgTraceMotion.easeAt([0.25, 0.1, 0.25, 1], 0.5)).toBeCloseTo(0.8024, 3);
  expect(SvgTraceMotion.easeAt([0, 0, 1, 1], 0.3)).toBeCloseTo(0.3, 5);
});

test('strokes follow their delay and duration, and native turns them into dashes', () => {
  const strokes = SvgTraceMotion.signatureStrokes(['M0 0L10 0', 'M0 5L10 5'], 2, 1);
  expect(strokes.map((stroke) => stroke.delay)).toEqual([0, 3]);
  expect(SvgTraceMotion.traceSeconds(strokes)).toBe(5);
  expect(SvgTraceMotion.strokeProgress(some(strokes[1]), 2000)).toBe(0);
  expect(SvgTraceMotion.strokeProgress(some(strokes[0]), 2000)).toBe(1);
  expect(SvgTraceMotion.SIGNATURE_EASE).toEqual([0.2, 0.2, 0.8, 0.9]);
  const [start, end] = [
    SvgTraceMotion.nativeStroke(some(strokes[0]), 0),
    SvgTraceMotion.nativeStroke(some(strokes[0]), 5000),
  ];
  expect(start).toMatchObject({ dasharray: [10, 10], dashoffset: 10, visible: false });
  expect(end).toMatchObject({ dashoffset: 0, visible: true });
  const hello = SvgTraceMotion.helloStrokes(1);
  expect(hello[1]?.delay).toBeCloseTo(0.8, 6);
  expect(hello[1]?.duration).toBeCloseTo(2.1, 6);
  expect(SvgTraceMotion.cssSeconds(some(hello[1]).duration)).toBe('2.1s');
});

test('the loader loops while loading, closes the outline, fades the logo in, then settles', () => {
  expect(SvgTraceMotion.logoFrame(true, 0)).toMatchObject({
    phase: 'loop',
    dash: 0.18,
    offset: -0,
    fill: 0,
  });
  expect(SvgTraceMotion.logoFrame(true, 600).offset).toBeCloseTo(-0.5, 6);
  expect(SvgTraceMotion.logoFrame(true, 1200 + 300).offset).toBeCloseTo(-0.25, 6);
  const closing = SvgTraceMotion.logoFrame(false, SvgTraceMotion.LOGO_CLOSE_MS / 2);
  expect(closing.phase).toBe('closingOutline');
  expect(closing.dash).toBeGreaterThan(0.18);
  expect(closing.dash).toBeLessThan(1);
  expect(closing.fill).toBe(0);
  const fading = SvgTraceMotion.logoFrame(
    false,
    SvgTraceMotion.LOGO_CLOSE_MS + SvgTraceMotion.LOGO_FADE_MS / 2,
  );
  expect(fading.phase).toBe('fadingFill');
  expect(fading.dash).toBe(1);
  expect(fading.fill).toBeGreaterThan(0.5);
  expect(
    SvgTraceMotion.logoFrame(false, SvgTraceMotion.LOGO_CLOSE_MS + SvgTraceMotion.LOGO_FADE_MS),
  ).toMatchObject({ phase: 'done', fill: 1 });
  expect(SvgTraceMotion.logoSettled(true, 99_999)).toBe(false);
  expect(
    SvgTraceMotion.logoSettled(
      false,
      SvgTraceMotion.LOGO_CLOSE_MS + SvgTraceMotion.LOGO_FADE_MS - 1,
    ),
  ).toBe(false);
  expect(
    SvgTraceMotion.logoSettled(false, SvgTraceMotion.LOGO_CLOSE_MS + SvgTraceMotion.LOGO_FADE_MS),
  ).toBe(true);
});
