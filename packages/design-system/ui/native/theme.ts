import {
  AccessibilityInfo,
  Appearance,
  Dimensions,
  SafeArea,
  StatusBar,
} from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { Context, Effect, Schema } from 'effect';
import { constUndefined } from 'effect/Function';
import { Command, Component, UiSchema } from 'effect/ui';
import { Moon, Sun } from 'lucide';

/** Breakpoint (in points/dp) above which native screens switch to desktop/tablet studio layouts. */
export const NATIVE_WIDE_BREAKPOINT = 820;

const Scheme = Schema.Literals(['light', 'dark']);

/** An unavailable or unreadable preference must never prevent the app from opening. */
export const SchemeStorage = Context.Reference<
  | {
      readonly read: () => string | undefined;
      readonly write: (scheme: Appearance.ColorScheme) => void;
    }
  | undefined
>('design-system/SchemeStorage', { defaultValue: constUndefined });

export const restoreAppearance = Effect.gen(function* () {
  const storage = yield* SchemeStorage;
  const saved = yield* Effect.try(() => storage?.read()).pipe(Effect.orElseSucceed(constUndefined));
  if (Schema.is(Scheme)(saved)) {
    yield* Appearance.setColorScheme(saved);
  }
});

const selectScheme = Command.make('SelectScheme', { args: { scheme: Scheme } }, ({ scheme }) =>
  Effect.gen(function* () {
    yield* Appearance.setColorScheme(scheme);
    const storage = yield* SchemeStorage;
    yield* Effect.try(() => storage?.write(scheme)).pipe(Effect.ignore);
    return Component.noop;
  }),
);

const ThemeMessage = UiSchema.TaggedEnum({
  ChangedMotion: { reduced: Schema.Boolean },
  ChangedScheme: { scheme: Scheme },
  ChangedViewport: { width: Schema.Number, height: Schema.Number },
});
/** Shares the palette and live viewport dimensions of the device with each component below it. */
export const NativeThemeProvider = Component.define({
  name: 'NativeThemeProvider',
  model: Schema.Struct({
    scheme: Scheme,
    reduced: Schema.Boolean,
    viewportWidth: Schema.Number,
    viewportHeight: Schema.Number,
  }),
  message: ThemeMessage,
  shares: ({ model }) => ({
    ...NativeTokens.nativeTokens[model.scheme],
    scheme: model.scheme,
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
  subscriptions: ({ model }) => [
    StatusBar.configure({ style: model.scheme === 'dark' ? 'light-content' : 'dark-content' }),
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
      readonly scheme?: Appearance.ColorScheme;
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

// The same three strokes lead the wordmark in the workspace and on focused screens.
export function wordmark<M>(h: ThemedH<M>, name: string) {
  const { nativeMetrics: m } = NativeTokens;
  const t = h.reads.theme;
  return h.view
    .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2, flexShrink: 1 })
    .children(
      h.view
        .prop('accessibilityElementsHidden', true)
        .style({
          flexDirection: 'row',
          gap: m.spacing / 2,
          marginHorizontal: m.spacing,
          transform: [{ skewX: '-30deg' }],
        })
        .children(
          [0, 1, 2].map((index) =>
            h.view.key(String(index)).style({
              width: m.spacing,
              height: m.spacing * 3.5,
              backgroundColor: t.accentText,
            }),
          ),
        ),
      h.text
        .prop('numberOfLines', 1)
        .style({
          color: t.fg,
          fontFamily: m.fontFamily,
          fontSize: m.textTitle,
          lineHeight: m.titleLineHeight,
          fontWeight: '600',
          letterSpacing: m.cardTitleTracking,
          flexShrink: 1,
        })
        .children(name),
    );
}

const ToggleMessage = UiSchema.TaggedEnum({ ClickedAppearance: {} });
export const AppearanceToggle = Native.component({
  name: 'AppearanceToggle',
  model: Schema.Null,
  message: ToggleMessage,
  reads: nativeThemeReads,
}).make({
  init: () => null,
  update: {
    ClickedAppearance: ($) =>
      $.run(selectScheme.make({ scheme: $.reads.theme.scheme === 'dark' ? 'light' : 'dark' })),
  },
  view: (h) => {
    const dark = h.reads.theme.scheme === 'dark';
    const { controlHeight } = NativeTokens.nativeMetrics;
    return button(h, {
      element: h.view.forward((control) =>
        control.style({ width: controlHeight, height: controlHeight }),
      ),
      variant: 'secondary',
      size: 'icon',
      icon: dark ? Sun : Moon,
      accessibleName: dark ? 'Switch to light studio' : 'Switch to dark studio',
      onPress: ToggleMessage.ClickedAppearance(),
    });
  },
});
