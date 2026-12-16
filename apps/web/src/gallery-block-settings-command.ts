import { blockSettingsCommand } from '@repo/design-system/ui/web/block-settings-command';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSettingsCommand<M>(h: Html.H<M>) {
  return {
    'block-settings-command': () =>
      blockFrame(h).children(blockSettingsCommand(h, { key: 'settings-command' })),
  };
}
