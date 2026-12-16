export type PipelineView = 'kanban' | 'list';

export type PipelineStage = {
  readonly id: string;
  readonly label: string;
};

export type PipelineCard = {
  readonly id: string;
  /** The stage the card is in. Cards keep their array order within a stage. */
  readonly stage: string;
  readonly name: string;
  /** A line under the name (a phone number, a company). */
  readonly detail?: string | undefined;
  /** A short age or date, shown at the right. */
  readonly age?: string | undefined;
  /** A note, shown under the card's details. */
  readonly note?: string | undefined;
};

export type PipelineMove = {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  /** The card's position in the stage it landed in. */
  readonly index: number;
};

/** The board's generic words, in English by default. `{item}`, `{column}`, `{count}`, `{position}` and `{query}` are filled in. */
export type PipelineBoardLabels = {
  /** The view switch's accessible name. */
  readonly views: string;
  readonly kanban: string;
  readonly list: string;
  readonly filter: string;
  /** A stage's accessible name in the List view. */
  readonly stage: string;
  /** A stage with no cards. */
  readonly empty: string;
  /** A stage where the filter hides every card. */
  readonly noMatches: string;
  readonly moveTo: string;
  readonly moved: string;
  readonly retry: string;
  /** The error text when `errorMessage` is left out. */
  readonly error: string;
  readonly loading: string;
};

export const pipelineBoardLabels: PipelineBoardLabels = {
  views: 'View',
  kanban: 'Kanban',
  list: 'List',
  filter: 'Filter cards',
  stage: '{column}, {count} cards',
  empty: 'No cards',
  noMatches: 'No cards match “{query}”',
  moveTo: 'Move {item} to {column}',
  moved: '{item} moved to {column}, position {position}.',
  retry: 'Retry',
  error: 'The pipeline could not load. Check your connection.',
  loading: 'Loading the pipeline',
};

export type PipelineBoardOptions<M> = {
  /** Tells two boards in one view apart; unique across the page. */
  readonly key?: string | undefined;
  readonly title: string;
  readonly description?: string | undefined;
  readonly stages: ReadonlyArray<PipelineStage>;
  /** The cards, which the caller owns: it answers `onMove` with the card in its new place. */
  readonly cards: ReadonlyArray<PipelineCard>;
  readonly defaultView?: PipelineView | undefined;
  /** A card was dragged, stepped or moved with a button. */
  readonly onMove?: ((move: PipelineMove) => M | undefined) | undefined;
  readonly onViewChange?: ((view: PipelineView) => M | undefined) | undefined;
  /** `loading` shows placeholder stages; `error` shows `errorMessage` and Retry. */
  readonly status?: 'ready' | 'loading' | 'error' | undefined;
  readonly errorMessage?: string | undefined;
  readonly onRetry?: (() => M | undefined) | undefined;
  /** Cards with a move in flight: they show busy and cannot move again. */
  readonly pending?: ReadonlyArray<string> | undefined;
  readonly labels?: Partial<PipelineBoardLabels> | undefined;
  readonly className?: string | undefined;
};

/** The cards with `move` applied: a caller's usual answer to `onMove`. */
export function applyPipelineMove(
  cards: ReadonlyArray<PipelineCard>,
  move: PipelineMove,
): ReadonlyArray<PipelineCard> {
  const card = cards.find((c) => c.id === move.id);
  if (card === undefined) {
    return cards;
  }
  const rest = cards.filter((c) => c.id !== move.id);
  const inStage = rest.filter((c) => c.stage === move.to);
  // Before the card now at `index` in the stage, or after the stage's last card.
  const anchor = inStage[move.index];
  const last = inStage.at(-1);
  let at = rest.length;
  if (anchor !== undefined) {
    at = rest.indexOf(anchor);
  } else if (last !== undefined) {
    at = rest.indexOf(last) + 1;
  }
  return [...rest.slice(0, at), { ...card, stage: move.to }, ...rest.slice(at)];
}
