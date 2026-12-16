import * as CopyState from '@repo/design-system/ui/copy-state';
import { Schema } from 'effect';
import { Component } from 'effect/ui';

/** How long "Copied" stays on the button. */
const COPIED_MS = 1800;

const labelsSchema = Schema.Struct({
  copy: Schema.String,
  copied: Schema.String,
  failed: Schema.String,
});

/** What the button says in each state. A block passes its own words; these are the English defaults. */
export type ApiKeyCopyLabels = typeof labelsSchema.Type;

export const apiKeyCopyLabels: ApiKeyCopyLabels = {
  copy: 'Copy',
  copied: 'Copied',
  failed: 'Copy failed',
};

export const apiKeyCopySpec = {
  name: 'DesignSystemBlockApiKeysCopy',
  props: Schema.Struct({
    value: Schema.String,
    /** The accessible name: `Copy secret`. */
    label: Schema.String,
    labels: Schema.optional(labelsSchema),
    writeText: Schema.optional(CopyState.ClipboardWriter),
  }),
  model: Schema.Struct({
    state: Schema.Literals(['idle', 'copied', 'failed']),
    generation: Schema.Number,
  }),
  message: CopyState.CopyMessage,
} as const;

const definition = Component.define(apiKeyCopySpec);

type Model = typeof apiKeyCopySpec.model.Type;

type Update = Component.Update<
  typeof apiKeyCopySpec.model.Type,
  typeof CopyState.CopyMessage.Type,
  never,
  typeof apiKeyCopySpec.props.Type
>;
const update = definition.update({
  Pressed: ($) =>
    $.run(CopyState.writeClipboard.make({ value: $.props.value, writeText: $.props.writeText })),
  Copied: ($) => $.evolve({ state: 'copied' as const, generation: $.model.generation + 1 }),
  Failed: ($) => $.evolve({ state: 'failed' as const, generation: $.model.generation + 1 }),
  Reset: ($, { generation }) =>
    generation === $.model.generation ? $.evolve({ state: 'idle' as const }) : $.model,
});

export const apiKeyCopyState = {
  init: definition.init(() => ({ state: 'idle' as const, generation: 0 })),
  update: ($: Update, message: typeof CopyState.CopyMessage.Type) => update($, message),
  /** The reset comes one beat after the copy, and a newer copy cancels the old one. */
  subscriptions: ({ model }: { readonly model: Model }) =>
    CopyState.copySubscriptions(
      { copied: model.state !== 'idle', generation: model.generation },
      COPIED_MS,
    ),
};

/** What the button says, and what a screen reader says for it. */
export function apiKeyCopyView(
  model: Model,
  label: string,
  labels: ApiKeyCopyLabels = apiKeyCopyLabels,
) {
  const copied = model.state === 'copied';
  const failed = model.state === 'failed';
  let word = labels.copy;
  if (copied) {
    word = labels.copied;
  } else if (failed) {
    word = labels.failed;
  }
  const name = copied || failed ? `${word}: ${label}` : label;
  return { copied, failed, word, name, status: copied || failed ? word : '' };
}
