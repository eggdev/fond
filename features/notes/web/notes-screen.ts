import * as Notes from '@features/notes/model/notes';
import { noteDetail } from '@features/notes/web/note-detail';
import * as NoteRow from '@features/notes/web/note-row';
import * as SpacesPanel from '@features/notes/web/spaces-panel';
import { AppRoute } from '@repo/application/ui/routes';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import type { WorkspaceSearch } from '@repo/design-system/ui/workspace-options';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import {
  ChevronDown,
  FileText,
  Layers,
  LayoutGrid,
  LogIn,
  NotebookPen,
  Plus,
  Search,
  UserPlus,
} from 'lucide';

type Message = typeof Notes.NotesMessage.Type;
type H = Html.H<Message>;
const spaces = Notes.NotesMessage.ChangedTab({ tab: 'spaces' });
const notes = Notes.NotesMessage.ChangedTab({ tab: 'notes' });

function searchOptions(model: Notes.NotesModel): WorkspaceSearch<Message> {
  return {
    label: 'Search notes',
    query: model.query,
    onUpdate: (query) => Notes.NotesMessage.UpdatedQuery({ query }),
    onOpen: Notes.NotesMessage.OpenedSearch(),
    onClose: Notes.NotesMessage.CancelledSearch(),
    open: model.searchOpen,
    shortcut: appShortcuts['workspace.search'].key,
  };
}

function list(h: H, model: Notes.NotesModel, content: Notes.NotesContent) {
  if (content.state === 'loading') {
    return h.div
      .attr('role', 'status')
      .class('flex flex-col gap-3 py-3')
      .children(
        h.span.class('sr-only').children('Loading notes…'),
        skeleton(h, { height: 10 }),
        skeleton(h, { height: 10 }),
        skeleton(h, { height: 10 }),
      );
  }
  if (content.state === 'error') {
    return emptyState(h, {
      tone: 'error',
      title: 'Could not load notes',
      description: 'Check your connection, then try again.',
      action: button(h, {
        label: 'Try again',
        variant: 'secondary',
        onPress: Notes.NotesMessage.Retried(),
      }),
    });
  }
  if (content.state === 'unavailable') {
    return emptyState(h, {
      title: 'Space unavailable',
      description: 'Open Spaces to join or choose another space.',
      action: button(h, { label: 'Open spaces', variant: 'secondary', onPress: spaces }),
    });
  }
  if (content.rows.length === 0 && model.query.trim()) {
    return emptyState(h, {
      icon: icon(h, { icon: Search, size: 24 }),
      title: 'No matching notes',
      description: 'Try another word or clear your search.',
      action: button(h, {
        label: 'Show all notes',
        variant: 'secondary',
        onPress: Notes.NotesMessage.UpdatedQuery({ query: '' }),
      }),
    });
  }
  if (content.rows.length === 0) {
    return emptyState(h, {
      icon: icon(h, { icon: NotebookPen, size: 24 }),
      title: 'No notes yet',
      description: `Choose New note to write the first note in ${content.spaceName}.`,
    });
  }
  return NoteRow.noteList(h, content, model.page);
}

function controls(h: H, content: Notes.NotesContent) {
  return [
    button(h, {
      accessibleName: content.spaceName,
      variant: 'ghost',
      size: 'sm',
      className: 'min-w-0 max-w-1/2',
      onPress: spaces,
    })
      .attr('aria-current', 'true')
      .children(
        icon(h, { icon: ChevronDown, size: 16 }),
        h.span.class('truncate').children(content.spaceName),
      ),
    button(h, {
      label: 'New note',
      variant: 'primary',
      icon: Plus,
      size: 'sm',
      onPress: Notes.NotesMessage.ClickedNew(),
    }),
  ];
}

export const NotesScreen = Html.component(Notes.notesDefinition)
  .make({
    ...Notes.notesLogic,
    view: (h, model) => {
      const content = Notes.notesContent(h.props.spaceId, h.queries, model);
      const showingNotes = model.tab === 'notes';
      const search = showingNotes ? searchOptions(model) : undefined;

      return Workspace.workspace(h, {
        page: model.page,
        name: h.props.name ?? 'Clutch',
        destinations: [
          { label: 'Notes', icon: FileText, active: showingNotes, onPress: notes },
          { label: 'Spaces', icon: Layers, active: !showingNotes, onPress: spaces },
          ...(h.props.destinations ?? []),
          { label: 'Sign in', icon: LogIn, href: AppRoute.SignIn.href() },
          { label: 'Sign up', icon: UserPlus, href: AppRoute.SignUp.href() },
        ],
        rail: showingNotes && SpacesPanel.SpaceRail(h, { props: { spaceId: h.props.spaceId } }),
        footer: button(h, {
          label: 'Gallery',
          icon: LayoutGrid,
          variant: 'ghost',
          size: 'sm',
          element: h.a.attr('href', AppRoute.Gallery.href()),
        }),
        search,
        content: showingNotes
          ? h.div.children(
              Workspace.collection(h, {
                title: 'Notes',
                count: content.state === 'ready' ? content.rows.length : undefined,
                search,
                action:
                  content.pending &&
                  h.span
                    .attr('role', 'status')
                    .class('flex shrink-0 flex-col text-caption text-fg-muted')
                    .children(
                      h.span.children('Waiting to sync'),
                      h.span.children('Keep this tab open'),
                    ),
                filters: content.state === 'ready' && controls(h, content),
                children: list(h, model, content),
              }).attr('aria-hidden', model.mode === 'list' ? undefined : 'true'),
              noteDetail(h, model, content),
            )
          : SpacesPanel.SpacesPanel(h, {
              props: { spaceId: h.props.spaceId },
              onEmit: () => notes,
            }),
      });
    },
  })
  .pipe(Component.provide(Notes.notesLayers));
