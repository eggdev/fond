import { blockGoalTracker } from '@repo/design-system/ui/native/block-goal-tracker';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockGoalTracker<M>(h: ThemedH<M>) {
  return {
    'block-goal-tracker': () => blockGoalTracker(h, { key: 'goal-tracker' }),
  };
}
