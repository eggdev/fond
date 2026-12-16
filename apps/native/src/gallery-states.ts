import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { View } from 'effect/ui';

/** A component's live demo, then each designed state under a caption. */
export function galleryStates<M, R = never>(
  h: ThemedH<M>,
  live: Exclude<View.Content<M, R>, View.Text>,
  states: ReadonlyArray<{
    readonly label: string;
    readonly view: Exclude<View.Content<M, R>, View.Text>;
  }>,
) {
  return h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 8, width: '100%' }).children(
    live,
    ...states.map((state) =>
      h.view
        .key(state.label)
        .style({ gap: NativeTokens.nativeMetrics.spacing * 2, width: '100%' })
        .children(Typography.muted(h).children(state.label), state.view),
    ),
  );
}
