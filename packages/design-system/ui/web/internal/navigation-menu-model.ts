import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const navigationMessage = UiSchema.TaggedEnum({
  SetValue: { value: Schema.String },
  Synced: { value: Schema.String },
  ContentExited: { value: Schema.String },
  ViewportExited: {},
  IndicatorExited: {},
  Sized: { width: Schema.Number, height: Schema.Number },
});
const navigationEvents = UiSchema.TaggedEnum({ ValueChanged: { value: Schema.String } });
export type NavigationMessage = typeof navigationMessage.Type;

/** Where a panel comes from or goes to, as Radix's `data-motion` says. */
export type NavigationMotion = 'from-start' | 'from-end' | 'to-start' | 'to-end';
const Motion = Schema.NullOr(
  Schema.Literals(['from-start', 'from-end', 'to-start', 'to-end'] as const),
);

export const navigationSpec = {
  name: 'DesignSystemNavigationMenuState',
  props: Schema.Struct({
    values: Schema.Array(Schema.String),
    isRoot: Schema.Boolean,
    rtl: Schema.Boolean,
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    delay: Schema.Number,
    skipDelay: Schema.Number,
    orientation: Schema.Literals(['horizontal', 'vertical']),
    manual: Schema.Boolean,
    disableToggle: Schema.Boolean,
  }),
  model: Schema.Struct({
    value: Schema.String,
    previous: Schema.String,
    viewportMounted: Schema.Boolean,
    indicatorMounted: Schema.Boolean,
    exiting: Schema.Array(Schema.String),
    motions: Schema.Array(Schema.Struct({ id: Schema.String, motion: Motion })),
    size: Schema.NullOr(Schema.Struct({ width: Schema.Number, height: Schema.Number })),
  }),
  message: navigationMessage,
  events: navigationEvents,
} as const;

export type NavigationModel = typeof navigationSpec.model.Type;
export type NavigationProps = typeof navigationSpec.props.Type;
type Update = Component.Update<
  NavigationModel,
  NavigationMessage,
  typeof navigationEvents.Type,
  NavigationProps
>;

function motionOf(
  values: ReadonlyArray<string>,
  value: string,
  previous: string,
  id: string,
  last: NavigationMotion | null,
): NavigationMotion | null {
  const index = values.indexOf(value);
  const previousIndex = values.indexOf(previous);
  const wasSelected = previousIndex === values.indexOf(id);
  if (id !== value && !wasSelected) {
    return last;
  }
  if (index !== previousIndex) {
    if (id === value && previousIndex !== -1) {
      return index > previousIndex ? 'from-end' : 'from-start';
    }
    if (wasSelected && index !== -1) {
      return index > previousIndex ? 'to-start' : 'to-end';
    }
  }
  return null;
}

/**
 * The model after the value becomes `value`: `usePrevious`, the panels that
 * are still leaving, each panel's `data-motion` and whether the viewport and
 * the indicator are mounted.
 */
function transition(
  props: NavigationProps,
  model: NavigationModel,
  value: string,
): NavigationModel {
  if (value === model.value) {
    return model;
  }
  const values = props.rtl ? props.values.toReversed() : props.values;
  const oldActive = props.isRoot ? model.value || model.previous : model.value;
  const previous = model.value;
  const active = props.isRoot ? value || previous : value;
  let exiting = model.exiting.filter((id) => id !== active);
  const mounted = props.isRoot ? model.viewportMounted : true;
  if (mounted && oldActive !== '' && oldActive !== active && !exiting.includes(oldActive)) {
    exiting = [...exiting, oldActive];
  }
  const motions = props.values.map((id) => ({
    id,
    motion: motionOf(
      values,
      value,
      previous,
      id,
      model.motions.find((entry) => entry.id === id)?.motion ?? null,
    ),
  }));
  return {
    ...model,
    value,
    previous,
    viewportMounted: value === '' ? model.viewportMounted : true,
    indicatorMounted: value === '' ? model.indicatorMounted : true,
    exiting,
    motions,
  };
}

/** The model to draw: a controlled value that has moved is applied at once. */
export function effective(props: NavigationProps, model: NavigationModel): NavigationModel {
  return props.value !== undefined && props.value !== model.value
    ? transition(props, model, props.value)
    : model;
}

export const navigationState = {
  init: ($: { readonly props: NavigationProps }): NavigationModel => {
    const value = $.props.value ?? $.props.defaultValue ?? '';
    return {
      value,
      previous: '',
      viewportMounted: value !== '',
      indicatorMounted: value !== '',
      exiting: [],
      motions: $.props.values.map((id) => ({ id, motion: null })),
      size: null,
    };
  },
  update: {
    SetValue: ($: Update, { value }: { readonly value: string }) => {
      const shown = $.props.value ?? $.model.value;
      if (value === shown) {
        return $.model;
      }
      // Controlled: only the owner moves the value.
      if ($.props.value !== undefined) {
        return $.emit(navigationEvents.ValueChanged({ value }));
      }
      return $.set(transition($.props, $.model, value)).emit(
        navigationEvents.ValueChanged({ value }),
      );
    },
    Synced: ($: Update, { value }: { readonly value: string }) =>
      $.set(transition($.props, $.model, value)),
    ContentExited: ($: Update, { value }: { readonly value: string }) => {
      const active = $.props.isRoot ? $.model.value || $.model.previous : $.model.value;
      return value === active
        ? $.model
        : $.evolve({ exiting: $.model.exiting.filter((id) => id !== value) });
    },
    ViewportExited: ($: Update) =>
      $.model.value === ''
        ? $.evolve({ viewportMounted: false, exiting: [], size: null })
        : $.model,
    IndicatorExited: ($: Update) =>
      $.model.value === '' ? $.evolve({ indicatorMounted: false }) : $.model,
    Sized: ($: Update, { width, height }: { readonly width: number; readonly height: number }) =>
      $.model.size?.width === width && $.model.size?.height === height
        ? $.model
        : $.evolve({ size: { width, height } }),
  },
};
