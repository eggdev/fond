import { agentChat } from '@repo/design-system/ui/native/agent-chat';
import { imageGeneration } from '@repo/design-system/ui/native/image-generation';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryAgentChat<M>(h: ThemedH<M>) {
  return {
    'agent-chat': () => agentChat(h, { key: 'gallery-agent-chat', tabs: ['Flavors', 'Suppliers'] }),
    'image-generation': () =>
      h.view.children(
        imageGeneration(h, { key: 'gallery-image-shimmer', initialStage: 'shimmer' }),
        imageGeneration(h, {
          key: 'gallery-image-progress',
          initialStage: 'progress',
          initialProgress: 64,
          prompt: 'misty cedar pines over still water',
        }),
        imageGeneration(h, {
          key: 'gallery-image-revealed',
          initialStage: 'revealed',
          prompt: 'warm amber light across a mountain ridge',
        }),
      ),
  };
}
