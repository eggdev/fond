import { color } from '@repo/design-system/ui/tokens.stylex';
import { blockAiInsightCard } from '@repo/design-system/ui/web/block-ai-insight-card';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

const wrap = stylex.create({
  well: {
    overflow: 'hidden',
    borderRadius: 'calc(var(--spacing) * 3.6)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
  },
});

/** The person asked for less motion: the explanation arrives whole. */
const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function galleryBlockAiInsightCard<M>(h: Html.H<M>) {
  return {
    'block-ai-insight-card': () =>
      blockFrame(h).children(
        h.div
          .class(stylex.props(wrap.well).className)
          .children(blockAiInsightCard(h, { key: 'ai-insight-card', reducedMotion: reduced() })),
      ),
  };
}
