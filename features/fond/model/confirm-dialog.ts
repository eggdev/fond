import type { Update } from '@repo/application/ui/update';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const ConfirmIconKind = Schema.Literals(['none', 'log-out', 'trash']);
export type ConfirmIconKind = typeof ConfirmIconKind.Type;

export const ConfirmMessage = UiSchema.TaggedEnum({
  SetOpen: { open: Schema.Boolean },
  Confirmed: {},
});

export const ConfirmEvents = UiSchema.TaggedEnum({
  Confirmed: {},
});

export const definition = {
  name: 'ConfirmDialogHost',
  props: Schema.Struct({
    label: Schema.optional(Schema.String),
    accessibleName: Schema.optional(Schema.String),
    iconKind: ConfirmIconKind,
    variant: Schema.Literals(['ghost', 'secondary']),
    size: Schema.Literals(['sm', 'icon-sm']),
    title: Schema.String,
    description: Schema.String,
    confirmLabel: Schema.String,
  }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: ConfirmMessage,
  events: ConfirmEvents,
};

const ConfirmDef = Component.define(definition);
type ConfirmUpdate = Update<typeof ConfirmDef>;

export const logic = {
  init: ConfirmDef.init(() => ({ open: false })),
  update: {
    SetOpen: ($: ConfirmUpdate, { open }: typeof ConfirmMessage.cases.SetOpen.Type) =>
      $.evolve({ open }),
    Confirmed: ($: ConfirmUpdate) => $.evolve({ open: false }).emit(ConfirmEvents.Confirmed()),
  },
};
