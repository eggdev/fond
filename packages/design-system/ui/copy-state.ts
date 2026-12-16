import { Context, Effect, Schema, Stream } from 'effect';
import { Command, Subscription, UiSchema } from 'effect/ui';

/** State and messages shared by the web and native clipboard controls. */
export const CopyMessage = UiSchema.TaggedEnum({
  Pressed: {},
  Copied: {},
  Failed: {},
  Reset: { generation: Schema.Number },
});
export const CopyModel = Schema.Struct({
  copied: Schema.Boolean,
  failed: Schema.Boolean,
  generation: Schema.Number,
});
export const copySubscriptions = (
  model: { copied: boolean; failed?: boolean; generation: number },
  timeout: number,
) => [
  (model.copied || model.failed === true) &&
    Subscription.make('copy-reset', model.generation, (generation) =>
      Stream.fromEffect(Effect.sleep(timeout)).pipe(Stream.as(CopyMessage.Reset({ generation }))),
    ),
];
export const ClipboardWriter = Schema.declare(
  (value): value is (text: string) => Promise<unknown> => typeof value === 'function',
);
/** The application supplies its device clipboard when the component has no writer override. */
export const DeviceClipboard = Context.Reference<typeof ClipboardWriter.Type>(
  'clutch/DeviceClipboard',
  {
    defaultValue: () => () => Promise.reject(new Error('No device clipboard is available')),
  },
);
export const writeClipboard = Command.make(
  'WriteClipboard',
  { args: { value: Schema.String, writeText: Schema.optional(ClipboardWriter) } },
  ({ value, writeText }) =>
    DeviceClipboard.pipe(
      Effect.flatMap((platform) => Effect.tryPromise(() => (writeText ?? platform)(value))),
      Effect.match({
        onFailure: () => CopyMessage.Failed(),
        onSuccess: () => CopyMessage.Copied(),
      }),
    ),
);
