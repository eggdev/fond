import { card as cardStyles } from '@repo/design-system/ui/native/styles/card';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { CardOptions } from '@repo/design-system/ui/options';

export function card<M>(h: ThemedH<M>, options: CardOptions = {}) {
  const styles = cardStyles(h.reads.theme);
  return h.view.style({
    ...styles.root.view,
    ...(options.layout === 'row' && styles.row.view),
    ...(options.size === 'sm' && styles.compact.view),
  });
}

export function cardHeader<M>(h: ThemedH<M>, _options: CardOptions = {}) {
  return h.view.style(cardStyles(h.reads.theme).header.view);
}

export function cardTitle<M>(h: ThemedH<M>, _options: CardOptions = {}) {
  return h.text.prop('accessibilityRole', 'header').style(cardStyles(h.reads.theme).title.text);
}

export function cardDescription<M>(h: ThemedH<M>, _options: CardOptions = {}) {
  return h.text.style(cardStyles(h.reads.theme).description.text);
}

export function cardContent<M>(h: ThemedH<M>, options: CardOptions = {}) {
  const styles = cardStyles(h.reads.theme);
  return h.view.style({
    ...styles.content.view,
    ...(options.size === 'sm' && styles.contentCompact.view),
  });
}

export function cardFooter<M>(h: ThemedH<M>, _options: CardOptions = {}) {
  return h.view.style(cardStyles(h.reads.theme).footer.view);
}
