import { blockCallInsights } from '@repo/design-system/ui/native/block-call-insights';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockCallInsights<M>(h: ThemedH<M>) {
  return {
    'block-call-insights': () => blockCallInsights(h, { key: 'call-insights' }),
  };
}
