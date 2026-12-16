import type { OnboardingDirection } from '@repo/design-system/ui/ix-onboarding-options';
import * as IxOnboardingOptions from '@repo/design-system/ui/ix-onboarding-options';

export type OnboardingNavigationIntent = 'list' | 'panel';

export type OnboardingNavigationState = {
  readonly index: number;
  readonly furthest: number;
  readonly listSeq: number;
  readonly focusPending: boolean;
};

export type OnboardingNavigationChange = {
  readonly state: OnboardingNavigationState;
  readonly change?: { readonly index: number; readonly direction: OnboardingDirection };
};

export function createOnboardingNavigation(
  index: number,
  total: number,
): OnboardingNavigationState {
  const start = IxOnboardingOptions.clampOnboardingIndex(index, total);
  return { index: start, furthest: start, listSeq: 0, focusPending: false };
}

/** Select only reached steps from the list, while panel navigation may advance. */
export function navigateOnboarding(
  state: OnboardingNavigationState,
  target: number,
  total: number,
  intent: OnboardingNavigationIntent,
): OnboardingNavigationChange {
  const current = IxOnboardingOptions.clampOnboardingIndex(state.index, total);
  const next = IxOnboardingOptions.clampOnboardingIndex(target, total);
  if (next === current) {
    return { state };
  }
  const direction: OnboardingDirection = next > current ? 1 : -1;
  return {
    state: {
      index: next,
      furthest: Math.max(state.furthest, current, next),
      listSeq: intent === 'list' ? state.listSeq + 1 : state.listSeq,
      focusPending: state.focusPending || intent === 'panel',
    },
    change: { index: next, direction },
  };
}

/** Keyboard navigation follows the reached-step boundary, including End. */
export function navigateOnboardingKey(
  state: OnboardingNavigationState,
  key: string,
  total: number,
): OnboardingNavigationChange {
  const current = IxOnboardingOptions.clampOnboardingIndex(state.index, total);
  const furthest = Math.max(state.furthest, current);
  let target = current;
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    target = current + 1;
  } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
    target = current - 1;
  } else if (key === 'Home') {
    target = 0;
  } else if (key === 'End') {
    target = furthest;
  } else {
    return { state };
  }
  return navigateOnboarding(
    state,
    Math.min(IxOnboardingOptions.clampOnboardingIndex(target, total), furthest),
    total,
    'list',
  );
}
