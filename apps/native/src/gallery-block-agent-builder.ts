import { agentBuilder } from '@repo/design-system/ui/native/block-agent-builder';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAgentBuilder<M>(h: ThemedH<M>) {
  return {
    'block-agent-builder': () => agentBuilder(h, { key: 'agent-builder' }),
  };
}
