import { blockSettingsCommand } from '@repo/design-system/ui/native/block-settings-command';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSettingsCommand<M>(h: ThemedH<M>) {
  return {
    'block-settings-command': () => blockSettingsCommand(h, { key: 'settings-command' }),
  };
}
