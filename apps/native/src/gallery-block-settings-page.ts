import { blockSettingsPage } from '@repo/design-system/ui/native/block-settings-page';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSettingsPage<M>(h: ThemedH<M>) {
  return {
    'block-settings-page': () => blockSettingsPage(h, { key: 'settings-page' }),
  };
}
