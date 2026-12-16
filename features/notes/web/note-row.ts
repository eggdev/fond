import * as Notes from '@features/notes/model/notes';
import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import type { Note } from '@repo/notes/contract/notes';
import { Array } from 'effect';
import type { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight, Ellipsis, FileText, Pencil } from 'lucide';

type H = Html.H<typeof Notes.NotesMessage.Type>;

export function actions(h: H, note: Note, detail: boolean, expanded = false) {
  return [
    iconButton(h, {
      ariaLabel: detail ? 'Edit' : `Edit ${note.title}`,
      size: 'xl',
      onPress: Notes.NotesMessage.ClickedEdit({ id: note.id }),
    }).children(icon(h, { icon: Pencil, size: 16 })),
    iconButton(h, {
      ariaLabel: detail ? 'More' : `More for ${note.title}`,
      size: 'xl',
      onPress: Notes.NotesMessage.ClickedMore({ id: note.id }),
    })
      .attr('aria-expanded', expanded ? 'true' : 'false')
      .children(icon(h, { icon: Ellipsis, size: 18 })),
  ];
}

const created = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

function noteRow(h: H, note: Note, now: number) {
  const date = Date.parse(note.createdAt);
  return h.div
    .key(note.id)
    .attr('role', 'listitem')
    .children(
      Workspace.row(h, {
        title: note.title,
        icon: FileText,
        meta: h.time
          .attr('datetime', note.createdAt)
          .class('workspace-created tabular-nums')
          .children(Number.isFinite(date) ? created.format(date) : 'Unknown date'),
        updated: Notes.noteDate(note.updatedAt, now),
        actions: actions(h, note, false),
        onOpen: Notes.NotesMessage.OpenedNote({ id: note.id }),
      }),
    );
}

/** Bound the number of controls in the tab order, even in a space with thousands of notes. */
const pageSize = 12;

export function noteList(h: H, content: Notes.NotesContent, requested: number) {
  const { rows, now } = content;
  const count = rows.length;
  const page = Math.min(requested, Math.max(0, Math.ceil(count / pageSize) - 1));
  const start = page * pageSize;
  const end = Math.min(count, start + pageSize);
  const visible = Array.take(Array.drop(rows, start), pageSize);

  return h.div.children(
    h.div
      .attr('aria-hidden', 'true')
      .class('workspace-columns')
      .children(h.span.children('Note'), h.span.children('Created'), h.span.children('Updated')),
    h.div
      .attrs({ 'aria-label': 'Notes', role: 'list' })
      .children(visible.map((note) => noteRow(h, note, now))),
    count > pageSize &&
      h.nav
        .attr('aria-label', 'Note pages')
        .class('flex items-center justify-end gap-1 py-2 text-caption text-fg-muted')
        .children(
          h.span
            .attr('aria-live', 'polite')
            .class('pr-2 tabular-nums')
            .children(`${start + 1}–${end} of ${count.toLocaleString('en-US')}`),
          iconButton(h, {
            ariaLabel: 'Previous page',
            size: 'xl',
            disabled: page === 0,
            onPress: Notes.NotesMessage.ChangedPage({ page: page - 1 }),
          }).children(icon(h, { icon: ChevronLeft, size: 17 })),
          iconButton(h, {
            ariaLabel: 'Next page',
            size: 'xl',
            disabled: end >= count,
            onPress: Notes.NotesMessage.ChangedPage({ page: page + 1 }),
          }).children(icon(h, { icon: ChevronRight, size: 17 })),
        ),
  );
}
