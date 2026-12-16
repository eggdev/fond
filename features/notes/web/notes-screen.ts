import * as ModelNoteDrafts from '@features/notes/model/note-drafts';
import * as Notes from '@features/notes/model/notes';
import { NoteRow } from '@features/notes/web/note-row';
import { SpacesPanel } from '@features/notes/web/spaces-panel';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import * as WebList from '@repo/design-system/ui/web/list';
import { screen } from '@repo/design-system/ui/web/screen';
import { textField } from '@repo/design-system/ui/web/text-field';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as ContractNotes from '@repo/notes/contract/notes';
import { Array, Option } from 'effect';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { VirtualList } from 'effect/ui/kit';

export const NotesScreen = Html.component(Notes.notesDefinition)
  .make({
    ...Notes.notesLogic,
    view: (h, model) => {
      const { member, maybeSpace, maybeCount, ids, maybeRejection } = Notes.notesContent(
        h.props.spaceId,
        h.queries,
      );
      const spaceName = Option.getOrElse(
        Option.map(maybeSpace, (space) => space.name),
        () => 'General',
      );

      return screen(h)
        .class('@container')
        .children(
          h.div
            .class('flex flex-col gap-6 @xl:flex-row-reverse @xl:items-start @xl:gap-8')
            .children(
              h.section.class('flex flex-col gap-4 @xl:min-w-0 @xl:flex-1').children(
                h.div.class('flex items-baseline justify-between gap-3').children(
                  Typography.h1(h).children(spaceName),
                  Option.isSome(maybeCount) &&
                    badge(h, {
                      label: maybeCount.value === 1 ? '1 note' : `${maybeCount.value} notes`,
                      variant: 'outline',
                      size: 'sm',
                      className: 'tabular-nums',
                    }),
                ),
                !member &&
                  WebAlert.alert(h, {
                    size: 'sm',
                    description: 'You are not in this space. Join it in Spaces to see its notes.',
                  }),
                WebCard.card(h, { layout: 'row', size: 'sm' })
                  .attr('aria-label', 'Note creation')
                  .children(
                    textField(h, {
                      label: 'New note',
                      value: model.title,
                      maxLength: ContractNotes.maxTitleLength,
                      onUpdate: (title) => Notes.NotesMessage.UpdatedTitle({ title }),
                    }).on('keydown', ({ key, composing }) =>
                      key === 'Enter' && !composing
                        ? Notes.NotesMessage.SubmittedNote()
                        : undefined,
                    ),
                    button(h, {
                      label: 'Add',
                      variant: 'primary',
                      size: 'sm',
                      onPress: Notes.NotesMessage.SubmittedNote(),
                    }),
                  ),
                Option.isSome(maybeRejection) &&
                  WebAlert.alert(h, {
                    variant: 'destructive',
                    size: 'sm',
                    description: maybeRejection.value.reason,
                  }),
                ModelNoteDrafts.NoteDrafts(h, {
                  view: () =>
                    Array.isReadonlyArrayNonEmpty(ids)
                      ? VirtualList(h, {
                          props: { keys: ids, itemSize: 56, initialCount: 10 },
                          view: (list) =>
                            list.viewport(h.div.class('max-h-96 overflow-auto')).children(
                              list.list(WebList.list(h).attr('aria-label', 'Notes')).children(
                                list.items.map((index) => {
                                  const id = ids[index];
                                  return id === undefined
                                    ? null
                                    : list
                                        .item({ element: WebList.listItem(h).key(id), index })
                                        .children(NoteRow(h, { key: id, props: { id } }));
                                }),
                              ),
                            ),
                        })
                      : emptyState(h, {
                          title: 'Start writing',
                          description: 'No notes yet. Type a title above, then press Add.',
                        }),
                }),
              ),
              h.aside
                .class('@xl:w-64 @xl:shrink-0')
                .children(SpacesPanel(h, { props: { spaceId: h.props.spaceId } })),
            ),
        );
    },
  })
  .pipe(Component.provide(Notes.notesLayers));
