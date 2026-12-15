import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

export const sampleSentences: ReadonlyArray<string> = [
  'Reading the request and the current selection, then locating the jwt.verify call inside the auth middleware.',
  "The verify call sets no algorithms allowlist, so a token signed with 'none' or a weak cipher could be accepted.",
  'Tracing where the signing secret is loaded from and confirming it is never logged or sent back to the client.',
  'Planning to pin the algorithm to HS256 and to validate the issuer and audience claims on every incoming request.',
  'Scanning the existing tests around the middleware so the fix stays covered and nothing downstream regresses.',
  'Drafting the patch with a focused regression test that rejects tampered, expired, and unsigned tokens.',
];

const delays = [700, 900, 800, 850, 800, 900] as const;
const collapseBeatMs = 360;
const sentenceHeight = 40;
const sentenceGap = 4;
const maxViewportHeight = 180;
const fadeHeight = 16;

const delayAt = (index: number) => delays[index % delays.length] ?? 900;

export const ThinkingReasoningMessage = UiSchema.TaggedEnum({
  Advanced: { from: Schema.Number },
  Toggled: {},
});
export const ThinkingReasoningModel = Schema.Struct({
  count: Schema.Number,
  done: Schema.Boolean,
  open: Schema.Boolean,
});
export const reasoningProps = Schema.Struct({
  defaultOpen: Schema.Boolean,
  reducedMotion: Schema.Boolean,
  sentences: Schema.Array(Schema.String),
});

type Props = typeof reasoningProps.Type;
type Model = typeof ThinkingReasoningModel.Type;

export function initialReasoning(props: Props): Model {
  const done = props.defaultOpen || props.reducedMotion;
  return { done, open: props.defaultOpen, count: done ? props.sentences.length : 0 };
}

export function reasoningSubscriptions(model: Model, props: Props) {
  if (model.done) {
    return [];
  }
  const delay = model.count >= props.sentences.length ? collapseBeatMs : delayAt(model.count);
  return [
    Subscription.make('thinking-reasoning', [model.count, delay], ([from, ms]) =>
      Stream.fromEffect(Effect.sleep(ms)).pipe(
        Stream.as(ThinkingReasoningMessage.Advanced({ from })),
      ),
    ),
  ];
}

export function advance(model: Model, props: Props, from: number): Model {
  if (model.done || from !== model.count) {
    return model;
  }
  if (model.count >= props.sentences.length) {
    return { ...model, done: true };
  }
  return { ...model, count: model.count + 1 };
}

export function reasoningElapsedSeconds(sentences: ReadonlyArray<string>) {
  const ms = sentences.reduce((sum, _, index) => sum + delayAt(index), 0);
  return Math.max(1, Math.round(ms / 1000));
}

export function reasoningSummary(sentences: ReadonlyArray<string>) {
  return `Thought for ${reasoningElapsedSeconds(sentences)}s`;
}

export function reasoningViewport(count: number, done: boolean, open: boolean) {
  const contentHeight = count > 0 ? count * sentenceHeight + (count - 1) * sentenceGap : 0;
  const capped = contentHeight > maxViewportHeight;
  const scrollable = done && open;
  let offset = 0;
  if (!scrollable && capped) {
    offset = maxViewportHeight - fadeHeight - contentHeight;
  }
  return {
    height: Math.min(contentHeight, maxViewportHeight),
    capped,
    scrollable,
    offset,
  };
}
