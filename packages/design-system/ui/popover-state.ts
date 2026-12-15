import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const popperMessage = UiSchema.TaggedEnum({ SetOpen: { open: Schema.Boolean } });
export const popperEvent = UiSchema.TaggedEnum({ Changed: { open: Schema.Boolean } });

/** The props both hosts take. Native draws a modal, so it ignores the placement. */
export const popperFields = {
  open: Schema.optional(Schema.Boolean),
  defaultOpen: Schema.optional(Schema.Boolean),
  modal: Schema.optional(Schema.Union([Schema.Boolean, Schema.Literal('trap-focus')])),
  side: Schema.optional(Schema.Literals(['top', 'right', 'bottom', 'left'])),
  align: Schema.optional(Schema.Literals(['start', 'center', 'end'])),
  sideOffset: Schema.optional(Schema.Number),
  alignOffset: Schema.optional(Schema.Number),
  collisionPadding: Schema.optional(Schema.Number),
  openDelay: Schema.optional(Schema.Number),
  closeDelay: Schema.optional(Schema.Number),
  disableHoverableContent: Schema.optional(Schema.Boolean),
};
export const popperKind = Schema.Literals(['popover', 'hover-card', 'tooltip']);
export type PopperKind = typeof popperKind.Type;
export const popperSpec = {
  name: 'DesignSystemPopper',
  props: Schema.Struct({ kind: popperKind, ...popperFields }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: popperMessage,
  events: popperEvent,
} as const;

type Update = Component.Update<
  typeof popperSpec.model.Type,
  typeof popperMessage.Type,
  typeof popperEvent.Type,
  typeof popperSpec.props.Type
>;

/** An open state that is controlled when `open` is given and local when it is not, as Radix does. */
export const popperState = {
  init: ($: { readonly props: typeof popperSpec.props.Type }) => ({
    open: $.props.defaultOpen ?? false,
  }),
  update: {
    SetOpen: ($: Update, { open }: { readonly open: boolean }) =>
      ($.props.open === undefined ? $.evolve({ open }) : $).emit(popperEvent.Changed({ open })),
  },
};
