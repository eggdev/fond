import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const tabMessage = UiSchema.TaggedEnum({ Pick: { value: Schema.String } });
const events = UiSchema.TaggedEnum({ Selected: { value: Schema.String } });
export const tabSpec = {
  name: 'DesignSystemTabs',
  props: Schema.Struct({
    value: Schema.optional(Schema.NullOr(Schema.String)),
    defaultValue: Schema.optional(Schema.String),
    tabs: Schema.Array(
      Schema.Struct({ value: Schema.String, disabled: Schema.optional(Schema.Boolean) }),
    ),
    orientation: Schema.Literals(['horizontal', 'vertical']),
    automatic: Schema.Boolean,
  }),
  model: Schema.Struct({ value: Schema.NullOr(Schema.String) }),
  message: tabMessage,
  events,
} as const;
const state = Component.define(tabSpec);
export const tabState = {
  init: state.init(($) => ({ value: $.props.defaultValue ?? null })),
  update: (
    $: Component.Update<
      typeof tabSpec.model.Type,
      typeof tabMessage.Type,
      typeof events.Type,
      typeof tabSpec.props.Type
    >,
    { value }: typeof tabMessage.Type,
  ) => {
    if (!$.props.tabs.some((t) => t.value === value && !t.disabled)) {
      return $.model;
    }
    return $.props.value === undefined
      ? $.evolve({ value }).emit(events.Selected({ value }))
      : $.emit(events.Selected({ value }));
  },
};

export function tabValue(controlled: string | null | undefined, model: string | null) {
  return controlled === undefined ? model : controlled;
}
type TabSource = Pick<typeof tabSpec.props.Type, 'value' | 'defaultValue'> & {
  key?: string;
  tabs: ReadonlyArray<string | { value: string; disabled?: boolean }>;
  orientation?: 'horizontal' | 'vertical';
  activationMode?: 'manual' | 'automatic';
};
export function tabBindings<M>(
  o: TabSource,
  change: ((value: string) => M | undefined) | undefined,
) {
  return {
    key: o.key,
    props: {
      value: o.value,
      defaultValue: o.defaultValue,
      tabs: o.tabs.map((t) =>
        typeof t === 'string' ? { value: t } : { value: t.value, disabled: t.disabled },
      ),
      orientation: o.orientation ?? 'horizontal',
      automatic: o.activationMode !== 'manual',
    },
    onEmit: { Selected: ({ value }: { value: string }) => change?.(value) },
  };
}
