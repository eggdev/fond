import * as Native from '@effect/ui-native/Native';
import * as NativeApp from '@effect/ui-native/NativeApp';
import type { ShowFailure } from '@repo/application/ui/client';
import { AppRoute } from '@repo/application/ui/routes';
import * as UiStartFailure from '@repo/application/ui/start-failure';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import { screen } from '@repo/design-system/ui/native/screen';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Effect, Option, Schema } from 'effect';
import { Command, Component, Renderer, Router } from 'effect/ui';

/** Native navigation commands keep the history stack under the app router's control. */
export const back = () => Router.Back.make({}).pipe(Command.asNoop);
export const replace = (route: typeof AppRoute.Type) =>
  Router.replace(AppRoute, route).pipe(Command.asNoop);

export const focusInput = Command.make(
  'app/FocusInput',
  { args: { id: Schema.String } },
  ({ id }) =>
    Effect.gen(function* () {
      const target = yield* Renderer.Refs.use((refs) => refs.lookup(Native.ref(id)));
      if (Option.isSome(target)) {
        yield* Native.Host.useSync((host) => host.focus(target.value));
      }
      return Component.noop;
    }),
);

const { nativeMetrics: m } = NativeTokens;
const StartFailureScreen = Native.component({
  ...UiStartFailure.startFailureDefinition,
  name: 'StartFailureScreen',
  reads: Theme.nativeThemeReads,
}).make({
  ...UiStartFailure.startFailureLogic,
  view: (h) =>
    screen(h).children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: m.spacing * (h.reads.theme.isWide ? 6 : 4),
          paddingVertical: m.spacing,
        })
        .children(Theme.wordmark(h, 'Fond'), Theme.AppearanceToggle(h, {})),
      h.scroll
        .style({ flex: 1 })
        .contentContainerStyle({ flexGrow: 1, justifyContent: 'center', padding: m.spacing * 6 })
        .children(
          h.view
            .style({
              width: '100%',
              maxWidth: m.spacing * 112,
              alignSelf: 'center',
              gap: m.spacing * 4,
            })
            .children(
              heading(h).children('Fond couldn’t start'),
              Typography.lead(h)
                .prop('accessibilityRole', 'alert')
                .prop('accessibilityLiveRegion', 'assertive')
                .children('Try again. If the studio still won’t open, close and reopen Fond.'),
              button(h, {
                element: h.view.style({ minHeight: m.controlHeight }),
                label: 'Try again',
                variant: 'primary',
                onPress: UiStartFailure.StartFailureMessage.ClickedRetry(),
              }),
            ),
        ),
    ),
});

/** The mounted root: it owns the theme, so the screen reads the device's palette. */
export const StartFailure = Native.component(UiStartFailure.startFailureDefinition).make({
  ...UiStartFailure.startFailureLogic,
  view: (h) =>
    Theme.NativeThemeProvider(h, {
      view: () =>
        StartFailureScreen(h, {
          props: { reason: h.props.reason },
          onEmit: { RequestedRetry: () => UiStartFailure.StartFailureMessage.ClickedRetry() },
        }),
    }),
});

/** Shows the start failure on the app's surface. */
export const showStartFailure: ShowFailure<NativeApp.Surface> = (reason, retry) =>
  Effect.logError(UiStartFailure.startFailureText(reason)).pipe(
    Effect.andThen(NativeApp.mountEffect(StartFailure, { reason }, { onEmit: retry })),
  );
