import { fillLabel } from '@repo/design-system/ui/labels';
import * as UiPipelineBoardOptions from '@repo/design-system/ui/pipeline-board-options';
import type {
  PipelineBoardLabels,
  PipelineBoardOptions,
  PipelineMove,
  PipelineView,
} from '@repo/design-system/ui/pipeline-board-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const stageSchema = Schema.Struct({ id: Schema.String, label: Schema.String });
const cardSchema = Schema.Struct({
  id: Schema.String,
  stage: Schema.String,
  name: Schema.String,
  detail: Schema.String,
  age: Schema.String,
  note: Schema.String,
});
const columnSchema = Schema.Struct({ id: Schema.String, cardIds: Schema.Array(Schema.String) });

export const pipelineBoardMessage = UiSchema.TaggedEnum({
  ViewChosen: { view: Schema.String },
  Searched: { query: Schema.String },
  /** A card landed in stage `to`, before card `before` (empty: at the end). */
  Dropped: { id: Schema.String, to: Schema.String, before: Schema.String },
  /** A card moved one stage over: `-1` toward the first stage, `1` toward the last. */
  Stepped: { id: Schema.String, delta: Schema.Number },
  Retried: {},
});

const pipelineBoardEvents = UiSchema.TaggedEnum({
  ViewChanged: { view: Schema.String },
  CardMoved: { id: Schema.String, from: Schema.String, to: Schema.String, index: Schema.Number },
  RetryPressed: {},
});

const labelsSchema = Schema.Struct({
  views: Schema.String,
  kanban: Schema.String,
  list: Schema.String,
  filter: Schema.String,
  stage: Schema.String,
  empty: Schema.String,
  noMatches: Schema.String,
  moveTo: Schema.String,
  moved: Schema.String,
  retry: Schema.String,
  error: Schema.String,
  loading: Schema.String,
}) satisfies Schema.Codec<PipelineBoardLabels>;

export const pipelineBoardSpec = {
  name: 'DesignSystemPipelineBoard',
  props: Schema.Struct({
    title: Schema.String,
    description: Schema.String,
    stages: Schema.Array(stageSchema),
    cards: Schema.Array(cardSchema),
    defaultView: Schema.String,
    status: Schema.Literals(['ready', 'loading', 'error']),
    errorMessage: Schema.String,
    pending: Schema.Array(Schema.String),
    /** No `onMove`: nothing could store a move, so cards do not move. */
    readOnly: Schema.Boolean,
    /** The caller passed `onRetry`, so the error state offers Retry. */
    canRetry: Schema.Boolean,
    labels: labelsSchema,
    className: Schema.String,
  }),
  model: Schema.Struct({
    view: Schema.String,
    query: Schema.String,
    /** The last move, which a screen reader hears once the caller's cards show it. */
    moved: Schema.NullOr(
      Schema.Struct({ id: Schema.String, to: Schema.String, index: Schema.Number }),
    ),
  }),
  message: pipelineBoardMessage,
  events: pipelineBoardEvents,
} as const;

type Model = typeof pipelineBoardSpec.model.Type;
type Props = typeof pipelineBoardSpec.props.Type;
type Msg = typeof pipelineBoardMessage.Type;
type Update = Component.Update<Model, Msg, typeof pipelineBoardEvents.Type, Props>;
export type PipelineCardProps = Props['cards'][number];
type Layout = ReadonlyArray<typeof columnSchema.Type>;

/** The cards of each stage, in order, from the caller's cards. */
export const pipelineLayout = (props: Props): Layout =>
  props.stages.map((s) => ({
    id: s.id,
    cardIds: props.cards.filter((c) => c.stage === s.id).map((c) => c.id),
  }));

/** Moves card `id` into stage `to` at `index` (clamped); null when nothing changes. */
export function pipelineMove(layout: Layout, id: string, to: string, index: number) {
  const from = layout.find((c) => c.cardIds.includes(id));
  if (from === undefined || !layout.some((c) => c.id === to)) {
    return null;
  }
  const before = from.cardIds.indexOf(id);
  const without = layout.map((c) => ({ id: c.id, cardIds: c.cardIds.filter((x) => x !== id) }));
  const target = without.find((c) => c.id === to)?.cardIds ?? [];
  const at = Math.max(0, Math.min(target.length, index));
  if (from.id === to && at === before) {
    return null;
  }
  const next = without.map((c) =>
    c.id === to ? { id: c.id, cardIds: [...target.slice(0, at), id, ...target.slice(at)] } : c,
  );
  return { layout: next, move: { id, from: from.id, to, index: at } satisfies PipelineMove };
}

const moved = ($: Update, id: string, result: ReturnType<typeof pipelineMove>) => {
  if (result === null || $.props.pending.includes(id)) {
    return $.model;
  }
  const { move } = result;
  return $.evolve({ moved: { id: move.id, to: move.to, index: move.index } }).emit(
    pipelineBoardEvents.CardMoved(move),
  );
};

/** What the live region says: the last move, once the caller's cards show it; a declined move says nothing. */
export function pipelineAnnouncement(props: Props, model: Model) {
  const { moved: last } = model;
  const card = last === null ? undefined : props.cards.find((c) => c.id === last.id);
  const index =
    card === undefined ? -1 : props.cards.filter((c) => c.stage === card.stage).indexOf(card);
  // Said once the caller's cards show the move and its write is no longer pending.
  if (
    last === null ||
    card === undefined ||
    card.stage !== last.to ||
    index !== last.index ||
    props.pending.includes(card.id)
  ) {
    return '';
  }
  const stage = props.stages.find((s) => s.id === last.to)?.label ?? last.to;
  return fillLabel(props.labels.moved, {
    item: card.name,
    column: stage,
    position: last.index + 1,
  });
}

export const pipelineBoardState = {
  init: Component.define(pipelineBoardSpec).init(($): Model => ({
    view: $.props.defaultView,
    query: '',
    moved: null,
  })),
  update: ($: Update, message: Msg) => {
    if (message._tag === 'ViewChosen') {
      return message.view === '' || message.view === $.model.view
        ? $.model
        : $.evolve({ view: message.view }).emit(
            pipelineBoardEvents.ViewChanged({ view: message.view }),
          );
    }
    if (message._tag === 'Searched') {
      return $.evolve({ query: message.query });
    }
    if (message._tag === 'Retried') {
      return $.emit(pipelineBoardEvents.RetryPressed());
    }
    const layout = pipelineLayout($.props);
    if (message._tag === 'Dropped') {
      const column = layout.find((c) => c.id === message.to);
      const rest = (column?.cardIds ?? []).filter((x) => x !== message.id);
      const at = message.before === '' ? rest.length : rest.indexOf(message.before);
      return moved(
        $,
        message.id,
        pipelineMove(layout, message.id, message.to, at === -1 ? rest.length : at),
      );
    }
    const at = layout.findIndex((c) => c.cardIds.includes(message.id));
    const target = layout[at + message.delta];
    return target === undefined || at === -1
      ? $.model
      : moved($, message.id, pipelineMove(layout, message.id, target.id, target.cardIds.length));
  },
};

/** The stages with the cards that match the search, in layout order. */
export function pipelineVisible(props: Props, model: Model) {
  const q = model.query.trim().toLowerCase();
  const byId = new Map(props.cards.map((c) => [c.id, c] as const));
  return props.stages.map((stage) => ({
    id: stage.id,
    label: stage.label,
    cards: (pipelineLayout(props).find((c) => c.id === stage.id)?.cardIds ?? [])
      .map((id) => byId.get(id))
      .filter((c): c is PipelineCardProps => c !== undefined)
      .filter((c) => q === '' || `${c.name} ${c.detail} ${c.note}`.toLowerCase().includes(q)),
  }));
}

/** The message a kanban drop means: the card landed before the next visible card of its stage. */
export function pipelineDropMessage(
  next: ReadonlyArray<{
    readonly id: string;
    readonly items: ReadonlyArray<{ readonly id: string }>;
  }>,
  info?: { readonly itemId: string; readonly toColumnId: string; readonly toIndex: number },
) {
  const items = next.find((c) => c.id === info?.toColumnId)?.items ?? [];
  return (
    info &&
    pipelineBoardMessage.Dropped({
      id: info.itemId,
      to: info.toColumnId,
      before: items[info.toIndex + 1]?.id ?? '',
    })
  );
}

export const pipelineViews = (labels: PipelineBoardLabels) =>
  [
    { view: 'kanban', label: labels.kanban },
    { view: 'list', label: labels.list },
  ] as const satisfies ReadonlyArray<{ readonly view: PipelineView; readonly label: string }>;

/** What the options hand the component as props. */
export const pipelineBoardProps = <M>(options: PipelineBoardOptions<M>): Props => ({
  title: options.title,
  description: options.description ?? '',
  stages: options.stages.map((s) => ({ id: s.id, label: s.label })),
  cards: options.cards.map((c) => ({
    id: c.id,
    stage: c.stage,
    name: c.name,
    detail: c.detail ?? '',
    age: c.age ?? '',
    note: c.note ?? '',
  })),
  defaultView: options.defaultView ?? 'kanban',
  status: options.status ?? 'ready',
  errorMessage: options.errorMessage ?? '',
  pending: [...(options.pending ?? [])],
  readOnly: options.onMove === undefined,
  canRetry: options.onRetry !== undefined,
  labels: { ...UiPipelineBoardOptions.pipelineBoardLabels, ...options.labels },
  className: options.className ?? '',
});

/** The options' callbacks, bound to the component's events. */
export const pipelineBoardEmit = <M>(options: PipelineBoardOptions<M>) => ({
  ViewChanged: ({ view }: { view: string }) =>
    options.onViewChange?.(view === 'list' ? 'list' : 'kanban'),
  CardMoved: (move: PipelineMove) => options.onMove?.(move),
  RetryPressed: () => options.onRetry?.(),
});
