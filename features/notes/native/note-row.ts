import * as Notes from '@features/notes/model/notes';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import type { Note } from '@repo/notes/contract/notes';
import { Ellipsis, FileText, Pencil } from 'lucide';

type H = ThemedH<typeof Notes.NotesMessage.Type>;

export function actions(h: H, note: Note, detail: boolean) {
  const { id, title } = note;
  const color = detail ? h.reads.theme.fg : h.reads.theme.fgMuted;
  return h.view.style({ flexDirection: 'row' }).children(
    iconButton(h, {
      ariaLabel: detail ? 'Edit' : `Edit ${title}`,
      size: 'xl',
      onPress: Notes.NotesMessage.ClickedEdit({ id }),
    }).children(icon(h, { icon: Pencil, size: 16, color })),
    iconButton(h, {
      ariaLabel: detail ? 'More' : `More for ${title}`,
      size: 'xl',
      onPress: Notes.NotesMessage.ClickedMore({ id }),
    }).children(icon(h, { icon: Ellipsis, size: 18, color })),
  );
}

export function noteRow(h: H, note: Note, now: number) {
  return Workspace.row(h, {
    title: note.title,
    icon: FileText,
    updated: Notes.noteDate(note.updatedAt, now),
    onOpen: Notes.NotesMessage.OpenedNote({ id: note.id }),
    actions: actions(h, note, false),
  });
}
