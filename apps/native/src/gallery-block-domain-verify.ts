import { blockDomainVerify } from '@repo/design-system/ui/native/block-domain-verify';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockDomainVerify<M>(h: ThemedH<M>) {
  return {
    'block-domain-verify': () => blockDomainVerify(h, { key: 'domain-verify' }),
  };
}
