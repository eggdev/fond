import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

/**
 * A stand-in server for a gallery page, so a component keeps no timer, beat or
 * canned reply of its own. The page holds the component's data in the
 * simulator, passes `ask(intent)` as each `on<Intent>` callback, and the
 * simulator answers each intent after its delay by changing the data, as a
 * server would. An answer can chain one more intent, so a stream or a run plays
 * out a step at a time. Each host mounts it with its own component, as
 * docs/contributing/architecture/component-contract.md#the-gallery-simulator shows.
 */
type Answer<Data, Intent> = {
  /** The data once the server has answered. */
  readonly data: Data;
  /** One more intent to answer after its own delay: the next chunk of a stream, the next step of a run. */
  readonly next?: Intent | undefined;
};

export type SimulatorOptions<D extends Schema.Top, I extends Schema.Top> = {
  /** Unique across the gallery: it names the component and its subscriptions. */
  readonly name: string;
  /** The Schema of the data the component shows. */
  readonly data: D;
  /** The Schema of the intents the component emits, usually a tagged enum. */
  readonly intent: I;
  /** How long the server takes to answer, in milliseconds. */
  readonly delayMs: number | ((intent: I['Type']) => number);
  /** What changes the moment the component asks, before the answer: an optimistic edit. A chained intent skips it. */
  readonly asked?: (data: D['Type'], intent: I['Type']) => D['Type'];
  /** The server's answer to one intent. */
  readonly answer: (data: D['Type'], intent: I['Type']) => Answer<D['Type'], I['Type']>;
};

/**
 * The spec and state of a simulator component, and the helpers its view calls.
 * The model and the messages hold each intent as encoded data, and the
 * simulator decodes it with `intent`, so one spec serves any intent Schema.
 */
export function simulator<D extends Schema.Top, I extends Schema.Codec<unknown, unknown>>(
  options: SimulatorOptions<D, I>,
) {
  type Data = D['Type'];
  type Intent = I['Type'];
  const decode = Schema.decodeUnknownSync(options.intent);
  const encode = Schema.encodeSync(options.intent);
  const message = UiSchema.TaggedEnum({
    Asked: { intent: Schema.Unknown },
    Answered: { id: Schema.Number },
  });
  const spec = {
    name: options.name,
    props: Schema.Struct({ initial: options.data }),
    model: Schema.Struct({
      data: options.data,
      waiting: Schema.Array(Schema.Struct({ id: Schema.Number, intent: Schema.Unknown })),
      next: Schema.Number,
    }),
    message,
  } as const;
  type Model = {
    readonly data: Data;
    readonly waiting: ReadonlyArray<{ readonly id: number; readonly intent: unknown }>;
    readonly next: number;
  };
  const delay = (intent: Intent) =>
    typeof options.delayMs === 'number' ? options.delayMs : options.delayMs(intent);
  const queue = (model: Model, intent: Intent): Model => ({
    ...model,
    waiting: [...model.waiting, { id: model.next, intent: encode(intent) }],
    next: model.next + 1,
  });
  /** A user's intent: the optimistic edit now, the answer later. A chained intent skips the edit. */
  const ask = (model: Model, intent: Intent): Model =>
    queue(
      { ...model, data: options.asked ? options.asked(model.data, intent) : model.data },
      intent,
    );
  const answered = (model: Model, id: number): Model => {
    const entry = model.waiting.find((item) => item.id === id);
    if (!entry) {
      return model;
    }
    const reply = options.answer(model.data, decode(entry.intent));
    const rest = {
      ...model,
      data: reply.data,
      waiting: model.waiting.filter((item) => item !== entry),
    };
    return reply.next === undefined ? rest : queue(rest, reply.next);
  };
  return {
    spec,
    state: {
      init: ($: { readonly props: { readonly initial: Data } }): Model => ({
        data: $.props.initial,
        waiting: [],
        next: 1,
      }),
      update: ($: { readonly model: Model }, m: typeof message.Type): Model =>
        message.match(m, {
          Asked: ({ intent }) => ask($.model, decode(intent)),
          Answered: ({ id }) => answered($.model, id),
        }),
      /** One sleep for each intent that waits for its answer. */
      subscriptions: ({ model }: { readonly model: Model }) =>
        model.waiting.map(({ id, intent }) =>
          Subscription.make(`${options.name}-answer`, [id, delay(decode(intent))], ([key, ms]) =>
            Stream.fromEffect(Effect.sleep(ms)).pipe(Stream.as(message.Answered({ id: key }))),
          ),
        ),
    },
    /** The message that sends an intent to the server: the result of the component's `on<Intent>`. */
    ask: (intent: Intent) => message.Asked({ intent: encode(intent) }),
    /** Whether an intent that `match` picks waits for its answer: the component's `pending`. */
    pending: (model: Model, match: (intent: Intent) => boolean) =>
      model.waiting.some((item) => match(decode(item.intent))),
  };
}
