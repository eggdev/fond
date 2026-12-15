import { SafeArea } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import { screen as screenStyles } from '@repo/design-system/ui/native/styles/screen';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ScreenOptions } from '@repo/design-system/ui/screen-options';

/** A page of the stack. It insets past the home indicator and fills that inset in the theme. */
export function screen<M>(
  h: ThemedH<M>,
  options?: { readonly insetBottom?: true | undefined },
): Native.ViewElement<M, never, Native.ViewEvents, 'safeArea'>;
export function screen<M>(
  h: ThemedH<M>,
  options: { readonly insetBottom: false },
): Native.ViewElement<M, never, Native.ViewEvents, 'view'>;
export function screen<M>(
  h: ThemedH<M>,
  options?: ScreenOptions,
): Native.ViewElement<M, never, Native.ViewEvents, 'safeArea' | 'view'>;
export function screen<M>(h: ThemedH<M>, options: ScreenOptions = {}) {
  const style = screenStyles(h.reads.theme).root.view;
  return options.insetBottom === false ? h.view.style(style) : SafeArea(h).style(style);
}
