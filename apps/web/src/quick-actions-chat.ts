import * as MarkdownBlocks from '@features/fond/model/markdown-blocks';
import * as QuickActionsLogic from '@features/fond/model/quick-actions-logic';
import * as Types from '@features/fond/model/quick-actions-types';
import type { IconOptions } from '@repo/design-system/ui/options';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { heading } from '@repo/design-system/ui/web/heading';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import { spinner } from '@repo/design-system/ui/web/spinner';
import { textarea } from '@repo/design-system/ui/web/textarea';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Array } from 'effect';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import {
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  CheckCircle2,
  CircleAlert,
  ReceiptText,
  ShoppingCart,
  Sparkles,
  SquarePen,
  UserCircle,
  UtensilsCrossed,
  X,
} from 'lucide';

type QaH = Html.H<Types.QuickActionsMessageType>;
type QaNode = View.Content<Types.QuickActionsMessageType, never>;

export const MODE_TITLES: Readonly<globalThis.Record<Types.QuickActionSheetModeType, string>> = {
  closed: 'Quick actions',
  menu: 'Quick actions',
  'track-meal': 'Track meal',
  'add-groceries': 'Add groceries',
  'agent-chat': 'Fond Agent',
};

export type SheetHeaderOptions = {
  readonly mode: Types.QuickActionSheetModeType;
  readonly profileName: string;
  readonly openShoppingCount: number;
  readonly hasMessages: boolean;
};

export type AgentChatViewOptions = {
  readonly model: Types.QuickActionsModelType;
  readonly activeProfileName: string;
  readonly photoButton: QaNode;
};

const openSheetMsg = (mode: Types.QuickActionSheetModeType) =>
  Types.QuickActionsMessage.OpenedSheet({ mode });

const OPEN_LIST = {
  label: 'Open list →',
  onPress: Types.QuickActionsMessage.TappedOpenShoppingList(),
};
const OPEN_TODAY = { label: 'Today →', onPress: Types.QuickActionsMessage.TappedOpenToday() };
const ACTION_DEST: Readonly<
  globalThis.Record<
    string,
    { readonly label: string; readonly onPress: Types.QuickActionsMessageType }
  >
> = {
  add_shopping_items: OPEN_LIST,
  toggle_shopping_item: OPEN_LIST,
  clear_checked_shopping_items: OPEN_LIST,
  add_pantry_items: {
    label: 'View pantry →',
    onPress: Types.QuickActionsMessage.TappedOpenPantry(),
  },
  log_meal: OPEN_TODAY,
  toggle_habit: OPEN_TODAY,
  save_checkin: OPEN_TODAY,
};

const ghostIconBtn = (
  h: QaH,
  glyph: IconOptions['icon'],
  ariaLabel: string,
  onPress: Types.QuickActionsMessageType,
) =>
  iconButton(h, { variant: 'ghost', size: 'sm', ariaLabel, onPress }).children(
    uiIcon(h, { icon: glyph, size: 16 }),
  );

export function renderSheetHeader(h: QaH, options: SheetHeaderOptions) {
  const { mode, profileName, openShoppingCount, hasMessages } = options;
  const isChat = mode === 'agent-chat';
  return h.div
    .class('flex items-center justify-between gap-2 border-b border-line px-4 py-3')
    .children(
      h.div
        .class('flex min-w-0 items-center gap-2')
        .children(
          mode !== 'menu' &&
            ghostIconBtn(
              h,
              ArrowLeft,
              'Back to quick actions',
              Types.QuickActionsMessage.OpenedMenu(),
            ),
          heading(h, 2).children(isChat ? 'Fond' : MODE_TITLES[mode]),
          isChat
            ? h.span.class('text-caption text-fg-muted').children('Neon')
            : badge(h, { label: profileName, variant: 'secondary', size: 'sm' }),
        ),
      h.div.class('flex items-center gap-1.5').children(
        isChat &&
          openShoppingCount > 0 &&
          button(h, {
            label: `Shopping list (${openShoppingCount})`,
            icon: ShoppingCart,
            variant: 'secondary',
            size: 'sm',
            onPress: Types.QuickActionsMessage.TappedOpenShoppingList(),
          }),
        isChat &&
          hasMessages &&
          ghostIconBtn(h, SquarePen, 'New chat', Types.QuickActionsMessage.ClearedChat()),
        ghostIconBtn(h, X, 'Close quick actions', Types.QuickActionsMessage.ClosedSheet()),
      ),
    );
}

export function renderMenuView(h: QaH, openShoppingCount: number) {
  const tiles = [
    [
      'track-meal',
      'Track meal',
      'Photo or note macros',
      UtensilsCrossed,
      openSheetMsg('track-meal'),
    ],
    [
      'add-groceries',
      'Add groceries',
      'Scan receipt to pantry',
      ReceiptText,
      openSheetMsg('add-groceries'),
    ],
    [
      'shopping-list',
      openShoppingCount > 0 ? `Shopping list (${openShoppingCount})` : 'Shopping list',
      openShoppingCount > 0 ? `${openShoppingCount} open to buy` : 'Plan & check off items',
      ShoppingCart,
      Types.QuickActionsMessage.TappedOpenShoppingList(),
    ],
    [
      'account',
      'Account',
      'Household & targets',
      UserCircle,
      Types.QuickActionsMessage.TappedAccount(),
    ],
  ] as const;

  return h.div.class('flex flex-col gap-3').children(
    WebCard.card(h, { size: 'sm' }).children(
      h.div.class('flex flex-wrap items-center justify-between gap-3').children(
        h.div.class('flex min-w-0 items-center gap-3').children(
          h.span
            .attr('aria-hidden', 'true')
            .class(
              'flex size-9 shrink-0 items-center justify-center rounded-pill bg-accent text-on-accent',
            )
            .children(uiIcon(h, { icon: Sparkles, size: 18 })),
          h.div
            .class('flex min-w-0 flex-col')
            .children(
              h.span.class('text-label font-semibold text-fg').children('Ask Fond Agent'),
              h.span
                .class('truncate text-caption text-fg-muted')
                .children('Gemini 4 Neon · meals, pantry, shopping & photos'),
            ),
        ),
        button(h, {
          label: 'Ask Fond Agent',
          icon: Sparkles,
          variant: 'secondary',
          size: 'sm',
          onPress: openSheetMsg('agent-chat'),
        }),
      ),
    ),
    h.div.class('grid grid-cols-2 gap-3').children(
      ...tiles.map(([key, label, caption, glyph, onPress]) =>
        WebCard.card(h, { size: 'sm' })
          .key(key)
          .children(
            h.div.class('flex flex-col items-center gap-2 text-center').children(
              h.span
                .attr('aria-hidden', 'true')
                .class(
                  'flex size-11 items-center justify-center rounded-pill border border-line bg-surface text-fg',
                )
                .children(uiIcon(h, { icon: glyph, size: 20 })),
              h.span.class('text-caption text-fg-muted tabular-nums').children(caption),
              button(h, { label, variant: 'secondary', size: 'sm', className: 'w-full', onPress }),
            ),
          ),
      ),
    ),
  );
}

const renderSpans = (h: QaH, spans: ReadonlyArray<MarkdownBlocks.InlineSpan>, prefix: string) =>
  spans.map((span, idx) => {
    const key = `${prefix}-s${idx}`;
    if (span.code === true) {
      return Typography.inlineCode(h).key(key).children(span.text);
    }
    return span.bold
      ? h.strong.key(key).class('font-semibold text-fg').children(span.text)
      : span.text;
  });

function renderMarkdown(h: QaH, entryId: string, content: string) {
  return h.div.class('flex flex-col gap-2').children(
    ...MarkdownBlocks.parseMarkdownBlocks(content).map((block, index) => {
      const key = `${entryId}-b${index}`;
      const spans = renderSpans(h, block.spans, key);
      if (block.kind === 'bullet' || block.kind === 'numbered') {
        const marker =
          block.kind === 'bullet'
            ? h.span.attr('aria-hidden', 'true').class('text-fg-muted').children('•')
            : h.span.class('shrink-0 text-fg-muted tabular-nums').children(`${block.number}.`);
        return h.div
          .key(key)
          .attr('role', 'listitem')
          .class('flex items-start gap-2 pl-1 text-body text-fg')
          .children(marker, h.span.class('min-w-0 flex-1').children(...spans));
      }
      return h.div
        .key(key)
        .class(
          block.kind === 'heading' ? 'pt-1 text-label font-semibold text-fg' : 'text-body text-fg',
        )
        .children(...spans);
    }),
  );
}

function actionReceiptRow(h: QaH, key: string, action: Types.ExecutedAction) {
  const dest = ACTION_DEST[action.kind];
  return h.div
    .key(key)
    .class(
      'flex items-center justify-between gap-2.5 rounded-control border border-line bg-surface-raised px-3 py-2',
    )
    .children(
      h.div.class('flex min-w-0 flex-1 items-center gap-2').children(
        h.span
          .attr('aria-hidden', 'true')
          .class('inline-flex shrink-0 text-success-fg')
          .children(uiIcon(h, { icon: CheckCircle2, size: 16 })),
        h.span.class('min-w-0 truncate text-caption font-medium text-fg').children(action.summary),
      ),
      dest !== undefined &&
        button(h, { label: dest.label, variant: 'ghost', size: 'sm', onPress: dest.onPress }),
    );
}

function starterPrompts(h: QaH) {
  return h.div.class('flex flex-col items-center gap-5 py-6').children(
    h.div.class('flex flex-col items-center gap-2.5 text-center').children(
      h.span
        .attr('aria-hidden', 'true')
        .class(
          'flex size-10 items-center justify-center rounded-pill border border-line bg-surface-raised text-accent-text',
        )
        .children(uiIcon(h, { icon: Sparkles, size: 18 })),
      h.span
        .class('text-title font-semibold tracking-tight text-fg')
        .children('What are we cooking or grabbing?'),
    ),
    h.div.class('w-full divide-y divide-line border-y border-line').children(
      ...QuickActionsLogic.AGENT_STARTER_PROMPTS.map((prompt, index) =>
        h.div
          .key(`starter-${index}`)
          .class('py-1')
          .children(
            button(h, {
              variant: 'ghost',
              size: 'sm',
              accessibleName: prompt,
              className: 'w-full',
              onPress: Types.QuickActionsMessage.TappedStarterPrompt({ prompt }),
            }).children(
              h.span
                .class('flex min-w-0 flex-1 items-center justify-between gap-2 text-left')
                .children(
                  h.span
                    .class('min-w-0 flex-1 truncate text-label font-normal text-fg')
                    .children(prompt),
                  h.span
                    .attr('aria-hidden', 'true')
                    .class('inline-flex shrink-0 text-fg-muted')
                    .children(uiIcon(h, { icon: ArrowUpRight, size: 16 })),
                ),
            ),
          ),
      ),
    ),
  );
}

function chatEntryView(h: QaH, entry: Types.AgentChatEntry) {
  if (entry.role === 'user') {
    return h.div
      .key(entry.id)
      .class('flex justify-end')
      .children(
        h.div
          .class(
            'flex max-w-sm flex-col gap-1.5 rounded-surface border border-line bg-surface-raised px-3.5 py-2.5 text-body text-fg',
          )
          .children(
            entry.hasPhoto &&
              badge(h, { label: 'Photo attached', variant: 'secondary', size: 'sm' }),
            h.span.class('whitespace-pre-wrap').children(entry.content),
          ),
      );
  }
  return h.div
    .key(entry.id)
    .class('flex flex-col gap-2.5')
    .children(
      renderMarkdown(h, entry.id, entry.content),
      Array.isReadonlyArrayNonEmpty(entry.actions) &&
        h.div
          .class('flex flex-col gap-1.5')
          .children(
            ...entry.actions.map((action, index) =>
              actionReceiptRow(h, `${entry.id}-a-${index}`, action),
            ),
          ),
    );
}

function composerCard(h: QaH, model: Types.QuickActionsModelType, photoButton: QaNode) {
  const canSend =
    !model.chatSending && (model.chatDraft.trim().length > 0 || model.photoBase64 !== null);
  return h.div.class('px-3 pt-2 pb-3').children(
    h.div
      .class(
        'flex flex-col gap-2.5 rounded-surface border border-line bg-surface-raised px-3.5 pt-3 pb-2.5 focus-within:border-line-strong',
      )
      .children(
        model.photoPreviewUri !== null &&
          h.div
            .class(
              'flex items-center justify-between gap-2 rounded-control border border-line bg-surface px-2.5 py-1.5',
            )
            .children(
              h.div.class('flex min-w-0 items-center gap-2').children(
                h.img
                  .attrs({
                    src: model.photoPreviewUri,
                    alt: model.photoLabel ?? 'Attached photo',
                  })
                  .class('size-9 rounded-control border border-line object-cover'),
                h.span
                  .class('truncate text-caption text-fg-muted')
                  .children(model.photoLabel ?? 'Photo attached'),
              ),
              ghostIconBtn(h, X, 'Remove attached photo', Types.QuickActionsMessage.ClearedPhoto()),
            ),
        textarea(h, { borderless: true, className: 'w-full' })
          .attrs({
            rows: '2',
            'aria-label': 'Message Fond Agent',
            placeholder: 'Ask Fond anything…',
          })
          .value(model.chatDraft)
          .on('input', ({ value }) => Types.QuickActionsMessage.UpdatedChatDraft({ value }))
          .on('keydown', ({ key, shift }) =>
            key === 'Enter' && !shift
              ? Types.QuickActionsMessage.SubmittedChatMessage()
              : undefined,
          ),
        h.div.class('flex items-center justify-between gap-2').children(
          h.div
            .class('flex items-center gap-2')
            .children(photoButton, h.span.class('text-caption text-fg-muted').children('Neon')),
          iconButton(h, {
            variant: 'default',
            size: 'sm',
            corners: 'circle',
            ariaLabel: model.chatSending ? 'Sending message' : 'Send message',
            disabled: !canSend,
            onPress: Types.QuickActionsMessage.SubmittedChatMessage(),
          }).children(
            model.chatSending
              ? spinner(h, { size: 'sm', label: 'Sending' })
              : uiIcon(h, { icon: ArrowUp, size: 16 }),
          ),
        ),
      ),
  );
}

export function renderAgentChatView(h: QaH, options: AgentChatViewOptions) {
  const { model, photoButton } = options;
  const hasMessages = Array.isReadonlyArrayNonEmpty(model.chatMessages);
  return h.div.class('flex min-h-0 flex-1 flex-col').children(
    h.div.class('min-h-0 flex-1 overflow-y-auto px-4 py-4').children(
      h.div.class('flex flex-col gap-4').children(
        model.chatError !== null &&
          WebAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            icon: CircleAlert,
            title: 'Could not reach Fond Agent',
            description: model.chatError,
          }),
        hasMessages
          ? h.div.class('flex flex-col gap-4').children(
              ...model.chatMessages.map((entry) => chatEntryView(h, entry)),
              model.chatSending &&
                h.div
                  .attr('role', 'status')
                  .class('flex items-center gap-2 text-caption text-fg-muted')
                  .children(
                    spinner(h, { size: 'sm', label: 'Fond is thinking' }),
                    'Fond is thinking…',
                  ),
            )
          : starterPrompts(h),
      ),
    ),
    composerCard(h, model, photoButton),
  );
}
