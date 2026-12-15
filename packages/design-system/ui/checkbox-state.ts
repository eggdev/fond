import type { CheckboxOptions, CheckboxValue } from '@repo/design-system/ui/choice-options';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

const checkedValue = Schema.Union([Schema.Boolean, Schema.Literal('indeterminate')]);
export const CheckMessage = UiSchema.TaggedEnum({
  Changed: { checked: Schema.Boolean },
  Synced: { checked: checkedValue },
  PressedEnter: {},
});
const CheckEvent = UiSchema.TaggedEnum({ Changed: { checked: Schema.Boolean } });
export const checkSpec = {
  name: 'DesignSystemCheck',
  props: Schema.Struct({
    kind: Schema.Literals(['checkbox', 'switch']),
    checked: Schema.optional(checkedValue),
    defaultChecked: Schema.optional(checkedValue),
    legacyMixed: Schema.optional(Schema.Boolean),
    disabled: Schema.optional(Schema.Boolean),
    required: Schema.optional(Schema.Boolean),
    label: Schema.optional(Schema.String),
    description: Schema.optional(Schema.String),
    card: Schema.optional(Schema.Boolean),
    id: Schema.optional(Schema.String),
    name: Schema.optional(Schema.String),
    value: Schema.optional(Schema.String),
    className: Schema.optional(Schema.String),
    attrs: Schema.optional(Schema.Record(Schema.String, Schema.UndefinedOr(Schema.String))),
  }),
  message: CheckMessage,
  model: Schema.Struct({ checked: checkedValue }),
  events: CheckEvent,
} as const;

const definition = Component.define(checkSpec);
const state = {
  init: definition.init(($) => ({ checked: $.props.checked ?? $.props.defaultChecked ?? false })),
  subscriptions: definition.subscriptions(({ props }) => [
    props.kind === 'checkbox' &&
      props.checked !== undefined &&
      Subscription.make('checkbox-prop', props.checked, (checked) =>
        Stream.make(CheckMessage.Synced({ checked })),
      ),
  ]),
  update: definition.update({
    Changed: ($, { checked }) => {
      if ($.props.disabled) {
        return $.model;
      }
      const local = $.props.kind === 'checkbox' || $.props.checked === undefined;
      return (local ? $.evolve({ checked }) : $).emit(CheckEvent.Changed({ checked }));
    },
    Synced: ($, { checked }) => ($.model.checked === checked ? $.model : $.evolve({ checked })),
    PressedEnter: ($) => $.model,
  }),
};

type CheckUpdate = Component.Update<
  typeof checkSpec.model.Type,
  typeof CheckMessage.Type,
  typeof CheckEvent.Type,
  typeof checkSpec.props.Type
>;
export const checkState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: CheckUpdate, message: typeof CheckMessage.Type) => state.update($, message),
};

export function checkValue(props: typeof checkSpec.props.Type, checked: CheckboxValue) {
  if (props.legacyMixed) {
    return 'indeterminate';
  }
  return props.kind === 'switch' ? (props.checked ?? checked) : checked;
}

export function checkOptions<M>(kind: 'checkbox' | 'switch', options: CheckboxOptions<M>) {
  const { key, onCheckedChange, onToggle, indeterminate: legacyMixed, ...props } = options;
  return {
    key: key ?? props.id ?? props.attrs?.['id'] ?? props.name ?? props.label ?? kind,
    props: { ...props, kind, legacyMixed },
    onEmit: {
      Changed: ({ checked }: { checked: boolean }) => (onCheckedChange ?? onToggle)?.(checked),
    },
  };
}
