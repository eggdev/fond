import type { OverlayOptions } from '@repo/design-system/ui/disclosure-options';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import type { Parts } from '@repo/design-system/ui/web/internal/overlay';
import * as Overlay from '@repo/design-system/ui/web/internal/overlay';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function alertDialog<M, R = never>(
  h: Html.H<M>,
  options: OverlayOptions<M, Parts<M>, View.Content<M, R>>,
) {
  return Overlay.renderOverlay(h, 'alert', options);
}
export function alertDialogHeader<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return Overlay.header(h, options, true);
}
export function alertDialogFooter<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return Overlay.footer(h, options);
}
