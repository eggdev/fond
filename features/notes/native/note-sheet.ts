import * as Notes from '@features/notes/model/notes';
import * as NoteRow from '@features/notes/native/note-row';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { text } from '@repo/design-system/ui/native/text';
import { textArea } from '@repo/design-system/ui/native/text-area';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import * as ContractNotes from '@repo/notes/contract/notes';
import { Pencil, Trash2 } from 'lucide';

const { nativeMetrics: m } = NativeTokens;
const Message = Notes.NotesMessage;
type H = ThemedH<typeof Message.Type>;

function property(h: H, label: string, value: string) {
  return h.view
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: m.spacing * 4,
      minHeight: m.controlHeight,
      paddingVertical: m.spacing * 2,
    })
    .children(
      Typography.muted(h).children(label),
      text(h).style({ flexShrink: 1 }).children(value),
    );
}

function editor(h: H, model: Notes.NotesModel, content: Notes.NotesContent) {
  return Workspace.detail(h, {
    title: model.mode === 'new' ? 'New note' : 'Edit note',
    closeLabel: 'Cancel',
    dirty: content.dirty,
    dismissible: model.returnTo === 'list',
    onClose: Message.ClickedClose(),
    actions: button(h, {
      label: model.refused ? 'Try again' : 'Save note',
      disabled: !content.canSave,
      variant: 'primary',
      onPress: model.refused ? Message.Retried() : Message.SubmittedNote(),
    }),
    children: h.view.style({ gap: m.spacing * 3 }).children(
      textArea(h, {
        label: 'Note title',
        hideLabel: true,
        value: model.title,
        autoFocus: true,
        maxLength: ContractNotes.maxTitleLength,
        onUpdate: (title) => Message.UpdatedTitle({ title }),
      }),
      content.error !== undefined &&
        NativeAlert.alert(h, { description: content.error, size: 'sm' }),
    ),
    aside: property(h, 'Space', content.spaceName),
  });
}

function confirm(h: H, model: Notes.NotesModel, content: Notes.NotesContent) {
  const discard = model.mode === 'discard';
  const cancel = Message.CancelledAction();
  const subject = discard ? model.title : content.selected?.title;
  return Workspace.detail(h, {
    title: discard ? 'Discard changes?' : 'Delete note?',
    closeLabel: 'Close confirmation',
    onClose: cancel,
    dismissible: false,
    children: h.view.style({ gap: m.spacing * 4 }).children(
      subject !== undefined && Typography.h3(h).children(subject),
      Typography.muted(h).children(
        discard
          ? 'Your unsaved changes will be lost.'
          : `This removes the note for everyone in ${content.spaceName}.`,
      ),
      model.refused &&
        content.error !== undefined &&
        NativeAlert.alert(h, { description: content.error }),
      button(h, {
        label: discard ? 'Discard changes' : 'Delete note',
        variant: 'destructive',
        onPress: discard ? Message.DiscardedDraft() : Message.ConfirmedDelete(),
      }),
      button(h, {
        label: discard ? 'Keep editing' : 'Cancel',
        variant: 'ghost',
        onPress: cancel,
      }),
    ),
  });
}

function moreActions(h: H, id: string) {
  return h.view.style({ gap: m.spacing * 2 }).children(
    button(h, {
      label: 'Edit note',
      icon: Pencil,
      variant: 'ghost',
      onPress: Message.ClickedEdit({ id }),
    }),
    button(h, {
      label: 'Delete note',
      icon: Trash2,
      variant: 'ghost',
      onPress: Message.ClickedDelete({ id }),
    }),
  );
}

export function noteSheet(h: H, model: Notes.NotesModel, content: Notes.NotesContent) {
  if (model.mode === 'list') {
    return false;
  }
  if (model.mode === 'edit' || model.mode === 'new') {
    return editor(h, model, content);
  }
  if (model.mode === 'delete' || model.mode === 'discard') {
    return confirm(h, model, content);
  }
  const note = content.selected;
  if (!note) {
    return false;
  }
  const { id } = note;
  const more = model.mode === 'more';

  return Workspace.detail(h, {
    title: 'Note',
    closeLabel: 'Close note',
    onClose: Message.ClickedClose(),
    dismissible: !more,
    actions: NoteRow.actions(h, note, true),
    menu: more && moreActions(h, id),
    children: Typography.h3(h).prop('selectable', true).children(note.title),
    aside: h.view.children(
      property(h, 'Space', content.spaceName),
      property(h, 'Created', Notes.noteTimestamp(note.createdAt)),
      property(h, 'Updated', Notes.noteTimestamp(note.updatedAt)),
    ),
  });
}
