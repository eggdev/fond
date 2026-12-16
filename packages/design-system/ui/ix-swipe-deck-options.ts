export type IxSwipeChoice = 'left' | 'right';

export type IxSwipeDeckOptions<M, T, Content = unknown> = {
  /** Tells two decks in one view apart. */
  readonly key?: string | undefined;
  readonly items: ReadonlyArray<T>;
  readonly itemKey: (item: T) => string;
  readonly itemLabel: (item: T) => string;
  /** A card's content. */
  readonly children: (item: T) => Content;
  readonly onDecide?: ((item: T, choice: IxSwipeChoice) => M | undefined) | undefined;
  readonly onUndo?: ((item: T) => M | undefined) | undefined;
  readonly onReset?: (() => M | undefined) | undefined;
  readonly label?: string | undefined;
  readonly leftLabel?: string | undefined;
  readonly rightLabel?: string | undefined;
  readonly undoLabel?: string | undefined;
  readonly resetLabel?: string | undefined;
  readonly emptyLabel?: string | undefined;
  readonly height?: number | undefined;
  readonly threshold?: number | undefined;
  readonly peek?: number | undefined;
  readonly className?: string | undefined;
};
