import { VirtualList } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as Notes from '@features/notes/model/notes';
import * as NoteRow from '@features/notes/native/note-row';
import { noteSheet } from '@features/notes/native/note-sheet';
import { SpacesPanel } from '@features/notes/native/spaces-panel';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { loadingState } from '@repo/design-system/ui/native/loading-state';
import { screen } from '@repo/design-system/ui/native/screen';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Array } from 'effect';
import { Component } from 'effect/ui';
import { ChevronDown, Layers, Notebook, Plus } from 'lucide';

const { nativeMetrics: m } = NativeTokens;
const Message = Notes.NotesMessage;
type H = Theme.ThemedH<typeof Message.Type>;

function listContent(h: H, content: Notes.NotesContent, model: Notes.NotesModel) {
  const { rows, state, spaceName } = content;
  if (state === 'ready' && Array.isReadonlyArrayNonEmpty(rows)) {
    return VirtualList(h, {
      key: model.query,
      props: {
        count: rows.length,
        itemSize: m.rowHeight + m.spacing * 4,
        keys: rows.map((note) => note.id),
        initialCount: 10,
      },
      view: (list) =>
        list
          .list(
            h.scroll
              .prop('keyboardShouldPersistTaps', 'handled')
              .style({ flex: 1 })
              // The list anchors a measured row. When the reader is already at the top,
              // keep the leading edge visible as a local or remote note arrives above it.
              .forward((viewport) =>
                viewport.prop('maintainVisibleContentPosition', {
                  minIndexForVisible: 0,
                  autoscrollToTopThreshold: 0,
                }),
              ),
          )
          .children(
            list.items.map((index) => {
              const note = rows[index];
              return (
                note &&
                list
                  .item({ element: h.view.key(note.id), index })
                  .children(NoteRow.noteRow(h, note, content.now))
              );
            }),
          ),
    });
  }
  const body = h.view.style({
    padding: m.spacing * 5,
    gap: m.spacing * 3,
    alignItems: 'flex-start',
  });
  if (state === 'loading') {
    return body.children(loadingState(h, { label: 'Loading notes' }));
  }
  if (state === 'error') {
    return body.children(
      Typography.h4(h).children('Notes couldn’t load'),
      Typography.muted(h).children('Check your connection and try again.'),
      button(h, { label: 'Try again', variant: 'outline', onPress: Message.Retried() }),
    );
  }
  if (state === 'unavailable') {
    return body.children(
      Typography.h4(h).children('Space unavailable'),
      Typography.muted(h).children(
        'Choose a space you’ve joined or join another to see its notes.',
      ),
      button(h, {
        label: 'Choose a space',
        variant: 'outline',
        onPress: Message.ChangedTab({ tab: 'spaces' }),
      }),
    );
  }
  if (model.query.trim()) {
    return body.children(
      Typography.h4(h).children('No matching notes'),
      Typography.muted(h).children(`Try a different search in ${spaceName}.`),
      button(h, {
        label: 'Clear search',
        variant: 'outline',
        onPress: Message.UpdatedQuery({ query: '' }),
      }),
    );
  }
  return body.children(
    Typography.h4(h).children('No notes yet'),
    Typography.muted(h).children(`Use New note to add the first note in ${spaceName}.`),
  );
}

function notesList(h: H, content: Notes.NotesContent, model: Notes.NotesModel) {
  const ready = content.state === 'ready';
  return Workspace.collection(h, {
    title: 'Notes',
    count: ready ? content.rows.length : undefined,
    action:
      ready &&
      button(h, {
        label: 'New note',
        variant: 'primary',
        icon: Plus,
        onPress: Message.ClickedNew(),
      }),
    filters:
      ready &&
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 }).children(
        button(h, {
          label: content.spaceName,
          accessibleName: 'Choose space',
          icon: ChevronDown,
          variant: 'outline',
          onPress: Message.ChangedTab({ tab: 'spaces' }),
        }).style({ flexShrink: 1 }),
        content.pending &&
          h.view
            .style({ flexShrink: 1 })
            .children(
              Typography.muted(h).children('Waiting to sync'),
              Typography.muted(h).children('Keep the app open'),
            ),
      ),
    children: listContent(h, content, model),
  });
}

export const NotesScreen = Native.component({
  ...Notes.notesDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...Notes.notesLogic,
    view: (h, model) => {
      const { spaceId } = h.props;
      const content = Notes.notesContent(spaceId, h.queries, model);
      const notes = model.tab === 'notes';

      return screen(h).children(
        Workspace.workspace(h, {
          name: 'Notes',
          destinations: [
            {
              label: 'Notes',
              icon: Notebook,
              active: notes,
              onPress: Message.ChangedTab({ tab: 'notes' }),
            },
            {
              label: 'Spaces',
              icon: Layers,
              active: !notes,
              onPress: Message.ChangedTab({ tab: 'spaces' }),
            },
          ],
          search: notes
            ? {
                label: 'Search notes',
                open: model.searchOpen,
                query: model.query,
                onUpdate: (query) => Message.UpdatedQuery({ query }),
                onOpen: Message.OpenedSearch(),
                onClose: Message.CancelledSearch(),
              }
            : undefined,
          content: h.view.style({ flex: 1 }).children(
            h.view
              .style({ flex: 1, display: notes ? 'flex' : 'none' })
              .children(notesList(h, content, model)),
            !notes &&
              SpacesPanel(h, {
                props: { spaceId },
                onEmit: () => Message.ChangedTab({ tab: 'notes' }),
              }),
          ),
        }),
        noteSheet(h, model, content),
      );
    },
  })
  .pipe(Component.provide(Notes.notesLayers));
