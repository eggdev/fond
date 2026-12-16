import type { CardOptions } from '@repo/design-system/ui/options';
import { card as cardStyles } from '@repo/design-system/ui/styles/card';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function card<M>(h: Html.H<M>, options: CardOptions = {}) {
  return h.div.class(
    stylex.props(
      cardStyles.root,
      options.flat === true && cardStyles.flat,
      options.layout === 'row' && cardStyles.row,
      options.size === 'sm' && cardStyles.compact,
    ).className,
    options.className,
  );
}

export function cardHeader<M>(h: Html.H<M>, options: CardOptions = {}) {
  return h.div.class(stylex.props(cardStyles.header).className, options.className);
}

export function cardTitle<M>(h: Html.H<M>, options: CardOptions = {}) {
  return h.h3.class(stylex.props(cardStyles.title).className, options.className);
}

export function cardDescription<M>(h: Html.H<M>, options: CardOptions = {}) {
  return h.p.class(stylex.props(cardStyles.description).className, options.className);
}

export function cardContent<M>(h: Html.H<M>, options: CardOptions = {}) {
  return h.div.class(
    stylex.props(cardStyles.content, options.size === 'sm' && cardStyles.contentCompact).className,
    options.className,
  );
}

export function cardFooter<M>(h: Html.H<M>, options: CardOptions = {}) {
  return h.div.class(stylex.props(cardStyles.footer).className, options.className);
}
