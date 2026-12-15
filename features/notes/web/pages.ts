import * as Gate from '@features/notes/gate';
import * as ModelHome from '@features/notes/model/home';
import { landingPage } from '@features/notes/model/landing-page';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button as uiButton } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { screen } from '@repo/design-system/ui/web/screen';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { separator } from '@repo/design-system/ui/web/separator';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as Typography from '@repo/design-system/ui/web/typography';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

const landing = landingPage();

const foundations = [
  {
    title: 'Local-first pool',
    detail: 'Edits apply immediately in memory and reconcile in the background.',
  },
  {
    title: 'Cross-platform parity',
    detail: 'Shared Effect models and semantic tokens drive web and native together.',
  },
  {
    title: 'Keyboard-first craft',
    detail: 'Structured shortcuts, crisp focus rings, and quiet dark surfaces out of the box.',
  },
] as const;

/** A plain click opens notes through the gate, which loads the space first; a modified click opens a tab. */
const openNotesOnPlainClick = ({ button, ctrl, meta, shift, alt }: Html.PointerPayload) =>
  button === 0 && !ctrl && !meta && !shift && !alt
    ? ModelHome.HomeMessage.ClickedOpenNotes()
    : undefined;

export const Home = Html.component(ModelHome.notesHomeDefinition)
  .make({
    ...ModelHome.notesHomeLogic,
    view: (h) =>
      screen(h).children(
        h.section.class('flex flex-col items-start gap-5 pt-2').children(
          badge(h, { label: 'Local-first workspace', variant: 'secondary', size: 'sm', dot: true }),
          h.div
            .class('flex max-w-xl flex-col gap-2')
            .children(
              Typography.h1(h).children(landing.title),
              Typography.lead(h).children(ModelHome.notesHomeTagline),
            ),
          uiButton(h, {
            label: landing.action,
            variant: 'primary',
            element: h.a
              .attr('href', Gate.notesHref(ModelHome.notesSpaceId()))
              .on('click', openNotesOnPlainClick, { preventDefault: true }),
          }),
        ),
        separator(h),
        h.section
          .attr('aria-label', 'Workspace highlights')
          .class('@container')
          .children(
            h.div.class('grid grid-cols-1 gap-4 @md:grid-cols-3').children(
              foundations.map((item) =>
                WebCard.card(h, { size: 'sm' })
                  .key(item.title)
                  .children(
                    sectionHeader(h, { title: item.title, description: item.detail, size: 'sm' }),
                  ),
              ),
            ),
          ),
      ),
  })
  .pipe(Component.provide(Gate.OpenNotes.layer));

const NotesScreen = Component.lazy('NotesScreen', async () => {
  const feature = await import('@features/notes/web/notes-screen');
  return feature.NotesScreen;
});

/** The notes screen in its own shape while its code loads: the title, the new-note card, the list and the spaces. */
const notesLoading = <M>(h: Html.H<M>) =>
  screen(h)
    .class('@container')
    .children(
      h.div
        .attr('role', 'status')
        .class('flex flex-col gap-6 @xl:flex-row-reverse @xl:items-start @xl:gap-8')
        .children(
          h.span.class('sr-only').children('Loading notes…'),
          h.div
            .class('flex flex-col gap-4 @xl:min-w-0 @xl:flex-1')
            .children(
              skeleton(h, { height: 10, width: 40 }),
              skeleton(h, { height: 20 }),
              skeleton(h, { height: 40 }),
            ),
          h.div.class('@xl:w-64 @xl:shrink-0').children(skeleton(h, { height: 32 })),
        ),
    );

/** The notes of a space. The screen's code loads on the first visit. */
export const notesPage = <M>(h: Html.H<M>, space: string | undefined) =>
  NotesScreen(h, {
    key: ModelHome.notesSpaceId(space),
    props: { spaceId: ModelHome.notesSpaceId(space) },
    fallback: (result) =>
      AsyncResult.isFailure(result)
        ? screen(h).children(
            WebAlert.alert(h, {
              variant: 'destructive',
              title: 'Could not load notes',
              description: 'Reload the app to try again.',
            }),
          )
        : notesLoading(h),
  });
