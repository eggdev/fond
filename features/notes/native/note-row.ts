import * as Native from '@effect/ui-native/Native';
import { DeleteNote } from '@features/notes/model/delete-note';
import * as NoteEditor from '@features/notes/model/note-editor';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Notes from '@repo/notes/contract/notes';
import { Note } from '@repo/notes/ui/note';
import { Component } from 'effect/ui';

export const NoteRow = Native.component({
  ...NoteEditor.editorDefinition,
  reads: { ...NoteEditor.editorDefinition.reads, ...Theme.nativeThemeReads },
})
  .make({
    ...NoteEditor.editorLogic,
    view: (h, model) =>
      h.view
        .style({
          flex: 1,
          minWidth: 0,
          flexDirection: 'row',
          alignItems: 'center',
          gap: NativeTokens.nativeMetrics.spacing * 2,
        })
        .children(
          textField(h, {
            label: 'Note title',
            value: model.draft,
            maxLength: Notes.maxTitleLength,
            onUpdate: (title) => NoteEditor.NoteEditorMessage.UpdatedTitle({ title }),
          })
            .on('blur', NoteEditor.NoteEditorMessage.FinishedEditing())
            .on('submit', NoteEditor.NoteEditorMessage.FinishedEditing()),
          button(h, {
            label: 'Delete',
            variant: 'ghost',
            size: 'sm',
            accessibleName: `Delete note ${model.saved}`,
            onPress: NoteEditor.NoteEditorMessage.ClickedDelete(),
          }),
        ),
  })
  .pipe(
    Component.provide(DeleteNote.layer),
    Component.provide(NoteEditor.RenameNote.layer),
    Component.provide(Note.layer),
  );
