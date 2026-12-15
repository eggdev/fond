import type { Update } from '@repo/application/ui/update';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

/**
 * The loading-state sample's simulator: a gallery clock that ticks each
 * tenth of a second once Start is pressed. The loader keeps no clock of its
 * own, so the sample passes the seconds in.
 */
export const loadingSampleMessage = UiSchema.TaggedEnum({ Started: {}, Ticked: {} });
export const loadingSampleSpec = {
  name: 'GalleryLoadingState',
  model: Schema.Struct({ started: Schema.Boolean, ticks: Schema.Number }),
  message: loadingSampleMessage,
} as const;
type Model = typeof loadingSampleSpec.model.Type;

const definition = Component.define(loadingSampleSpec);
const update = definition.update({
  Started: ($) => $.evolve({ started: true }),
  Ticked: ($) => $.evolve({ ticks: $.model.ticks + 1 }),
});

export const loadingSampleState = {
  init: (): Model => ({ started: false, ticks: 0 }),
  update: ($: Update<typeof definition>, message: typeof loadingSampleMessage.Type) =>
    update($, message),
  subscriptions: ({ model }: { readonly model: Model }) => [
    model.started &&
      Subscription.make(
        'gallery-loading-clock',
        Stream.tick('100 millis').pipe(Stream.map(() => loadingSampleMessage.Ticked())),
      ),
  ],
};

/** The seconds the sample's first loader shows. */
export const loadingSampleSeconds = (model: Model) => model.ticks / 10;
