import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** Themed text for a slot that takes content rather than a string. */
export const copy = <M>(h: ThemedH<M>, text: string) =>
  h.text.style({ color: h.reads.theme.fg }).children(text);

type CopyItem = {
  readonly id: string;
  readonly title: string;
  readonly content: string;
  readonly meta?: string;
};

/** Accordion items whose title, meta and content are themed text. */
export const accordionItems = <M>(h: ThemedH<M>, items: ReadonlyArray<CopyItem>) =>
  items.map((item) => ({
    id: item.id,
    title: copy(h, item.title),
    content: copy(h, item.content),
    ...(item.meta === undefined ? {} : { meta: copy(h, item.meta) }),
  }));
