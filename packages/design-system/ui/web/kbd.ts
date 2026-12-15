import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import { kbd as kbdStyles } from '@repo/design-system/ui/styles/kbd';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function kbd<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.kbd.class(stylex.props(kbdStyles.key).className, options.className);
}
