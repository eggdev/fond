import { space } from '@repo/design-system/ui/tokens.stylex';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: space[8], width: '100%' },
  state: { display: 'flex', flexDirection: 'column', gap: space[2], width: '100%' },
});

/** A component's live demo, then each designed state under a caption. */
export function galleryStates<M, R = never>(
  h: Html.H<M>,
  live: View.Content<M, R>,
  states: ReadonlyArray<{ readonly label: string; readonly view: View.Content<M, R> }>,
) {
  return h.div
    .class(stylex.props(layout.stack).className)
    .children(
      live,
      ...states.map((state) =>
        h.div
          .key(state.label)
          .attr('data-gallery-state', state.label)
          .class(stylex.props(layout.state).className)
          .children(Typography.muted(h).children(state.label), state.view),
      ),
    );
}
