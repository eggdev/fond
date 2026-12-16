import { color } from '@repo/design-system/ui/tokens.stylex';
import { blockAiSetupWizard } from '@repo/design-system/ui/web/block-ai-setup-wizard';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

const wrap = stylex.create({
  well: {
    borderRadius: 'calc(var(--spacing) * 3.6)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
  },
});

/** The person asked for less motion: syncs and answers arrive whole. */
const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function galleryBlockAiSetupWizard<M>(h: Html.H<M>) {
  return {
    'block-ai-setup-wizard': () =>
      blockFrame(h).children(
        h.div
          .class(stylex.props(wrap.well).className)
          .children(blockAiSetupWizard(h, { key: 'ai-setup-wizard', reducedMotion: reduced() })),
      ),
  };
}
