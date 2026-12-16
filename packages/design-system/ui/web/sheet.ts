import type { OverlayOptions } from '@repo/design-system/ui/disclosure-options';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import type { Parts } from '@repo/design-system/ui/web/internal/overlay';
import * as Overlay from '@repo/design-system/ui/web/internal/overlay';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function sheet<M, R = never>(
  h: Html.H<M>,
  options: OverlayOptions<M, Parts<M>, View.Content<M, R>>,
) {
  return Overlay.renderOverlay(h, 'sheet', options);
}
export function sheetHeader<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return Overlay.header(h, options, true);
}
export function sheetFooter<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return Overlay.footer(h, options);
}
