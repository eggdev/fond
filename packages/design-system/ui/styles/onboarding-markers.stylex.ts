import { color, radius, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/**
 * The dots and segments of an onboarding progress bar, which both hosts draw.
 * The other shapes are web only: `web/internal/onboarding-shapes.stylex.ts`.
 */
export const onboardingMarkers = stylex.create({
  dots: {
    display: 'flex',
    height: space[8],
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[1],
  },
  dot: { height: space[2], borderRadius: radius.pill, backgroundColor: color.surface },
  segments: {
    display: 'flex',
    height: space[8],
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 1.5)',
  },
  segment: {
    height: space[2],
    flex: 1,
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: color.surface,
  },
  segmentFill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.accent },
});
