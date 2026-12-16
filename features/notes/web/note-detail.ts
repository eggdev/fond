import * as Notes from '@features/notes/model/notes';
import * as NoteRow from '@features/notes/web/note-row';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { textArea } from '@repo/design-system/ui/web/text-area';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import * as ContractNotes from '@repo/notes/contract/notes';
import type { Html } from 'effect/ui/html';
import { CircleAlert, Pencil, Trash2 } from 'lucide';

type H = Html.H<typeof Notes.NotesMessage.Type>;

function properties(h: H, note: ContractNotes.Note, spaceName: string) {
  const rows = [
    ['Space', spaceName],
    ['Created', Notes.noteTimestamp(note.createdAt)],
    ['Updated', Notes.noteTimestamp(note.updatedAt)],
  ] as const;
  return h.dl
    .class('text-caption')
    .children(
      rows.map(([label, value]) =>
        h.div
          .key(label)
          .class('flex min-h-11 items-center gap-4')
          .children(
            h.dt.class('w-17 shrink-0 text-fg-muted').children(label),
            h.dd
              .class('min-w-0 grow text-right wrap-anywhere tabular-nums desktop:text-left')
              .children(value),
          ),
      ),
    );
}

function more(h: H, note: ContractNotes.Note) {
  return h.div.class('flex flex-col').children(
    button(h, {
      label: 'Edit note',
      icon: Pencil,
      variant: 'ghost',
      onPress: Notes.NotesMessage.ClickedEdit({ id: note.id }),
    }),
    h.div.class('border-t border-line').children(
      button(h, {
        label: 'Delete note',
        icon: Trash2,
        variant: 'ghost',
        onPress: Notes.NotesMessage.ClickedDelete({ id: note.id }),
      }),
    ),
  );
}

function confirmation(h: H, model: Notes.NotesModel, content: Notes.NotesContent) {
  const deleting = model.mode === 'delete';
  return h.div.class('flex max-w-lg flex-col gap-5').children(
    Typography.h1(h).children(deleting ? 'Delete this note?' : 'Discard your changes?'),
    h.div
      .class('wrap-anywhere whitespace-pre-wrap')
      .children(Typography.muted(h).children(deleting ? content.selected?.title : model.title)),
    Typography.p(h).children(
      deleting ? 'This removes the note for everyone in the space.' : 'Your edits will be lost.',
    ),
    content.error &&
      WebAlert.alert(h, {
        icon: CircleAlert,
        variant: 'destructive',
        description: content.error,
      }),
    h.div.class('flex flex-wrap justify-end gap-3').children(
      button(h, {
        variant: 'secondary',
        label: deleting ? 'Cancel' : 'Keep editing',
        onPress: Notes.NotesMessage.CancelledAction(),
      }),
      button(h, {
        variant: 'destructive',
        label: deleting ? 'Delete note' : 'Discard changes',
        onPress: deleting
          ? Notes.NotesMessage.ConfirmedDelete()
          : Notes.NotesMessage.DiscardedDraft(),
      }),
    ),
  );
}

function editor(h: H, model: Notes.NotesModel, content: Notes.NotesContent) {
  const save = Notes.NotesMessage.SubmittedNote();
  const shortcut = appShortcuts['workspace.save'];
  return h.div.class('flex max-w-xl flex-col gap-4').children(
    textArea(h, {
      label: 'Note title',
      value: model.title,
      onUpdate: (title) => Notes.NotesMessage.UpdatedTitle({ title }),
      maxLength: ContractNotes.maxTitleLength,
      rows: 5,
      autoFocus: true,
      error: content.error,
      onSubmit: save,
      submitShortcut: shortcut,
    }),
    h.div.class('flex justify-end gap-3').children(
      button(h, {
        label: 'Cancel',
        variant: 'ghost',
        onPress: Notes.NotesMessage.ClickedClose(),
      }),
      button(h, {
        label: 'Save note',
        variant: 'primary',
        shortcut: shortcut.display,
        disabled: !content.canSave,
        onPress: save,
      }),
    ),
  );
}

export function noteDetail(h: H, model: Notes.NotesModel, content: Notes.NotesContent) {
  const { mode } = model;
  const { selected, spaceName } = content;
  const close = Notes.NotesMessage.ClickedClose();

  if (mode === 'list') {
    return null;
  }
  if (mode === 'detail' || mode === 'more') {
    return (
      selected &&
      Workspace.detail(h, {
        title: 'Note',
        closeLabel: 'Close note',
        onClose: close,
        actions: NoteRow.actions(h, selected, true, mode === 'more'),
        menu: mode === 'more' && more(h, selected),
        children: Typography.h1(h).children(selected.title),
        aside: properties(h, selected, spaceName),
      })
    );
  }

  const confirming = mode === 'delete' || mode === 'discard';
  return Workspace.detail(h, {
    title: {
      new: 'New note',
      edit: 'Edit note',
      delete: 'Delete note',
      discard: 'Discard changes',
    }[mode],
    closeLabel: 'Close note',
    onClose: close,
    dirty: content.dirty,
    children: confirming ? confirmation(h, model, content) : editor(h, model, content),
    aside: !confirming && selected && properties(h, selected, spaceName),
  });
}
