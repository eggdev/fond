import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

export const CURSOR_DEFAULT_SPEED = 60;
export const CURSOR_DEFAULT_DELAY = 500;
export const CURSOR_LOOP_HOLD_MS = 2000;

export const CursorVariantSchema = Schema.Literals(['default', 'block', 'underline']);

export const CursorProps = Schema.Struct({
  text: Schema.String,
  label: Schema.optional(Schema.String),
  color: Schema.optional(Schema.String),
  variant: CursorVariantSchema,
  speed: Schema.Number,
  delay: Schema.Number,
  loop: Schema.Boolean,
  reducedMotion: Schema.Boolean,
  className: Schema.optional(Schema.String),
});
export type CursorPropsType = typeof CursorProps.Type;

export const CursorModel = Schema.Struct({
  phase: Schema.Literals(['waiting', 'typing', 'finished']),
  count: Schema.Number,
  cycle: Schema.Number,
});
export type CursorModelType = typeof CursorModel.Type;

export const CursorMessage = UiSchema.TaggedEnum({
  Started: { cycle: Schema.Number },
  Typed: { count: Schema.Number, cycle: Schema.Number },
  Restarted: { cycle: Schema.Number },
});

export function initialCursorModel(props: CursorPropsType): CursorModelType {
  if (props.reducedMotion || (props.delay <= 0 && props.speed <= 0)) {
    return { phase: 'finished', count: props.text.length, cycle: 0 };
  }
  if (props.delay <= 0) {
    return { phase: 'typing', count: 0, cycle: 0 };
  }
  return { phase: 'waiting', count: 0, cycle: 0 };
}

export function displayedCursorText(model: CursorModelType, props: CursorPropsType): string {
  if (props.reducedMotion) {
    return props.text;
  }
  return props.text.slice(0, Math.min(model.count, props.text.length));
}

export function showCursorCard(model: CursorModelType, props: CursorPropsType): boolean {
  if (props.reducedMotion) {
    return true;
  }
  return model.phase !== 'waiting' || model.count > 0;
}

export function cursorSubscriptions(model: CursorModelType, props: CursorPropsType) {
  if (props.reducedMotion) {
    return [];
  }
  if (model.phase === 'waiting') {
    return [
      Subscription.make('cursor-delay', model.cycle, (cycle) =>
        Stream.fromEffect(Effect.sleep(Math.max(0, props.delay))).pipe(
          Stream.as(CursorMessage.Started({ cycle })),
        ),
      ),
    ];
  }
  if (model.phase === 'typing') {
    const next = model.count + 1;
    const stepMs = Math.max(0, props.speed);
    return [
      Subscription.make('cursor-type', `${model.cycle}:${model.count}`, () =>
        Stream.fromEffect(Effect.sleep(stepMs)).pipe(
          Stream.as(CursorMessage.Typed({ count: next, cycle: model.cycle })),
        ),
      ),
    ];
  }
  if (model.phase === 'finished' && props.loop) {
    return [
      Subscription.make('cursor-loop', model.cycle, (cycle) =>
        Stream.fromEffect(Effect.sleep(CURSOR_LOOP_HOLD_MS)).pipe(
          Stream.as(CursorMessage.Restarted({ cycle })),
        ),
      ),
    ];
  }
  return [];
}
