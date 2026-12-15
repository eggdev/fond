import * as QuickActionsLogic from '@features/fond/model/quick-actions-logic';
import * as Types from '@features/fond/model/quick-actions-types';
import type { IconOptions } from '@repo/design-system/ui/options';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { heading } from '@repo/design-system/ui/web/heading';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { Array } from 'effect';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import {
  ArrowLeft,
  CircleAlert,
  MessageSquare,
  ReceiptText,
  Send,
  Sparkles,
  Trash2,
  UserCircle,
  UtensilsCrossed,
  X,
} from 'lucide';

type QaH = Html.H<Types.QuickActionsMessageType>;

export const MODE_TITLES: Readonly<globalThis.Record<Types.QuickActionSheetModeType, string>> = {
  closed: 'Quick actions',
  menu: 'Quick actions',
  'track-meal': 'Track meal',
  'add-groceries': 'Add groceries',
  'agent-chat': 'Fond Agent',
};

export type AgentChatViewOptions = {
  readonly model: Types.QuickActionsModelType;
  readonly activeProfileName: string;
  readonly photoButton: View.Content<Types.QuickActionsMessageType, never>;
};

type MenuTile = {
  readonly key: string;
  readonly label: string;
  readonly caption: string;
  readonly icon: IconOptions['icon'];
  readonly onPress: Types.QuickActionsMessageType;
};

export function renderSheetHeader(
  h: QaH,
  mode: Types.QuickActionSheetModeType,
  profileName: string,
) {
  return h.div
    .class('flex items-center justify-between gap-2 border-b border-line px-4 py-3')
    .children(
      h.div.class('flex min-w-0 items-center gap-2').children(
        mode !== 'menu' &&
          button(h, {
            icon: ArrowLeft,
            accessibleName: 'Back to quick actions',
            variant: 'ghost',
            size: 'icon-sm',
            onPress: Types.QuickActionsMessage.OpenedMenu(),
          }),
        heading(h, 2).children(MODE_TITLES[mode]),
        badge(h, { label: profileName, variant: 'secondary', size: 'sm' }),
      ),
      button(h, {
        icon: X,
        accessibleName: 'Close quick actions',
        variant: 'ghost',
        size: 'icon-sm',
        onPress: Types.QuickActionsMessage.ClosedSheet(),
      }),
    );
}

export function renderMenuView(h: QaH) {
  const tiles: ReadonlyArray<MenuTile> = [
    {
      key: 'track-meal',
      label: 'Track meal',
      caption: 'Photo or note macros',
      icon: UtensilsCrossed,
      onPress: Types.QuickActionsMessage.OpenedSheet({ mode: 'track-meal' }),
    },
    {
      key: 'add-groceries',
      label: 'Add groceries',
      caption: 'Scan receipt to pantry',
      icon: ReceiptText,
      onPress: Types.QuickActionsMessage.OpenedSheet({ mode: 'add-groceries' }),
    },
    {
      key: 'agent-chat',
      label: 'Agent chat',
      caption: 'Ask or log with Neon',
      icon: MessageSquare,
      onPress: Types.QuickActionsMessage.OpenedSheet({ mode: 'agent-chat' }),
    },
    {
      key: 'account',
      label: 'Account',
      caption: 'Household & targets',
      icon: UserCircle,
      onPress: Types.QuickActionsMessage.TappedAccount(),
    },
  ];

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
                .children('Gemini 4 Neon · meals, pantry, workouts & photos'),
            ),
        ),
        button(h, {
          label: 'Ask Fond Agent',
          icon: Sparkles,
          variant: 'secondary',
          size: 'sm',
          onPress: Types.QuickActionsMessage.OpenedSheet({ mode: 'agent-chat' }),
        }),
      ),
    ),
    h.div.class('grid grid-cols-2 gap-3').children(
      ...tiles.map((tile) =>
        WebCard.card(h, { size: 'sm' })
          .key(tile.key)
          .children(
            h.div.class('flex flex-col items-center gap-2 text-center').children(
              h.span
                .attr('aria-hidden', 'true')
                .class(
                  'flex size-11 items-center justify-center rounded-pill border border-line bg-surface text-fg',
                )
                .children(uiIcon(h, { icon: tile.icon, size: 20 })),
              h.span.class('text-caption text-fg-muted').children(tile.caption),
              button(h, {
                label: tile.label,
                variant: 'secondary',
                size: 'sm',
                className: 'w-full',
                onPress: tile.onPress,
              }),
            ),
          ),
      ),
    ),
  );
}

function starterPrompts(h: QaH) {
  return h.div.class('flex flex-col gap-2.5 py-1').children(
    h.div
      .class('flex items-center gap-2 text-fg-muted')
      .children(
        uiIcon(h, { icon: Sparkles, size: 16 }),
        h.span.class('text-caption font-medium').children('Try asking Fond Agent'),
      ),
    h.div.class('flex flex-col gap-2').children(
      ...QuickActionsLogic.AGENT_STARTER_PROMPTS.map((prompt, index) =>
        h.div.key(`starter-${index}`).children(
          button(h, {
            label: prompt,
            variant: 'outline',
            size: 'sm',
            className: 'w-full',
            onPress: Types.QuickActionsMessage.TappedStarterPrompt({ prompt }),
          }),
        ),
      ),
    ),
  );
}

function chatEntryBubble(h: QaH, entry: Types.AgentChatEntry) {
  if (entry.role === 'user') {
    return h.div
      .key(entry.id)
      .class('flex justify-end')
      .children(
        h.div
          .class(
            'flex max-w-sm flex-col gap-1.5 rounded-surface bg-accent px-3.5 py-2.5 text-body text-on-accent',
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
    .class('flex justify-start')
    .children(
      h.div
        .class(
          'flex max-w-md flex-col gap-2 rounded-surface border border-line bg-surface px-3.5 py-2.5 text-body text-fg',
        )
        .children(
          h.div
            .class('flex flex-wrap items-center gap-2')
            .children(
              h.span.class('text-caption font-medium text-fg-muted').children('Fond Agent'),
              entry.runtime !== null &&
                badge(h, { label: entry.runtime, variant: 'outline', size: 'sm' }),
            ),
          h.span.class('whitespace-pre-wrap').children(entry.content),
          Array.isReadonlyArrayNonEmpty(entry.actions) &&
            h.div.class('flex flex-wrap gap-1.5 pt-1').children(
              ...entry.actions.map((action, index) =>
                h.span.key(`${entry.id}-action-${index}`).children(
                  badge(h, {
                    label: action.summary,
                    variant: 'success-light',
                    size: 'sm',
                    dot: true,
                  }),
                ),
              ),
            ),
        ),
    );
}

function attachedPhotoBar(h: QaH, model: Types.QuickActionsModelType) {
  if (model.photoPreviewUri === null) {
    return null;
  }
  return h.div
    .class(
      'flex items-center justify-between gap-2 rounded-control border border-line bg-surface px-2.5 py-1.5',
    )
    .children(
      h.div
        .class('flex min-w-0 items-center gap-2')
        .children(
          h.img
            .attrs({ src: model.photoPreviewUri, alt: model.photoLabel ?? 'Attached photo' })
            .class('size-9 rounded-control border border-line object-cover'),
          h.span
            .class('truncate text-caption text-fg-muted')
            .children(model.photoLabel ?? 'Photo attached'),
        ),
      button(h, {
        icon: X,
        accessibleName: 'Remove attached photo',
        variant: 'ghost',
        size: 'icon-sm',
        onPress: Types.QuickActionsMessage.ClearedPhoto(),
      }),
    );
}

export function renderAgentChatView(h: QaH, options: AgentChatViewOptions) {
  const { model, activeProfileName, photoButton } = options;
  const hasMessages = Array.isReadonlyArrayNonEmpty(model.chatMessages);

  return h.div.class('flex flex-col gap-3').children(
    h.div.class('flex items-center justify-between gap-2').children(
      h.span
        .class('text-caption text-fg-muted')
        .children(`Gemini 4 Neon · coaching ${activeProfileName}`),
      hasMessages &&
        button(h, {
          label: 'Clear',
          icon: Trash2,
          variant: 'ghost',
          size: 'sm',
          onPress: Types.QuickActionsMessage.ClearedChat(),
        }),
    ),
    model.chatError !== null &&
      WebAlert.alert(h, {
        variant: 'destructive',
        size: 'sm',
        icon: CircleAlert,
        title: 'Could not reach Fond Agent',
        description: model.chatError,
      }),
    hasMessages
      ? h.div
          .class('flex max-h-80 flex-col gap-2.5 overflow-y-auto pr-1')
          .children(
            ...model.chatMessages.map((entry) => chatEntryBubble(h, entry)),
            model.chatSending &&
              h.div
                .attr('role', 'status')
                .class(
                  'self-start rounded-surface border border-line bg-surface px-3 py-2 text-caption text-fg-muted',
                )
                .children('Fond Agent is thinking…'),
          )
      : starterPrompts(h),
    attachedPhotoBar(h, model),
    h.div.class('flex items-center gap-2 border-t border-line pt-3').children(
      photoButton,
      input(h, { className: 'min-w-0 flex-1' })
        .attrs({
          type: 'text',
          'aria-label': 'Message Fond Agent',
          placeholder: 'Ask about meals, macros, pantry or workouts…',
        })
        .value(model.chatDraft)
        .on('input', ({ value }) => Types.QuickActionsMessage.UpdatedChatDraft({ value }))
        .on('keydown', ({ key, shift }) =>
          key === 'Enter' && !shift ? Types.QuickActionsMessage.SubmittedChatMessage() : undefined,
        ),
      button(h, {
        label: 'Send',
        icon: Send,
        variant: 'primary',
        size: 'sm',
        loading: model.chatSending,
        loadingLabel: 'Sending',
        onPress: Types.QuickActionsMessage.SubmittedChatMessage(),
      }),
    ),
  );
}
