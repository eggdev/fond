import * as Gate from '@features/notes/gate';
import * as Access from '@repo/access/contract/access';
import type { Update } from '@repo/application/ui/update';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

/** An omitted or empty space opens the starter's General space. */
export const notesSpaceId = (space?: string) => space || Access.generalSpaceId;

export const notesHomeTagline =
  'Notes that work offline. Each change shows at once and reaches your other devices in the background.';

export const HomeMessage = UiSchema.TaggedEnum({ ClickedOpenNotes: {} });
export const notesHomeDefinition = { name: 'Home', model: Schema.Null, message: HomeMessage };
const Home = Component.define(notesHomeDefinition);
export const notesHomeLogic = {
  init: Home.init(() => null),
  update: {
    ClickedOpenNotes: ($: Update<typeof Home>) =>
      $.run(Gate.OpenNotes.make({ spaceId: notesSpaceId() })),
  },
};
