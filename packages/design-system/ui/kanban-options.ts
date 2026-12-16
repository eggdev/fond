export type KanbanColumn<T> = {
  readonly id: string;
  readonly title: string;
  readonly items: ReadonlyArray<T>;
  /** No card moves into or out of this column. */
  readonly disabled?: boolean | undefined;
};

/** One card's move: where it was and where it lands. */
export type KanbanMove = {
  readonly itemId: string;
  readonly fromColumnId: string;
  readonly toColumnId: string;
  readonly fromIndex: number;
  readonly toIndex: number;
};

/**
 * The board's generic words, in English by default. `{item}`, `{column}` and
 * `{position}` are filled in where a text names them.
 */
export type KanbanLabels = {
  /** A column with no cards. */
  readonly empty: string;
  readonly retry: string;
  /** The error text when `errorMessage` is left out. */
  readonly error: string;
  /** The loading state's accessible name. */
  readonly loading: string;
  /** How to move a card, read by a screen reader on each card. */
  readonly hint: string;
  readonly moveTo: string;
  readonly grabbed: string;
  readonly dropped: string;
  readonly moved: string;
  readonly cancelled: string;
  readonly card: string;
  /** The busy mark on a card whose move is being saved. */
  readonly saving: string;
};

export const kanbanLabels: KanbanLabels = {
  empty: 'No cards',
  retry: 'Retry',
  error: 'The board could not load. Check your connection.',
  loading: 'Loading the board',
  hint: 'Drag a card, or press Space to pick it up, the arrow keys to move it, Space to drop it and Escape to cancel. Arrow keys move between cards.',
  moveTo: 'Move {item} to {column}',
  grabbed: 'Picked up {item}.',
  dropped: 'Dropped {item}.',
  moved: '{item} moved to {column}, position {position}.',
  cancelled: 'Move cancelled. {item} is back in {column}.',
  card: 'sortable card',
  saving: 'Saving',
};

export type KanbanOptions<M, T, Content = unknown> = {
  readonly key: string;
  /** The board's accessible name, such as the project it tracks. */
  readonly label: string;
  /** The columns and their cards, in order. The caller owns them and answers `onMove`. */
  readonly columns: ReadonlyArray<KanbanColumn<T>>;
  readonly getItemId: (item: T) => string;
  /** The card's name, read by a screen reader and used in the move buttons. */
  readonly getItemLabel: (item: T) => string;
  readonly renderItem: (item: T) => Content;
  /**
   * A card was dragged, stepped with the keyboard or moved with a button. The
   * second argument is the board with the move applied; a caller that does not
   * store it keeps the old order. Without it the board is read-only.
   */
  readonly onMove?:
    | ((move: KanbanMove, next: ReadonlyArray<KanbanColumn<T>>) => M | undefined)
    | undefined;
  /** `loading` shows skeleton columns; `error` shows `errorMessage` and Retry. */
  readonly status?: 'ready' | 'loading' | 'error' | undefined;
  readonly errorMessage?: string | undefined;
  readonly onRetry?: (() => M | undefined) | undefined;
  /** Cards with a write in flight: they show busy and cannot move. */
  readonly pending?: ReadonlyArray<string> | undefined;
  readonly labels?: Partial<KanbanLabels> | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
};
