import * as ModelHome from '@features/notes/model/home';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const NotesScreen = Component.lazy('NotesScreen', async () => {
  const feature = await import('@features/notes/web/notes-screen');
  return feature.NotesScreen;
});

export const notesPage = <M>(
  h: Html.H<M>,
  space: string | undefined,
  name: string,
  destinations: ReadonlyArray<{ label: string; href: string }>,
) =>
  NotesScreen(h, {
    key: ModelHome.notesSpaceId(space),
    props: { spaceId: ModelHome.notesSpaceId(space), name, destinations },
    fallback: (result) =>
      Workspace.workspace(h, {
        name,
        destinations,
        content: Workspace.collection(h, {
          title: 'Notes',
          children: AsyncResult.isFailure(result)
            ? emptyState(h, {
                tone: 'error',
                title: 'Could not load notes',
                description: 'Reload the app to try again.',
              })
            : h.div
                .attr('role', 'status')
                .class('flex flex-col gap-4')
                .children(
                  h.span.class('sr-only').children('Loading notes…'),
                  skeleton(h, { height: 9, width: 36 }),
                  skeleton(h, { height: 12 }),
                  skeleton(h, { height: 12 }),
                ),
        }),
      }),
  });
