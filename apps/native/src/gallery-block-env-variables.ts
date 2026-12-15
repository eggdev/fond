import { blockEnvVariables } from '@repo/design-system/ui/native/block-env-variables';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockEnvVariables<M>(h: ThemedH<M>) {
  return {
    'block-env-variables': () => blockEnvVariables(h, { key: 'env-variables' }),
  };
}
