import type { ShowFailure } from '@repo/application/ui/client';
import * as UiStartFailure from '@repo/application/ui/start-failure';
import { button } from '@repo/design-system/ui/web/button';
import { screen } from '@repo/design-system/ui/web/screen';
import { Effect, Layer } from 'effect';
import { BrowserHost, Html } from 'effect/ui/html';

const StartFailure = Html.component(UiStartFailure.startFailureDefinition).make({
  ...UiStartFailure.startFailureLogic,
  view: (h) =>
    screen(h).children(
      h.p.attr('role', 'alert').children(UiStartFailure.startFailureText(h.props.reason)),
      button(h, {
        label: 'Try again',
        variant: 'primary',
        onPress: UiStartFailure.StartFailureMessage.ClickedRetry(),
      }),
    ),
});

/** Shows the start failure in the page's mount element. */
export const showStartFailure =
  (element: Element): ShowFailure<never> =>
  (reason, retry) =>
    BrowserHost.mount(StartFailure, { reason }, element, { onEmit: retry }).pipe(
      Layer.launch,
      Effect.forkScoped,
    );
