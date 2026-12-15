import { blockIntegrations } from '@repo/design-system/ui/native/block-integrations';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockIntegrations<M>(h: ThemedH<M>) {
  return {
    'block-integrations': () => blockIntegrations(h, { key: 'integrations' }),
  };
}
