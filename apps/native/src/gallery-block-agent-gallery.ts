import { agentGallery } from '@repo/design-system/ui/native/block-agent-gallery';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAgentGallery<M>(h: ThemedH<M>) {
  return {
    'block-agent-gallery': () => agentGallery(h, { key: 'agent-gallery' }),
  };
}
