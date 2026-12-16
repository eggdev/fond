import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixSegmentedOptionSchema = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  disabled: Schema.optional(Schema.Boolean),
});

export const ixSegmentedControlMessage = UiSchema.TaggedEnum({
  Clicked: { index: Schema.Number },
  PressedKey: { index: Schema.Number, key: Schema.String },
});

export const ixSegmentedControlEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String },
});

export const ixSegmentedControlSpec = {
  name: 'IxSegmentedControl',
  props: Schema.Struct({
    options: Schema.Array(ixSegmentedOptionSchema),
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    internal: Schema.String,
    focusSeq: Schema.Number,
    focusIndex: Schema.Number,
  }),
  message: ixSegmentedControlMessage,
  events: ixSegmentedControlEvents,
} as const;

export type IxSegmentedControlProps = typeof ixSegmentedControlSpec.props.Type;
export type IxSegmentedControlModel = typeof ixSegmentedControlSpec.model.Type;

export function initialIxSegmentedValue(props: IxSegmentedControlProps): string {
  if (props.defaultValue !== undefined) {
    return props.defaultValue;
  }
  const firstEnabled = props.options.find((option) => option.disabled !== true);
  return firstEnabled?.value ?? props.options[0]?.value ?? '';
}

export function currentIxSegmentedIndex(
  props: IxSegmentedControlProps,
  model: IxSegmentedControlModel,
): number {
  const current = props.value ?? model.internal;
  const found = props.options.findIndex((option) => option.value === current);
  return Math.max(0, found);
}

export function nextIxSegmentedIndex(
  options: ReadonlyArray<{ readonly disabled?: boolean | undefined }>,
  fromIndex: number,
  key: string,
): number | undefined {
  const count = options.length;
  if (count === 0) {
    return undefined;
  }
  const seek = (start: number, step: number): number | undefined => {
    let cursor = start;
    for (let tried = 0; tried < count; tried++) {
      cursor = (cursor + step + count) % count;
      if (options[cursor]?.disabled !== true) {
        return cursor;
      }
    }
    return undefined;
  };
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    return seek(fromIndex, 1);
  }
  if (key === 'ArrowLeft' || key === 'ArrowUp') {
    return seek(fromIndex, -1);
  }
  if (key === 'Home') {
    return seek(count - 1, 1);
  }
  if (key === 'End') {
    return seek(0, -1);
  }
  return undefined;
}

export function selectIxSegmentedValue(
  props: IxSegmentedControlProps,
  model: IxSegmentedControlModel,
  index: number,
): { readonly value: string; readonly changed: boolean } | undefined {
  const option = props.options[index];
  if (option === undefined || option.disabled === true) {
    return undefined;
  }
  const current = props.value ?? model.internal;
  return { value: option.value, changed: option.value !== current };
}
