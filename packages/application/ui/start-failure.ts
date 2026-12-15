import type { Update } from '@repo/application/ui/update';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const StartFailureMessage = UiSchema.TaggedEnum({ ClickedRetry: {} });
const StartFailureEvents = UiSchema.TaggedEnum({ RequestedRetry: {} });

/** The screen that `clientLifetime` shows when a start fails. Each host renders its own view of it. */
export const startFailureDefinition = {
  name: 'StartFailure',
  props: Schema.Struct({ reason: Schema.String }),
  model: Schema.Null,
  message: StartFailureMessage,
  events: StartFailureEvents,
};
const Definition = Component.define(startFailureDefinition);
export const startFailureLogic = {
  init: Definition.init(() => null),
  update: {
    ClickedRetry: ($: Update<typeof Definition>) => $.emit(StartFailureEvents.RequestedRetry()),
  },
};

export const startFailureText = (reason: string) => `The app could not start: ${reason}`;
