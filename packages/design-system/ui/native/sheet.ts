import type { OverlayOptions } from '@repo/design-system/ui/disclosure-options';
import type { Parts } from '@repo/design-system/ui/native/internal/overlay';
import * as Overlay from '@repo/design-system/ui/native/internal/overlay';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import type { View } from 'effect/ui';

export function sheet<M, R = never>(
  h: ThemedH<M>,
  options: OverlayOptions<M, Parts<M>, View.Content<M, R>>,
) {
  return Overlay.renderOverlay(h, 'sheet', options);
}
export function sheetHeader<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return Overlay.header(h, true);
}
export function sheetFooter<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return Overlay.footer(h);
}
