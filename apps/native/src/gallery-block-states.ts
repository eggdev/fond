import type * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** A block page: the live block, then each of its states, with room between them, as on web. */
export function blockStates<M, R>(
  h: ThemedH<M>,
  ...blocks: ReadonlyArray<Native.NoTextInput<M, R>>
) {
  return h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 6 }).children(...blocks);
}
