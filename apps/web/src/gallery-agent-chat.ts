import { space } from '@repo/design-system/ui/tokens.stylex';
import { agentChat } from '@repo/design-system/ui/web/agent-chat';
import { imageGeneration } from '@repo/design-system/ui/web/image-generation';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  chatWrap: {
    width: '100%',
    maxWidth: 'calc(var(--spacing) * 95)',
  },
  imageRow: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: space[6],
  },
});

export function galleryAgentChat<M>(h: Html.H<M>) {
  return {
    'agent-chat': () =>
      h.div
        .class(stylex.props(layout.chatWrap).className)
        .children(agentChat(h, { key: 'gallery-agent-chat', tabs: ['Flavors', 'Suppliers'] })),
    'image-generation': () =>
      h.div.class(stylex.props(layout.imageRow).className).children(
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
