import type { Update } from '@repo/application/ui/update';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

/** The words of the dialog-state samples: shared so both hosts show the same copy. */
export const dialogSampleCopy = {
  deleteTrigger: 'Delete draft',
  deleteTitle: 'Delete this draft?',
  deleteText: 'The draft and its comments go away for everyone on the team.',
  deleted: 'Draft deleted',
  /** The gallery's stand-in for the server's answer while the delete is pending. */
  answer: 'Answer as the server',
  cancel: 'Cancel',
  renameTrigger: 'Rename project',
  renameTitle: 'Rename project',
  renameText: 'Only the buttons close this dialog, so a stray press keeps your changes.',
  keep: 'Keep editing',
  save: 'Save name',
  saved: 'Project renamed',
};

export const dialogSampleMessage = UiSchema.TaggedEnum({
  Opened: { dialog: Schema.Literals(['delete', 'rename']) },
  Closed: {},
  Confirmed: {},
  /** The server's answer to a pending delete, which the gallery simulates with a press. */
  Answered: {},
});
export const dialogSampleSpec = {
  name: 'GalleryDialogStates',
  model: Schema.Struct({
    open: Schema.NullOr(Schema.Literals(['delete', 'rename'])),
    pending: Schema.Boolean,
    note: Schema.String,
  }),
  message: dialogSampleMessage,
} as const;
type Model = typeof dialogSampleSpec.model.Type;

const definition = Component.define(dialogSampleSpec);
const update = definition.update({
  Opened: ($, { dialog }) => $.evolve({ open: dialog }),
  Closed: ($) => ($.model.pending ? $.model : $.evolve({ open: null })),
  // The delete waits for the server: the dialog stays open, pending, until it answers.
  Confirmed: ($) =>
    $.model.open === 'delete'
      ? $.evolve({ pending: true })
      : $.set({ open: null, pending: false, note: dialogSampleCopy.saved }),
  Answered: ($) => $.set({ open: null, pending: false, note: dialogSampleCopy.deleted }),
});

export const dialogSampleState = {
  init: (): Model => ({ open: null, pending: false, note: '' }),
  update: ($: Update<typeof definition>, message: typeof dialogSampleMessage.Type) =>
    update($, message),
};
