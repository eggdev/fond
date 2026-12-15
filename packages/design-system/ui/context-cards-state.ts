import type {
  ContextCardsOptions,
  ContextChunk,
} from '@repo/design-system/ui/context-cards-options';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

/** The source chips pop in this long after the cards mount. */
export const CHIPS_DELAY_MS = 700;
/** Chips of later cards follow one by one. */
export const CHIP_STAGGER_MS = 80;

export const ContextCardsMessage = UiSchema.TaggedEnum({ ChipsShown: {} });

/** The badge colors cycle through error, success and accent. */
export const BADGE_TONES = ['error', 'success', 'accent'] as const;
export type BadgeTone = (typeof BADGE_TONES)[number];

const ChunkSchema = Schema.Struct({
  title: Schema.String,
  chars: Schema.String,
  body: Schema.String,
  source: Schema.String,
  badge: Schema.String,
});

export const contextCardsSpec = {
  name: 'ContextCards',
  props: Schema.Struct({
    label: Schema.String,
    count: Schema.Number,
    chunks: Schema.Array(ChunkSchema),
    reveal: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ chipsShown: Schema.Boolean }),
  message: ContextCardsMessage,
} as const;

type Props = typeof contextCardsSpec.props.Type;
type Model = typeof contextCardsSpec.model.Type;

export const DEFAULT_CHUNKS: ReadonlyArray<ContextChunk> = [
  {
    title: 'Vendor onboarding rule',
    chars: '290 characters',
    body: 'Cold-chain certification must be verified before a new dairy can be added to the reorder workflow.',
    source: 'Dairy Onboarding SOP.pdf',
    badge: 'PDF',
  },
  {
    title: 'Seasonal demand row',
    chars: '1,250 characters',
    body: 'Q4 velocity table: pistachio +18%, vanilla +6%, rocky road -11%; retire flavors below 40 scoops weekly.',
    source: 'Sales Velocity Export.csv',
    badge: 'CSV',
  },
];

export function contextCardsProps(options: ContextCardsOptions): Props {
  return {
    label: options.label ?? 'All chunks',
    count: options.count ?? 32,
    chunks: options.chunks ?? DEFAULT_CHUNKS,
    reveal: options.reveal ?? true,
    ...(options.className === undefined ? {} : { className: options.className }),
  };
}

const definition = Component.define(contextCardsSpec);
const state = {
  init: definition.init(($) => ({ chipsShown: !$.props.reveal })),
  update: definition.update({ ChipsShown: ($) => $.evolve({ chipsShown: true }) }),
  subscriptions: definition.subscriptions(({ model }) => [
    !model.chipsShown &&
      Subscription.make('context-cards-chips', model.chipsShown, () =>
        Stream.fromEffect(Effect.sleep(`${CHIPS_DELAY_MS} millis`)).pipe(
          Stream.as(ContextCardsMessage.ChipsShown()),
        ),
      ),
  ]),
};
type Update = Component.Update<Model, typeof ContextCardsMessage.Type, never, Props>;
export const contextCardsState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof ContextCardsMessage.Type) => state.update($, message),
};

/** What a view draws from its model and props. */
export function contextCardsView(model: Model, props: Props) {
  return {
    label: props.label,
    count: props.count,
    chipsShown: model.chipsShown,
    chunks: props.chunks.map((chunk, index) => ({
      chunk,
      tone: BADGE_TONES[index % BADGE_TONES.length] ?? 'accent',
      delay: index * CHIP_STAGGER_MS,
    })),
  };
}

/** The spoken text of a chunk's source chip. */
export const sourceLabel = (chunk: ContextChunk) => `Source: ${chunk.source}, ${chunk.badge}`;

/** The size of a standalone card, as the original prints it. */
export const charsLabel = (chars: number) => `${chars.toLocaleString('en-US')} characters`;
