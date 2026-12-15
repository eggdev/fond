import { blockApiKeys } from '@repo/design-system/ui/native/block-api-keys';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockApiKeys<M>(h: ThemedH<M>) {
  return {
    'block-api-keys': () => blockApiKeys(h, { key: 'api-keys' }),
  };
}
