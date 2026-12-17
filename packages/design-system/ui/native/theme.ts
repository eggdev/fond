import { AccessibilityInfo, Appearance, Dimensions, SafeArea } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

/** Breakpoint (in points/dp) above which native screens switch to desktop/tablet studio layouts. */
export const NATIVE_WIDE_BREAKPOINT = 820;

const ThemeMessage = UiSchema.TaggedEnum({
  ChangedMotion: { reduced: Schema.Boolean },
  ChangedScheme: { scheme: Schema.Literals(['light', 'dark']) },
  ChangedViewport: { width: Schema.Number, height: Schema.Number },
});
/** Shares the palette and live viewport dimensions of the device with each component below it. */
export const NativeThemeProvider = Component.define({
  name: 'NativeThemeProvider',
  model: Schema.Struct({
    scheme: Schema.Literals(['light', 'dark']),
    reduced: Schema.Boolean,
    viewportWidth: Schema.Number,
    viewportHeight: Schema.Number,
  }),
  message: ThemeMessage,
  shares: ({ model }) => ({
    ...NativeTokens.nativeTokens[model.scheme],
    reducedMotion: model.reduced,
    viewportWidth: model.viewportWidth,
    viewportHeight: model.viewportHeight,
    isWide: model.viewportWidth >= NATIVE_WIDE_BREAKPOINT,
  }),
}).make({
  init: () => ({ scheme: 'light', reduced: true, viewportWidth: 0, viewportHeight: 0 }),
  update: {
    ChangedMotion: ($, { reduced }) => $.evolve({ reduced }),
    ChangedScheme: ($, { scheme }) => $.evolve({ scheme }),
    ChangedViewport: ($, { width, height }) =>
      $.evolve({ viewportWidth: width, viewportHeight: height }),
  },
  subscriptions: () => [
    AccessibilityInfo.onChange('reduceMotion', (reduced) =>
      ThemeMessage.ChangedMotion({ reduced }),
    ),
    Appearance.onChange((scheme) => ThemeMessage.ChangedScheme({ scheme })),
    Dimensions.onChange(({ window }) =>
      ThemeMessage.ChangedViewport({ width: window.width, height: window.height }),
    ),
  ],
});
/** The `reads` of a component that renders the native design system. */
export const nativeThemeReads = { theme: NativeThemeProvider };

/** The view helper of a component that lists `nativeThemeReads`. The components take their palette from it. */
export type ThemedH<M> = Native.H<M> & {
  readonly reads: {
    readonly theme: NativePalette & {
      readonly reducedMotion?: boolean;
      readonly viewportWidth?: number;
      readonly viewportHeight?: number;
      readonly isWide?: boolean;
    };
  };
};

/** The app header: it insets past the status bar and fills that inset with the page background. */
export const header = <M>(h: ThemedH<M>) =>
  SafeArea(h).style({ backgroundColor: h.reads.theme.bg });
