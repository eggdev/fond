import * as Native from '@effect/ui-native/Native';
import * as NativeApp from '@effect/ui-native/NativeApp';
import type { ShowFailure } from '@repo/application/ui/client';
import * as UiStartFailure from '@repo/application/ui/start-failure';
import { button } from '@repo/design-system/ui/native/button';
import { text } from '@repo/design-system/ui/native/text';
import * as Theme from '@repo/design-system/ui/native/theme';

const StartFailureScreen = Native.component({
  ...UiStartFailure.startFailureDefinition,
  name: 'StartFailureScreen',
  reads: Theme.nativeThemeReads,
}).make({
  ...UiStartFailure.startFailureLogic,
  // A padded view that fills the surface, not a safe area, so the message keeps its place on any inset.
  view: (h) =>
    h.view
      .style({
        flex: 1,
        padding: 32,
        justifyContent: 'center',
        gap: 16,
        backgroundColor: h.reads.theme.bg,
      })
      .children(
        text(h).prop('role', 'alert').children(UiStartFailure.startFailureText(h.props.reason)),
        button(h, {
          label: 'Try again',
          variant: 'primary',
          onPress: UiStartFailure.StartFailureMessage.ClickedRetry(),
        }),
      ),
});

/** The mounted root: it owns the theme, so the screen reads the device's palette. */
const StartFailure = Native.component(UiStartFailure.startFailureDefinition).make({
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
  NativeApp.mountEffect(StartFailure, { reason }, { onEmit: retry });
