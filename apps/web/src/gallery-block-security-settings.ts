import { blockSecuritySettings } from '@repo/design-system/ui/web/block-security-settings';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSecuritySettings<M>(h: Html.H<M>) {
  return {
    'block-security-settings': () =>
      blockFrame(h).children(blockSecuritySettings(h, { key: 'security-settings' })),
  };
}
