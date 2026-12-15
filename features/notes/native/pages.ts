import * as Native from '@effect/ui-native/Native';
import * as Gate from '@features/notes/gate';
import * as ModelHome from '@features/notes/model/home';
import { landingPage } from '@features/notes/model/landing-page';
import { NotesScreen } from '@features/notes/native/notes-screen';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import { screen } from '@repo/design-system/ui/native/screen';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Component } from 'effect/ui';

const landing = landingPage();

export const Home = Native.component({
  ...ModelHome.notesHomeDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...ModelHome.notesHomeLogic,
    view: (h) =>
      screen(h).children(
        h.view
          .style({
            padding: NativeTokens.nativeMetrics.spacing * 8,
            gap: NativeTokens.nativeMetrics.spacing * 4,
            alignItems: 'flex-start',
          })
          .children(
            heading(h).children(landing.title),
            Typography.lead(h).children(ModelHome.notesHomeTagline),
            button(h, {
              label: landing.action,
              variant: 'primary',
              onPress: ModelHome.HomeMessage.ClickedOpenNotes(),
            }).prop('accessibilityRole', 'link'),
          ),
      ),
  })
  .pipe(Component.provide(Gate.OpenNotes.layer));

/** The notes of a space. */
export const notesPage = <M>(h: Native.H<M>, space: string | undefined) =>
  NotesScreen(h, {
    key: ModelHome.notesSpaceId(space),
    props: { spaceId: ModelHome.notesSpaceId(space) },
  });
