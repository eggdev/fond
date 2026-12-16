import { color } from '@repo/design-system/ui/tokens.stylex';
import { blockAiSearchBar } from '@repo/design-system/ui/web/block-ai-search-bar';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

const wrap = stylex.create({
  well: {
    borderRadius: 'calc(var(--spacing) * 3.6)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
  },
});

/** The person asked for less motion: the answer arrives whole. */
const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function galleryBlockAiSearchBar<M>(h: Html.H<M>) {
  return {
    'block-ai-search-bar': () =>
      blockFrame(h).children(
        h.div
          .class(stylex.props(wrap.well).className)
          .children(blockAiSearchBar(h, { key: 'ai-search-bar', reducedMotion: reduced() })),
      ),
  };
}
