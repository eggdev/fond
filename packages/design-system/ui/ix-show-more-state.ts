import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixShowMoreMessage = UiSchema.TaggedEnum({
  Measured: { line: Schema.Number, full: Schema.Number },
  Pressed: {},
});

export const ixShowMoreEvents = UiSchema.TaggedEnum({
  ExpandedChange: { expanded: Schema.Boolean },
});

export const ixShowMoreSpec = {
  name: 'IxShowMore',
  props: Schema.Struct({
    lines: Schema.Number,
    maxHeight: Schema.Number,
    expanded: Schema.optional(Schema.Boolean),
    defaultExpanded: Schema.Boolean,
  }),
  model: Schema.Struct({
    uncontrolled: Schema.Boolean,
    metrics: Schema.NullOr(Schema.Struct({ line: Schema.Number, full: Schema.Number })),
  }),
  message: ixShowMoreMessage,
  events: ixShowMoreEvents,
} as const;

export type IxShowMoreProps = typeof ixShowMoreSpec.props.Type;
export type IxShowMoreModel = typeof ixShowMoreSpec.model.Type;

export function deriveIxShowMore(props: IxShowMoreProps, model: IxShowMoreModel) {
  const expanded = props.expanded ?? model.uncontrolled;
  const { metrics } = model;
  const clamped = metrics ? metrics.line * props.lines : 0;
  const expandable = metrics ? metrics.full - clamped > 1 : true;
  const capped = metrics ? metrics.full > props.maxHeight : false;
  const collapsedHeight = metrics ? Math.min(clamped, metrics.full) : null;
  const fullHeight = metrics ? Math.min(metrics.full, props.maxHeight) : null;
  const open = expanded && expandable;
  return {
    expanded,
    open,
    expandable,
    capped,
    scrollable: open && capped,
    height: open ? fullHeight : collapsedHeight,
    collapsedHeight,
    fullHeight,
  };
}
