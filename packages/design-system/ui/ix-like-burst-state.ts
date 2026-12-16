import type { IxLikeBurstCommit } from '@repo/design-system/ui/ix-like-burst-options';
import { Effect, Schema } from 'effect';
import { Command, UiSchema } from 'effect/ui';

export const LIKE_HEART_PATH =
  'M12 20.3 4.3 12.6a4.8 4.8 0 0 1 6.8-6.8l.9.9.9-.9a4.8 4.8 0 0 1 6.8 6.8Z';

export const LIKE_SPARKS = globalThis.Array.from({ length: 8 }, (_, i) => {
  const h = (((i + 1) * 2_654_435_761) % 997) / 997;
  const angle = (i / 8) * Math.PI * 2 - Math.PI / 2 + (h - 0.5) * 0.4;
  const distance = 13 + h * 9;
  return {
    x: Math.round(Math.cos(angle) * distance * 10) / 10,
    y: Math.round(Math.sin(angle) * distance * 10) / 10,
    size: h > 0.5 ? 4 : 3,
    delayMs: Math.round(h * 50),
  };
});

export const defaultFormatLikeCount = (value: number) =>
  new Intl.NumberFormat('en-US').format(value);

type LikeBurstCallbacks = {
  readonly onCommit: IxLikeBurstCommit | undefined;
  readonly onError: ((cause: unknown) => void) | undefined;
  readonly format: (value: number) => string;
};

const callbackRegistry = new Map<string, LikeBurstCallbacks>();
const activeControllers = new Map<string, AbortController>();

export function registerLikeBurstCallbacks(key: string, callbacks: LikeBurstCallbacks) {
  callbackRegistry.set(key, callbacks);
}

export function getLikeBurstCallbacks(key: string): LikeBurstCallbacks | undefined {
  return callbackRegistry.get(key);
}

export const ixLikeBurstMessage = UiSchema.TaggedEnum({
  Pressed: {},
  Settled: { token: Schema.Number },
  Committed: { seq: Schema.Number },
  Failed: { seq: Schema.Number },
});

export const ixLikeBurstEvents = UiSchema.TaggedEnum({
  Toggled: { liked: Schema.Boolean },
});

export const settleLikeBurst = Command.make(
  'IxLikeBurstSettle',
  { args: { ms: Schema.Number, token: Schema.Number } },
  ({ ms, token }) => Effect.sleep(ms).pipe(Effect.as(ixLikeBurstMessage.Settled({ token }))),
);

export const commitLikeBurst = Command.make(
  'IxLikeBurstCommit',
  { args: { callbackKey: Schema.String, seq: Schema.Number, liked: Schema.Boolean } },
  ({ callbackKey, seq, liked }) =>
    Effect.tryPromise({
      try: () => {
        activeControllers.get(callbackKey)?.abort();
        const controller = new AbortController();
        activeControllers.set(callbackKey, controller);
        const onCommit = callbackRegistry.get(callbackKey)?.onCommit;
        if (!onCommit) {
          return Promise.resolve();
        }
        return onCommit(liked, controller.signal);
      },
      catch: (cause) => cause,
    }).pipe(
      Effect.match({
        onSuccess: () => ixLikeBurstMessage.Committed({ seq }),
        onFailure: (cause) => {
          callbackRegistry.get(callbackKey)?.onError?.(cause);
          return ixLikeBurstMessage.Failed({ seq });
        },
      }),
    ),
);

export const ixLikeBurstSpec = {
  name: 'IxLikeBurst',
  props: Schema.Struct({
    callbackKey: Schema.String,
    initialLiked: Schema.Boolean,
    initialCount: Schema.Number,
    settle: Schema.Number,
    label: Schema.String,
    activeLabel: Schema.String,
    disabled: Schema.Boolean,
  }),
  model: Schema.Struct({
    liked: Schema.Boolean,
    count: Schema.Number,
    pending: Schema.Boolean,
    burst: Schema.Number,
    settledLiked: Schema.Boolean,
    settledCount: Schema.Number,
    truthLiked: Schema.Boolean,
    truthCount: Schema.Number,
    seq: Schema.Number,
    timerSeq: Schema.Number,
    commit: Schema.NullOr(
      Schema.Struct({
        seq: Schema.Number,
        liked: Schema.Boolean,
        count: Schema.Number,
      }),
    ),
  }),
  message: ixLikeBurstMessage,
  events: ixLikeBurstEvents,
} as const;

export type IxLikeBurstProps = typeof ixLikeBurstSpec.props.Type;
export type IxLikeBurstModel = typeof ixLikeBurstSpec.model.Type;

export function ixLikeBurstInit(props: IxLikeBurstProps): IxLikeBurstModel {
  return {
    liked: props.initialLiked,
    count: props.initialCount,
    pending: false,
    burst: 0,
    settledLiked: props.initialLiked,
    settledCount: props.initialCount,
    truthLiked: props.initialLiked,
    truthCount: props.initialCount,
    seq: 0,
    timerSeq: 0,
    commit: null,
  };
}

export function deriveIxLikeBurst(props: IxLikeBurstProps, model: IxLikeBurstModel) {
  const format = callbackRegistry.get(props.callbackKey)?.format ?? defaultFormatLikeCount;
  const formattedCount = format(model.count);
  const settledText = `${format(model.settledCount)} likes, ${model.settledLiked ? 'liked' : 'not liked'}`;
  return {
    liked: model.liked,
    count: model.count,
    formattedCount,
    pending: model.pending,
    burst: model.burst,
    activeText: model.liked ? props.activeLabel : props.label,
    settledText,
    disabled: props.disabled,
  };
}
