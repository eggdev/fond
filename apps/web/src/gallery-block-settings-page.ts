import { blockSettingsPage } from '@repo/design-system/ui/web/block-settings-page';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSettingsPage<M>(h: Html.H<M>) {
  return {
    'block-settings-page': () =>
      blockFrame(h).children(blockSettingsPage(h, { key: 'settings-page' })),
  };
}
