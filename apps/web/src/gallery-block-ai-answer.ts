import { blockAiAnswer } from '@repo/design-system/ui/web/block-ai-answer';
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

export function galleryBlockAiAnswer<M>(h: Html.H<M>) {
  return {
    'block-ai-answer': () =>
      h.div
        .class(stylex.props(stage.sheet).className)
        .children(blockAiAnswer(h, { key: 'ai-answer' })),
  };
}
