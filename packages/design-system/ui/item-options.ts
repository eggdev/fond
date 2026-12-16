import type { View } from 'effect/ui';

export type ItemOptions<M, Content = View.Input<M>, Element = never> = {
  readonly title: string;
  /** The title wraps onto more lines instead of ending in an ellipsis. Use it when the title is the whole content, such as a note. */
  readonly wrap?: boolean | undefined;
  readonly subtitle?: string | undefined;
  /** An icon or avatar in the tile before the text. */
  readonly leading?: Content | undefined;
  /** An action or indicator after the text. */
  readonly trailing?: Content | undefined;
  /** Sits under the subtitle, inside the text column. */
  readonly content?: Content | undefined;
  readonly disabled?: boolean | undefined;
  /** Left out, an item is interactive: it takes hover, focus and press states. */
  readonly interactive?: boolean | undefined;
  /** Replaces the root, such as a link: `h.a.attr('href', '/x')`. */
  readonly element?: Element | undefined;
  /** Sent when the item is pressed. Without an `element`, web draws a button. */
  readonly onPress?: M | undefined;
  /**
   * Draws a hairline under the item. A web list with `divided` draws one under every
   * item but the last, so only native lists set this.
   */
  readonly divider?: boolean | undefined;
  readonly className?: string | undefined;
};

export type ItemListOptions = {
  /** Draws a hairline between the items on web. Native items take `divider`. */
  readonly divided?: boolean | undefined;
  readonly className?: string | undefined;
};
