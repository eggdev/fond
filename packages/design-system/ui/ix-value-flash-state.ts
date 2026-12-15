import type {
  IxFlashDirection,
  IxValueFlashOptions,
} from '@repo/design-system/ui/ix-value-flash-options';
import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

export const ixFlashDirectionSchema = Schema.Literals(['up', 'down']);

const compares = new Map<string, (next: number, previous: number) => number>();

export function registerIxValueFlashCompare(
  uid: string,
  compare?: ((next: number, previous: number) => number) | undefined,
) {
  if (compare) {
    compares.set(uid, compare);
  } else {
    compares.delete(uid);
  }
}

export function compareIxValueFlash(
  next: number,
  previous: number,
  uid: string,
): IxFlashDirection | null {
  if (Object.is(next, previous)) {
    return null;
  }
  const rank = compares.get(uid);
  const delta = rank ? rank(next, previous) : next - previous;
  if (delta === 0 || Number.isNaN(delta)) {
    return null;
  }
  return delta > 0 ? 'up' : 'down';
}

export const ixValueFlashMessage = UiSchema.TaggedEnum({
  Observed: { value: Schema.Number, direction: Schema.NullOr(ixFlashDirectionSchema) },
  Released: { id: Schema.Number },
  Announced: { token: Schema.String },
});

export const ixValueFlashSpec = {
  name: 'IxValueFlash',
  props: Schema.Struct({
    uid: Schema.String,
    value: Schema.Number,
    text: Schema.String,
    label: Schema.optional(Schema.String),
    hold: Schema.Number,
    announceAfter: Schema.Number,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    lastValue: Schema.Number,
    direction: Schema.NullOr(ixFlashDirectionSchema),
    changeId: Schema.Number,
    flashing: Schema.Boolean,
    settled: Schema.String,
  }),
  message: ixValueFlashMessage,
} as const;

export function ixValueFlashProps(uid: string, options: IxValueFlashOptions) {
  registerIxValueFlashCompare(uid, options.compare);
  return {
    uid,
    value: options.value,
    text: options.format ? options.format(options.value) : String(options.value),
    hold: options.hold ?? 900,
    announceAfter: options.announceAfter ?? 700,
    ...(options.label === undefined ? {} : { label: options.label }),
    ...(options.className === undefined ? {} : { className: options.className }),
  };
}

export const ixValueFlashInit = (
  props: typeof ixValueFlashSpec.props.Type,
): typeof ixValueFlashSpec.model.Type => ({
  lastValue: props.value,
  direction: null,
  changeId: 0,
  flashing: false,
  settled: props.text,
});

export function flashStateLabel(
  flashing: boolean,
  direction: IxFlashDirection | null,
): 'up' | 'down' | 'idle' {
  if (!flashing || direction === null) {
    return 'idle';
  }
  return direction;
}

export function ixValueFlashSubscriptions(
  model: typeof ixValueFlashSpec.model.Type,
  props: typeof ixValueFlashSpec.props.Type,
) {
  return [
    !Object.is(props.value, model.lastValue) &&
      Subscription.make(
        'ix-value-flash-observe',
        [props.value, model.lastValue, props.uid],
        ([next, previous, uid]) =>
          Stream.succeed(
            ixValueFlashMessage.Observed({
              value: next,
              direction: compareIxValueFlash(next, previous, uid),
            }),
          ),
      ),
    model.flashing &&
      props.hold > 0 &&
      Subscription.make('ix-value-flash-hold', [model.changeId, props.hold], ([id, hold]) =>
        Stream.fromEffect(Effect.sleep(hold)).pipe(Stream.as(ixValueFlashMessage.Released({ id }))),
      ),
    model.settled !== props.text &&
      Subscription.make(
        'ix-value-flash-announce',
        [props.text, props.announceAfter],
        ([token, announceAfter]) =>
          Stream.fromEffect(Effect.sleep(announceAfter)).pipe(
            Stream.as(ixValueFlashMessage.Announced({ token })),
          ),
      ),
  ];
}
