import { color } from '@repo/design-system/ui/tokens.stylex';
import { blockAiInlineEdit } from '@repo/design-system/ui/web/block-ai-inline-edit';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

const layout = stylex.create({
  wrap: {
    overflow: 'hidden',
    borderRadius: 'calc(var(--spacing) * 3.6)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
  },
});

export function galleryBlockAiInlineEdit<M>(h: Html.H<M>) {
  return {
    'block-ai-inline-edit': () =>
      blockFrame(h).children(
        h.div
          .class(stylex.props(layout.wrap).className)
          .children(blockAiInlineEdit(h, { key: 'ai-inline-edit' })),
      ),
  };
}
