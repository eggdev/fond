import { AccessibilityInfo, Appearance, SafeArea } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const ThemeMessage = UiSchema.TaggedEnum({
  ChangedMotion: { reduced: Schema.Boolean },
  ChangedScheme: { scheme: Schema.Literals(['light', 'dark']) },
});
/** Shares the palette of the device's appearance with each component below it that reads `theme`. */
export const NativeThemeProvider = Component.define({
  name: 'NativeThemeProvider',
  model: Schema.Struct({ scheme: Schema.Literals(['light', 'dark']), reduced: Schema.Boolean }),
  message: ThemeMessage,
  shares: ({ model }) => ({
    ...NativeTokens.nativeTokens[model.scheme],
    reducedMotion: model.reduced,
  }),
}).make({
  init: () => ({ scheme: 'light', reduced: true }),
  update: {
    ChangedMotion: ($, { reduced }) => $.evolve({ reduced }),
    ChangedScheme: ($, { scheme }) => $.evolve({ scheme }),
  },
  subscriptions: () => [
    AccessibilityInfo.onChange('reduceMotion', (reduced) =>
      ThemeMessage.ChangedMotion({ reduced }),
    ),
    Appearance.onChange((scheme) => ThemeMessage.ChangedScheme({ scheme })),
  ],
});
/** The `reads` of a component that renders the native design system. */
export const nativeThemeReads = { theme: NativeThemeProvider };

/** The view helper of a component that lists `nativeThemeReads`. The components take their palette from it. */
export type ThemedH<M> = Native.H<M> & {
  readonly reads: { readonly theme: NativePalette & { readonly reducedMotion?: boolean } };
};

/** The app header: it insets past the status bar and fills that inset with the page background. */
export const header = <M>(h: ThemedH<M>) =>
  SafeArea(h).style({ backgroundColor: h.reads.theme.bg });
