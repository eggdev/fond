import * as MarkdownBlocks from '@features/fond/model/markdown-blocks';
import type * as Types from '@features/fond/model/quick-actions-types';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { Html } from 'effect/ui/html';

type QaH = Html.H<Types.QuickActionsMessageType>;

type NumberedItem = {
  readonly number: string;
  readonly spans: ReadonlyArray<MarkdownBlocks.InlineSpan>;
};

type GroupedMarkdown =
  | {
      readonly kind: 'heading' | 'paragraph';
      readonly spans: ReadonlyArray<MarkdownBlocks.InlineSpan>;
    }
  | {
      readonly kind: 'bullet-list';
      readonly items: ReadonlyArray<ReadonlyArray<MarkdownBlocks.InlineSpan>>;
    }
  | {
      readonly kind: 'numbered-list';
      readonly items: ReadonlyArray<NumberedItem>;
    };

function renderSpans(h: QaH, spans: ReadonlyArray<MarkdownBlocks.InlineSpan>, prefix: string) {
  return spans.map((span, idx) => {
    const key = `${prefix}-s${idx}`;
    if (span.code === true) {
      return Typography.inlineCode(h).key(key).children(span.text);
    }
    return span.bold
      ? h.strong.key(key).class('font-semibold text-fg').children(span.text)
      : span.text;
  });
}

function groupMarkdownBlocks(
  blocks: ReadonlyArray<MarkdownBlocks.MarkdownBlock>,
): ReadonlyArray<GroupedMarkdown> {
  const grouped: GroupedMarkdown[] = [];
  for (const block of blocks) {
    const prev = grouped.at(-1);
    if (block.kind === 'bullet') {
      if (prev?.kind === 'bullet-list') {
        grouped[grouped.length - 1] = { kind: 'bullet-list', items: [...prev.items, block.spans] };
      } else {
        grouped.push({ kind: 'bullet-list', items: [block.spans] });
      }
      continue;
    }
    if (block.kind === 'numbered') {
      const nextItem: NumberedItem = { number: block.number, spans: block.spans };
      if (prev?.kind === 'numbered-list') {
        grouped[grouped.length - 1] = {
          kind: 'numbered-list',
          items: [...prev.items, nextItem],
        };
      } else {
        grouped.push({ kind: 'numbered-list', items: [nextItem] });
      }
      continue;
    }
    grouped.push({ kind: block.kind, spans: block.spans });
  }
  return grouped;
}

/** Renders Markdown blocks with consecutive bullet/numbered items grouped in ARIA lists. */
export function renderMarkdown(h: QaH, entryId: string, content: string) {
  return h.div.class('flex flex-col gap-2').children(
    ...groupMarkdownBlocks(MarkdownBlocks.parseMarkdownBlocks(content)).map((group, index) => {
      const key = `${entryId}-b${index}`;
      if (group.kind === 'bullet-list') {
        return h.div
          .key(key)
          .attr('role', 'list')
          .class('flex flex-col gap-1.5 pl-1 text-body text-fg')
          .children(
            ...group.items.map((itemSpans, itemIdx) =>
              h.div
                .key(`${key}-i${itemIdx}`)
                .attr('role', 'listitem')
                .class('flex items-start gap-2')
                .children(
                  h.span.attr('aria-hidden', 'true').class('text-fg-muted').children('•'),
                  h.span
                    .class('min-w-0 flex-1')
                    .children(...renderSpans(h, itemSpans, `${key}-i${itemIdx}`)),
                ),
            ),
          );
      }
      if (group.kind === 'numbered-list') {
        return h.div
          .key(key)
          .attr('role', 'list')
          .class('flex flex-col gap-1.5 pl-1 text-body text-fg')
          .children(
            ...group.items.map((item, itemIdx) =>
              h.div
                .key(`${key}-i${itemIdx}`)
                .attr('role', 'listitem')
                .class('flex items-start gap-2')
                .children(
                  h.span.class('shrink-0 text-fg-muted tabular-nums').children(`${item.number}.`),
                  h.span
                    .class('min-w-0 flex-1')
                    .children(...renderSpans(h, item.spans, `${key}-i${itemIdx}`)),
                ),
            ),
          );
      }
      const spans = renderSpans(h, group.spans, key);
      return h.div
        .key(key)
        .class(
          group.kind === 'heading' ? 'pt-1 text-label font-semibold text-fg' : 'text-body text-fg',
        )
        .children(...spans);
    }),
  );
}
