import { agentBuilder } from '@repo/design-system/ui/web/block-agent-builder';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const stage = stylex.create({
  sheet: {
    width: 1056,
    maxWidth: '100%',
    boxSizing: 'border-box',
    padding: 24,
    backgroundColor: 'var(--surface)',
    color: 'var(--fg)',
  },
});

export function galleryBlockAgentBuilder<M>(h: Html.H<M>) {
  return {
    'block-agent-builder': () =>
      h.div
        .class(stylex.props(stage.sheet).className)
        .children(agentBuilder(h, { key: 'agent-builder' })),
  };
}
