import { expect, test } from 'bun:test';

import * as TestingMotion from '@repo/journeys/testing/motion';
import type { Motion, MotionFrame } from '@repo/journeys/testing/motion';
import * as Steps from '@repo/journeys/testing/steps';

/** Frames 16 ms apart whose `x` takes each value in turn. */
const slide = (...xs: number[]): MotionFrame[] =>
  xs.map((x, index) => ({ t: index * 16, x, y: 0, width: 100, height: 40 }));
const box = (x: number) => ({ x, y: 0, width: 100, height: 40 });

test('a slide that eases onto its target is monotonic, animated and on target', () => {
  expect(TestingMotion.motionOf(slide(0, 0, 40, 70, 90, 98, 100, 100, 100), 'x', box(100))).toEqual(
    {
      frames: 9,
      between: 4,
      steps: 5,
      durationMs: 80,
      from: 0,
      to: 100,
      reversalPx: 0,
      offTargetPx: 0,
    },
  );
});

test('an overshoot shows as a reversal, and a short landing as distance from the target', () => {
  const spring = TestingMotion.motionOf(slide(0, 60, 104, 101, 100), 'x', box(100));
  expect(spring.reversalPx).toBe(4);
  const short = TestingMotion.motionOf(slide(0, 50, 97, 97), 'x', box(100));
  expect(short.offTargetPx).toBe(3);
});

/** Frames 16 ms apart of a button 32px tall whose width takes each value in turn. */
const press = (...widths: number[]): MotionFrame[] =>
  widths.map((width, index) => ({ t: index * 16, x: 0, y: 0, width, height: 32 }));
const pressed = { x: 0, y: 0, width: 46.1, height: 32 };

test('a jump has no frame between its ends, and a press of about 1px still counts each step', () => {
  expect(TestingMotion.motionOf(slide(0, 0, 100, 100), 'x', box(100))).toMatchObject({
    between: 0,
    steps: 1,
  });
  expect(
    TestingMotion.motionOf(press(47, 47, 46.8, 46.5, 46.3, 46.1, 46.1), 'width', pressed),
  ).toMatchObject({
    between: 3,
    steps: 4,
  });
});

// The Tablet flake of notes-crud: the box at rest settled 0.23px before the press jumped.
test('a resting box that settles before a jump is two steps', () => {
  const apart = TestingMotion.motionOf(press(47.2, 47.2, 47, 47, 47, 46.1, 46.1), 'width', pressed);
  expect(apart).toMatchObject({ between: 3, steps: 2 });
  const together = TestingMotion.motionOf(press(47.2, 47.2, 46.3, 46.1, 46.1), 'width', pressed);
  expect(together).toMatchObject({ between: 1, steps: 2 });
  // A script that moves the box every other frame steps each time, with still frames between.
  const stepped = TestingMotion.motionOf(
    press(47, 47, 46.7, 46.7, 46.4, 46.4, 46.1, 46.1),
    'width',
    pressed,
  );
  expect(stepped).toMatchObject({ between: 4, steps: 3 });
});

const report = (run: Partial<Motion['run']>, reduced: Partial<Motion['reduced']> = {}): Motion => {
  const still = {
    frames: 4,
    between: 0,
    steps: 1,
    durationMs: 0,
    from: 0,
    to: 100,
    reversalPx: 0,
    offTargetPx: 0,
    transitions: 0,
  };
  return {
    name: 'the sheet',
    axis: 'x',
    run: { ...still, frames: 12, between: 6, steps: 7, durationMs: 150, ...run },
    reduced: { ...still, ...reduced },
  };
};

test('each broken rule is one sentence with the numbers that broke it', () => {
  expect(TestingMotion.motionProblems(report({}))).toEqual([]);
  const jump = { between: 0, steps: 1 };
  expect(
    TestingMotion.motionProblems(report({ offTargetPx: 3, reversalPx: 4, ...jump }), false),
  ).toEqual([
    'the sheet ends 3px from the box it ends on with no motion.',
    'the sheet moves back 4px on x: an overshoot or a bounce.',
    'the sheet jumps from 0 to 100 on x with no animation.',
  ]);
  expect(TestingMotion.motionProblems(report({}, { between: 5, steps: 6 }))).toEqual([
    'the sheet still animates with reduced motion (0 transitions, 6 frames that moved). Zero its speed token under prefers-reduced-motion.',
  ]);
  expect(TestingMotion.motionProblems(report(jump), true)).toEqual([]);
  // A busy runner can skip every frame of a short press, and the transition still counts.
  expect(TestingMotion.motionProblems(report({ ...jump, transitions: 1 }))).toEqual([]);
  expect(TestingMotion.motionProblems(report({}, { transitions: 1 }))).toHaveLength(1);
});

test('reduced motion allows the jump and one settle of the layout, and no more', () => {
  // Frames between the ends alone, as a resting box that settles before the jump leaves, are no animation.
  expect(TestingMotion.motionProblems(report({}, { between: 6, steps: 2 }))).toEqual([]);
  expect(TestingMotion.motionProblems(report({}, { between: 2, steps: 3 }))).toHaveLength(1);
  // 3 steps with no transition are a script animation, so the full run animates.
  expect(TestingMotion.motionProblems(report({ between: 2, steps: 3 }))).toEqual([]);
  expect(TestingMotion.motionProblems(report({ between: 1, steps: 2 }))).toEqual([
    'the sheet jumps from 0 to 100 on x with no animation.',
  ]);
});

test('the motion step presses its target, on web only', () => {
  expect(Steps.motion('the Add press', Steps.button('Add'), 'width')).toEqual({
    do: 'motion',
    name: 'the Add press',
    target: { kind: 'button', name: 'Add' },
    axis: 'width',
    only: 'web',
    why: 'a device has no frame sampler',
  });
});
