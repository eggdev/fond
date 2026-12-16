import * as MarkdownBlocks from '@features/fond/model/markdown-blocks';
import type { InlineSpan, MarkdownBlock } from '@features/fond/model/markdown-blocks';
import * as Logic from '@features/fond/model/quick-actions-logic';
import * as Types from '@features/fond/model/quick-actions-types';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import * as NativeItem from '@repo/design-system/ui/native/item';
import { label } from '@repo/design-system/ui/native/label';
import { text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Array } from 'effect';
import { ArrowUpRight, CheckCircle2, Sparkles } from 'lucide';

import type { QuickActionsHandlers } from '@/src/quick-actions-sheets';

const SHOPPING_KINDS = new Set([
  'add_shopping_items',
  'toggle_shopping_item',
  'clear_checked_shopping_items',
]);
const TODAY_KINDS = new Set(['log_meal', 'toggle_habit']);

function receiptNavigation(kind: string) {
  if (SHOPPING_KINDS.has(kind)) {
    return { label: 'Open list →', message: Types.QuickActionsMessage.TappedOpenShoppingList() };
  }
  if (kind === 'add_pantry_items') {
    return { label: 'View pantry →', message: Types.QuickActionsMessage.TappedOpenPantry() };
  }
  if (TODAY_KINDS.has(kind)) {
    return { label: 'Today →', message: Types.QuickActionsMessage.TappedOpenToday() };
  }
  return null;
}

function renderInlineSpans<M>(h: ThemedH<M>, spans: ReadonlyArray<InlineSpan>, keyPrefix: string) {
  return spans.map((span, index) => {
    const spanKey = `${keyPrefix}-s-${index}`;
    if (span.code === true) {
      return Typography.inlineCode(h).key(spanKey).children(span.text);
    }
    if (span.bold) {
      return label(h).key(spanKey).children(span.text);
    }
    return span.text;
  });
}

function renderMarkdownBlock<M>(
  h: ThemedH<M>,
  block: MarkdownBlock,
  keyPrefix: string,
  index: number,
) {
  const s = NativeTokens.nativeMetrics.spacing;
  const blockKey = `${keyPrefix}-b-${index}`;
  const content = renderInlineSpans(h, block.spans, blockKey);

  if (block.kind === 'heading') {
    return h.view
      .key(blockKey)
      .style({ marginTop: s })
      .children(Typography.h4(h).children(content));
  }
  if (block.kind === 'bullet' || block.kind === 'numbered') {
    const marker = block.kind === 'bullet' ? '•' : `${block.number}.`;
    return h.view
      .key(blockKey)
      .style({ flexDirection: 'row', alignItems: 'flex-start', gap: s * 2 })
      .children(
        Typography.muted(h).children(marker),
        h.view.style({ flex: 1, minWidth: 0 }).children(text(h).children(content)),
      );
  }
  return text(h).key(blockKey).children(content);
}

const MARKDOWN_CACHE_LIMIT = 100;
const markdownBlockCache = new Map<string, ReadonlyArray<MarkdownBlock>>();

function cachedMarkdownBlocks(content: string): ReadonlyArray<MarkdownBlock> {
  const cached = markdownBlockCache.get(content);
  if (cached !== undefined) {
    return cached;
  }
  const parsed = MarkdownBlocks.parseMarkdownBlocks(content);
  if (markdownBlockCache.size >= MARKDOWN_CACHE_LIMIT) {
    const oldestKey = markdownBlockCache.keys().next().value;
    if (oldestKey !== undefined) {
      markdownBlockCache.delete(oldestKey);
    }
  }
  markdownBlockCache.set(content, parsed);
  return parsed;
}

/** Renders Markdown assistant replies as crisp native headings, lists, bold spans, and inline code. */
export function renderMarkdownContent<M>(h: ThemedH<M>, content: string, keyPrefix: string) {
  const s = NativeTokens.nativeMetrics.spacing;
  const blocks = cachedMarkdownBlocks(content);
  if (Array.isReadonlyArrayEmpty(blocks)) {
    return text(h).children(content);
  }
  return h.view
    .style({ gap: s * 1.5 })
    .children(blocks.map((block, index) => renderMarkdownBlock(h, block, keyPrefix, index)));
}

/** Editorial empty state for Fond Agent with centered Sparkles mark and hairline-separated prompts. */
export function renderStarterPrompts<M>(h: ThemedH<M>, actions: QuickActionsHandlers<M>) {
  const s = NativeTokens.nativeMetrics.spacing;
  const { theme } = h.reads;
  return h.view.style({ gap: s * 4, paddingTop: s * 4 }).children(
    h.view.style({ alignItems: 'center', gap: s * 2 }).children(
      h.view
        .style({
          width: NativeTokens.nativeMetrics.controlHeight,
          height: NativeTokens.nativeMetrics.controlHeight,
          borderRadius: NativeTokens.nativeMetrics.radiusPill,
          backgroundColor: theme.infoTint,
          alignItems: 'center',
          justifyContent: 'center',
        })
        .children(uiIcon(h, { icon: Sparkles, size: 20, color: theme.accentText })),
      Typography.h4(h).children('What are we cooking or grabbing?'),
      Typography.muted(h).children('Meals, pantry, shopping lists, and photo tracking.'),
    ),
    h.view
      .style({
        backgroundColor: theme.surface,
        borderRadius: NativeTokens.nativeMetrics.radiusSurface,
        borderWidth: NativeTokens.nativeMetrics.hairline,
        borderColor: theme.line,
        overflow: 'hidden',
      })
      .children(
        NativeItem.itemList(h).children(
          Logic.AGENT_STARTER_PROMPTS.map((prompt, index) =>
            NativeItem.item(h, {
              title: prompt,
              wrap: true,
              divider: index < Logic.AGENT_STARTER_PROMPTS.length - 1,
              trailing: uiIcon(h, { icon: ArrowUpRight, size: 16, color: theme.fgMuted }),
              onPress: actions.send(Types.QuickActionsMessage.TappedStarterPrompt({ prompt })),
            })
              .key(`qa-starter-${index}`)
              .prop('accessibilityLabel', prompt),
          ),
        ),
      ),
  );
}

function renderActionReceipts<M>(
  h: ThemedH<M>,
  executed: ReadonlyArray<Types.ExecutedAction>,
  actions: QuickActionsHandlers<M>,
) {
  const s = NativeTokens.nativeMetrics.spacing;
  const { theme } = h.reads;
  return h.view.style({ gap: s * 1.5 }).children(
    executed.map((action, index) => {
      const cta = receiptNavigation(action.kind);
      return h.view
        .key(`qa-action-${index}-${action.kind}`)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: s * 2,
          paddingHorizontal: s * 3,
          paddingVertical: s * 2,
          borderRadius: NativeTokens.nativeMetrics.radiusSurface,
          borderWidth: NativeTokens.nativeMetrics.hairline,
          borderColor: theme.line,
          backgroundColor: theme.surface,
        })
        .children(
          h.view
            .style({ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: s * 2 })
            .children(
              uiIcon(h, { icon: CheckCircle2, size: 15, color: theme.successFg }),
              h.view
                .style({ flex: 1, minWidth: 0 })
                .children(Typography.small(h).children(action.summary)),
            ),
          cta !== null &&
            button(h, {
              label: cta.label,
              variant: 'link',
              size: 'sm',
              onPress: actions.send(cta.message),
            }),
        );
    }),
  );
}

/** Renders a user bubble pill or borderless assistant Markdown prose with tappable action receipts. */
export function renderChatEntry<M>(
  h: ThemedH<M>,
  entry: Types.AgentChatEntry,
  actions: QuickActionsHandlers<M>,
) {
  const s = NativeTokens.nativeMetrics.spacing;
  const { theme } = h.reads;
  if (entry.role === 'user') {
    return h.view
      .key(entry.id)
      .style({
        alignSelf: 'flex-end',
        maxWidth: '84%',
        backgroundColor: theme.surfaceRaised,
        borderWidth: NativeTokens.nativeMetrics.hairline,
        borderColor: theme.line,
        borderRadius: s * 4.5,
        paddingHorizontal: s * 3.5,
        paddingVertical: s * 2.5,
        gap: s,
      })
      .children(
        entry.hasPhoto && badge(h, { label: 'Photo attached', variant: 'outline', size: 'sm' }),
        text(h).children(entry.content),
      );
  }
  return h.view
    .key(entry.id)
    .style({ alignSelf: 'stretch', gap: s * 2.5, paddingVertical: s })
    .children(
      renderMarkdownContent(h, entry.content, entry.id),
      Array.isReadonlyArrayNonEmpty(entry.actions) &&
        renderActionReceipts(h, entry.actions, actions),
    );
}
