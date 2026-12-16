import type { IxPopoverSide } from '@repo/design-system/ui/ix-popover-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const ixPopoverSideSchema = Schema.Literals(['top', 'right', 'bottom', 'left']);
export const ixPopoverAlignSchema = Schema.Literals(['start', 'center', 'end']);

export const ixPopoverMessage = UiSchema.TaggedEnum({
  Toggled: {},
  CloseRequested: {},
  Resolved: { side: ixPopoverSideSchema },
});

export const ixPopoverEvent = UiSchema.TaggedEnum({
  OpenChanged: { open: Schema.Boolean },
});

export const ixPopoverSpec = {
  name: 'IxPopover',
  props: Schema.Struct({
    open: Schema.optional(Schema.Boolean),
    defaultOpen: Schema.Boolean,
    side: ixPopoverSideSchema,
    align: ixPopoverAlignSchema,
    offset: Schema.Number,
    padding: Schema.Number,
    arrowSize: Schema.Number,
    boundary: Schema.String,
  }),
  model: Schema.Struct({
    internal: Schema.Boolean,
    resolved: ixPopoverSideSchema,
  }),
  message: ixPopoverMessage,
  events: ixPopoverEvent,
} as const;

type Update = Component.Update<
  typeof ixPopoverSpec.model.Type,
  typeof ixPopoverMessage.Type,
  typeof ixPopoverEvent.Type,
  typeof ixPopoverSpec.props.Type
>;

export const ixPopoverState = {
  init: ($: { readonly props: typeof ixPopoverSpec.props.Type }) => ({
    internal: $.props.defaultOpen,
    resolved: $.props.side,
  }),
  update: {
    Toggled: ($: Update) => {
      const next = !($.props.open ?? $.model.internal);
      const step = $.props.open === undefined ? $.evolve({ internal: next }) : $;
      return step.emit(ixPopoverEvent.OpenChanged({ open: next }));
    },
    CloseRequested: ($: Update) => {
      const wasOpen = $.props.open ?? $.model.internal;
      if (!wasOpen) {
        return $.model;
      }
      const step = $.props.open === undefined ? $.evolve({ internal: false }) : $;
      return step.emit(ixPopoverEvent.OpenChanged({ open: false }));
    },
    Resolved: ($: Update, { side }: { readonly side: IxPopoverSide }) =>
      $.model.resolved === side ? $.model : $.evolve({ resolved: side }),
  },
};
