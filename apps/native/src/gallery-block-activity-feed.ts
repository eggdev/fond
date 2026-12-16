import { blockActivityFeed } from '@repo/design-system/ui/native/block-activity-feed';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockActivityFeed<M>(h: ThemedH<M>) {
  return {
    'block-activity-feed': () => blockActivityFeed(h, { key: 'activity-feed' }),
  };
}
