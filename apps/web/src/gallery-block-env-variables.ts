import { color } from '@repo/design-system/ui/tokens.stylex';
import { blockEnvVariables } from '@repo/design-system/ui/web/block-env-variables';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

const shell = stylex.create({
  box: {
    overflow: 'hidden',
    borderRadius: 'calc(var(--spacing) * 3.6)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
  },
});

export function galleryBlockEnvVariables<M>(h: Html.H<M>) {
  return {
    'block-env-variables': () =>
      blockFrame(h).children(
        h.div
          .class(stylex.props(shell.box).className)
          .children(blockEnvVariables(h, { key: 'env-variables' })),
      ),
  };
}
