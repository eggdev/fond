import { describe, expect, test } from 'bun:test';

import * as SwipeRowState from '@repo/design-system/ui/swipe-row-state';

const dualStageLeadingCaps = {
  hasLeadingPrimary: true,
  hasLeadingSecondary: true,
  hasTrailingPrimary: false,
  hasTrailingSecondary: false,
};

const bothEdgesCaps = {
  hasLeadingPrimary: true,
  hasLeadingSecondary: false,
  hasTrailingPrimary: true,
  hasTrailingSecondary: false,
};

describe('swipeRow gesture physics and dual-threshold actions', () => {
  test('claims only intentional horizontal drags toward enabled edges outside iOS back-edge', () => {
    expect(SwipeRowState.shouldClaimSwipeStart(12, 12, 100, dualStageLeadingCaps)).toBe(false);
    expect(SwipeRowState.shouldClaimSwipeStart(6, 0, 100, dualStageLeadingCaps)).toBe(false);
    expect(SwipeRowState.shouldClaimSwipeStart(12, 3, 100, dualStageLeadingCaps)).toBe(true);
    expect(
      SwipeRowState.shouldClaimSwipeStart(
        14,
        1,
        SwipeRowState.swipeEdgeGuard - 4,
        dualStageLeadingCaps,
      ),
    ).toBe(false);
    expect(SwipeRowState.shouldClaimSwipeStart(-14, 2, 200, dualStageLeadingCaps)).toBe(false);
    expect(SwipeRowState.shouldClaimSwipeStart(-14, 2, 200, bothEdgesCaps)).toBe(true);
  });

  test('tracks 1:1 on active edges and smoothly rubber-bands past softLimit or on disabled edges', () => {
    expect(SwipeRowState.applySwipeResistance(0, dualStageLeadingCaps)).toBe(0);
    expect(SwipeRowState.applySwipeResistance(80, dualStageLeadingCaps)).toBe(80);
    const overswiped = SwipeRowState.applySwipeResistance(240, dualStageLeadingCaps);
    expect(overswiped).toBeGreaterThan(168);
    expect(overswiped).toBeLessThan(212);
    expect(SwipeRowState.applySwipeResistance(360, dualStageLeadingCaps)).toBeGreaterThan(
      overswiped,
    );
    const disabledDrag = SwipeRowState.applySwipeResistance(-120, dualStageLeadingCaps);
    expect(disabledDrag).toBeLessThan(0);
    expect(Math.abs(disabledDrag)).toBeLessThan(18);
  });

  test('arms Stage 1 and Stage 2 with hysteresis to prevent boundary flicker', () => {
    expect(
      SwipeRowState.resolveArmedSwipeSlot(
        SwipeRowState.swipeShortThreshold - 1,
        dualStageLeadingCaps,
      ),
    ).toBeNull();
    expect(
      SwipeRowState.resolveArmedSwipeSlot(SwipeRowState.swipeShortThreshold, dualStageLeadingCaps),
    ).toBe('leadingPrimary');
    expect(
      SwipeRowState.resolveArmedSwipeSlot(
        SwipeRowState.swipeShortThreshold - 4,
        dualStageLeadingCaps,
        'leadingPrimary',
      ),
    ).toBe('leadingPrimary');
    expect(
      SwipeRowState.resolveArmedSwipeSlot(
        SwipeRowState.swipeShortThreshold - SwipeRowState.swipeHysteresis - 1,
        dualStageLeadingCaps,
        'leadingPrimary',
      ),
    ).toBeNull();
    expect(
      SwipeRowState.resolveArmedSwipeSlot(
        SwipeRowState.swipeLongThreshold,
        dualStageLeadingCaps,
        'leadingPrimary',
      ),
    ).toBe('leadingSecondary');
    expect(
      SwipeRowState.resolveArmedSwipeSlot(
        SwipeRowState.swipeLongThreshold - 4,
        dualStageLeadingCaps,
        'leadingSecondary',
      ),
    ).toBe('leadingSecondary');
    expect(SwipeRowState.resolveVisualStage(30, 'idle', dualStageLeadingCaps)).toBe(
      'previewLeading',
    );
    expect(SwipeRowState.resolveVisualStage(-30, 'idle', bothEdgesCaps)).toBe('previewTrailing');
  });

  test('commits on distance/flick and cancels when user flicks backward toward rest', () => {
    expect(SwipeRowState.resolveSwipeRelease(45, 0.1, dualStageLeadingCaps)).toBeNull();
    expect(SwipeRowState.resolveSwipeRelease(45, 0.7, dualStageLeadingCaps)).toBe('leadingPrimary');
    expect(SwipeRowState.resolveSwipeRelease(160, 0.2, dualStageLeadingCaps)).toBe(
      'leadingSecondary',
    );
    expect(SwipeRowState.resolveSwipeRelease(-45, -0.7, bothEdgesCaps)).toBe('trailingPrimary');
    expect(SwipeRowState.resolveSwipeRelease(-45, -0.7, dualStageLeadingCaps)).toBeNull();
    expect(SwipeRowState.resolveSwipeRelease(76, -0.6, dualStageLeadingCaps)).toBeNull();
    expect(SwipeRowState.resolveSwipeRelease(-76, 0.6, bothEdgesCaps)).toBeNull();
  });

  test('computes reveal progress and clamped native-driver spring velocity', () => {
    expect(SwipeRowState.trayRevealProgress(0)).toEqual({ opacity: 0.3, scale: 0.84 });
    expect(SwipeRowState.trayRevealProgress(SwipeRowState.swipeShortThreshold)).toEqual({
      opacity: 1,
      scale: 1,
    });
    expect(SwipeRowState.clampSpringVelocity(0.5)).toBe(500);
    expect(SwipeRowState.clampSpringVelocity(5)).toBe(1200);
    expect(SwipeRowState.clampSpringVelocity(-5)).toBe(-1200);
  });
});
