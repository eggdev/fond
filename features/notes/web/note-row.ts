import { DeleteNote } from '@features/notes/model/delete-note';
import * as NoteEditor from '@features/notes/model/note-editor';
import { button } from '@repo/design-system/ui/web/button';
import { textField } from '@repo/design-system/ui/web/text-field';
import * as Notes from '@repo/notes/contract/notes';
import { Note } from '@repo/notes/ui/note';
import { Component } from 'effect/ui';
import { Html, HtmlCommand } from 'effect/ui/html';

const TitleField = Html.ref('NoteEditor.title', 'input');
const EditorDef = Html.component(NoteEditor.editorDefinition);
export const NoteRow = EditorDef.make({
  ...NoteEditor.editorLogicWith(HtmlCommand.blur(TitleField, () => Component.noop)),
  view: (h, model) =>
    h.div.class('flex min-w-0 flex-1 items-center gap-2').children(
      textField(h, {
        label: 'Note title',
        value: model.draft,
        maxLength: Notes.maxTitleLength,
        onUpdate: (title) => NoteEditor.NoteEditorMessage.UpdatedTitle({ title }),
      })
        .ref(TitleField)
        .on('blur', NoteEditor.NoteEditorMessage.FinishedEditing())
        .on('keydown', ({ key, composing }) => {
          if (key === 'Escape') {
            return NoteEditor.NoteEditorMessage.PressedEscape();
          }
          return key === 'Enter' && !composing
            ? NoteEditor.NoteEditorMessage.FinishedEditing()
            : undefined;
        }),
      button(h, {
        label: 'Delete',
        variant: 'ghost',
        size: 'sm',
        accessibleName: `Delete note ${model.saved}`,
        onPress: NoteEditor.NoteEditorMessage.ClickedDelete(),
      }),
    ),
}).pipe(
  Component.provide(DeleteNote.layer),
  Component.provide(NoteEditor.RenameNote.layer),
  Component.provide(Note.layer),
);
