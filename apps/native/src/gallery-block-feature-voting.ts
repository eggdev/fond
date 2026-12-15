import { blockFeatureVoting } from '@repo/design-system/ui/native/block-feature-voting';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockFeatureVoting<M>(h: ThemedH<M>) {
  return {
    'block-feature-voting': () => blockFeatureVoting(h, { key: 'feature-voting' }),
  };
}
