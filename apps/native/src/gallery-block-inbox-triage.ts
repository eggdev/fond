import { blockInboxTriage } from '@repo/design-system/ui/native/block-inbox-triage';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockInboxTriage<M>(h: ThemedH<M>) {
  return {
    'block-inbox-triage': () => blockInboxTriage(h, { key: 'inbox-triage' }),
  };
}
