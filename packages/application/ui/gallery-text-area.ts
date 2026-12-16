import type { Update } from '@repo/application/ui/update';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

/** The words of the text-area sample: shared so both hosts show the same copy. */
export const textAreaSampleCopy = {
  label: 'Reply',
  description: 'The customer gets this reply by email.',
  placeholder: 'Thanks for writing in. ',
  empty: 'Write a reply before you send it.',
  send: 'Send reply',
  envLabel: 'Environment variables',
  env: 'DATABASE_URL=postgres://localhost/app\nAPI_KEY=sk_test_51H8',
  noteLabel: 'Internal note',
  note: 'Refund approved by finance on Monday.',
  maxLength: 280,
  bioLabel: 'Public bio',
  bio: 'Ada writes the support macros and keeps the refund policy current.',
  bioError:
    'A public bio cannot name a customer. Remove the name, or move the note to the internal note below.',
};

export const textAreaSampleMessage = UiSchema.TaggedEnum({
  Edited: { value: Schema.String },
  Sent: {},
});
export const textAreaSampleSpec = {
  name: 'GalleryTextArea',
  model: Schema.Struct({
    reply: Schema.String,
    sent: Schema.Number,
    error: Schema.NullOr(Schema.String),
  }),
  message: textAreaSampleMessage,
} as const;
type Model = typeof textAreaSampleSpec.model.Type;

const definition = Component.define(textAreaSampleSpec);
const update = definition.update({
  Edited: ($, { value }) => $.evolve({ reply: value, error: null }),
  Sent: ($) =>
    $.model.reply.trim() === ''
      ? $.evolve({ error: textAreaSampleCopy.empty })
      : $.set({ reply: '', sent: $.model.sent + 1, error: null }),
});

export const textAreaSampleState = {
  init: (): Model => ({ reply: '', sent: 0, error: null }),
  update: ($: Update<typeof definition>, message: typeof textAreaSampleMessage.Type) =>
    update($, message),
};

/** The line under the sample: how many replies went out. */
export const textAreaSampleSent = (model: Model) =>
  model.sent === 1 ? '1 reply sent' : `${model.sent} replies sent`;
