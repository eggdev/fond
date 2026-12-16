import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixAccordionMessage = UiSchema.TaggedEnum({
  Toggled: { id: Schema.String },
  PressedKey: { id: Schema.String, key: Schema.String },
});

export const ixAccordionEvents = UiSchema.TaggedEnum({
  OpenChanged: { open: Schema.Array(Schema.String) },
});

export const ixAccordionSpec = {
  name: 'IxAccordion',
  props: Schema.Struct({
    ids: Schema.Array(Schema.String),
    type: Schema.Literals(['single', 'multiple']),
    defaultOpen: Schema.Array(Schema.String),
    open: Schema.optional(Schema.Array(Schema.String)),
    collapsible: Schema.Boolean,
  }),
  model: Schema.Struct({
    internal: Schema.Array(Schema.String),
    focusSeq: Schema.Number,
    focusIndex: Schema.Number,
  }),
  message: ixAccordionMessage,
  events: ixAccordionEvents,
} as const;

export type IxAccordionProps = typeof ixAccordionSpec.props.Type;
export type IxAccordionModel = typeof ixAccordionSpec.model.Type;

export function initialIxAccordionOpen(props: IxAccordionProps): string[] {
  return props.type === 'single' ? props.defaultOpen.slice(0, 1) : [...props.defaultOpen];
}

export function currentIxAccordionOpen(
  props: IxAccordionProps,
  model: IxAccordionModel,
): ReadonlyArray<string> {
  return props.open ?? model.internal;
}

export function toggleIxAccordion(
  props: IxAccordionProps,
  model: IxAccordionModel,
  id: string,
): string[] | undefined {
  const open = currentIxAccordionOpen(props, model);
  const active = open.includes(id);
  if (active && !props.collapsible && props.type === 'single') {
    return undefined;
  }
  if (props.type === 'single') {
    return active ? [] : [id];
  }
  return active ? open.filter((entry) => entry !== id) : [...open, id];
}

export function nextIxAccordionFocusIndex(
  ids: ReadonlyArray<string>,
  id: string,
  key: string,
): number | undefined {
  if (ids.length === 0) {
    return undefined;
  }
  const at = ids.indexOf(id);
  if (at === -1) {
    return undefined;
  }
  if (key === 'ArrowDown') {
    return (at + 1) % ids.length;
  }
  if (key === 'ArrowUp') {
    return (at - 1 + ids.length) % ids.length;
  }
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return ids.length - 1;
  }
  return undefined;
}
