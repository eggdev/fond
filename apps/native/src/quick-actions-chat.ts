import * as Logic from '@features/fond/model/quick-actions-logic';
import * as Types from '@features/fond/model/quick-actions-types';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { separator } from '@repo/design-system/ui/native/separator';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { text } from '@repo/design-system/ui/native/text';
import { textField } from '@repo/design-system/ui/native/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Array } from 'effect';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  CircleAlert,
  ImagePlus,
  MessageSquare,
  Send,
  ShoppingBag,
  Sparkles,
  UserCircle,
  X,
} from 'lucide';

import type { QuickActionsHandlers } from '@/src/quick-actions-sheets';

function renderChatHeader<M>(
  h: ThemedH<M>,
  hasMessages: boolean,
  actions: QuickActionsHandlers<M>,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  return h.view
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space * 2,
      paddingHorizontal: space * 4,
      paddingVertical: space * 3,
      borderBottomWidth: NativeTokens.nativeMetrics.hairline,
      borderBottomColor: h.reads.theme.line,
    })
    .children(
      button(h, {
        label: 'Back',
        icon: ChevronLeft,
        variant: 'ghost',
        size: 'sm',
        onPress: actions.send(Types.QuickActionsMessage.OpenedMenu()),
      }),
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', gap: space * 2 })
        .children(
          Typography.h4(h).children('Fond Agent'),
          badge(h, { label: 'Gemini 4 Neon', variant: 'secondary', size: 'sm' }),
        ),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: space }).children(
        hasMessages &&
          button(h, {
            label: 'Clear',
            variant: 'ghost',
            size: 'sm',
            onPress: actions.send(Types.QuickActionsMessage.ClearedChat()),
          }),
        button(h, {
          label: 'Close',
          icon: X,
          variant: 'ghost',
          size: 'sm',
          onPress: actions.send(Types.QuickActionsMessage.ClosedSheet()),
        }),
      ),
    );
}

function renderStarterPrompts<M>(h: ThemedH<M>, actions: QuickActionsHandlers<M>) {
  const space = NativeTokens.nativeMetrics.spacing;
  const { theme } = h.reads;
  return h.view.style({ gap: space * 3 }).children(
    h.view
      .style({ flexDirection: 'row', alignItems: 'center', gap: space * 2 })
      .children(
        uiIcon(h, { icon: Sparkles, size: 18, color: theme.accentText }),
        Typography.p(h).children('Ask Fond about meals, pantry, workouts, or snap a photo.'),
      ),
    h.view.style({ gap: space * 2 }).children(
      Logic.AGENT_STARTER_PROMPTS.map((prompt, index) =>
        h.view.key(`qa-starter-${index}`).children(
          button(h, {
            label: prompt,
            variant: 'outline',
            size: 'sm',
            onPress: actions.send(Types.QuickActionsMessage.TappedStarterPrompt({ prompt })),
          }),
        ),
      ),
    ),
  );
}

function renderActionReceipts<M>(h: ThemedH<M>, actions: ReadonlyArray<Types.ExecutedAction>) {
  const space = NativeTokens.nativeMetrics.spacing;
  const { theme } = h.reads;
  return h.view.style({ gap: space }).children(
    actions.map((action, index) =>
      h.view
        .key(`qa-action-${index}-${action.kind}`)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space * 2,
          paddingHorizontal: space * 2,
          paddingVertical: space,
          borderRadius: NativeTokens.nativeMetrics.radiusControl,
          backgroundColor: theme.successTint,
        })
        .children(
          uiIcon(h, { icon: CheckCircle2, size: 14, color: theme.successFg }),
          Typography.small(h).children(action.summary),
        ),
    ),
  );
}

function renderChatBubble<M>(h: ThemedH<M>, entry: Types.AgentChatEntry) {
  const space = NativeTokens.nativeMetrics.spacing;
  const { theme } = h.reads;
  if (entry.role === 'user') {
    return h.view
      .key(entry.id)
      .style({
        alignSelf: 'flex-end',
        backgroundColor: theme.accent,
        borderRadius: NativeTokens.nativeMetrics.radiusSurface,
        paddingHorizontal: space * 3,
        paddingVertical: space * 2,
        gap: space,
      })
      .children(
        entry.hasPhoto && badge(h, { label: 'Photo attached', variant: 'outline', size: 'sm' }),
        text(h).children(entry.content),
      );
  }

  return h.view
    .key(entry.id)
    .style({
      alignSelf: 'flex-start',
      backgroundColor: theme.surfaceRaised,
      borderWidth: NativeTokens.nativeMetrics.hairline,
      borderColor: theme.line,
      borderRadius: NativeTokens.nativeMetrics.radiusSurface,
      paddingHorizontal: space * 3,
      paddingVertical: space * 3,
      gap: space * 2,
    })
    .children(
      Typography.p(h).children(entry.content),
      Array.isReadonlyArrayNonEmpty(entry.actions) && renderActionReceipts(h, entry.actions),
      entry.runtime !== null && Typography.muted(h).children(entry.runtime),
    );
}

/** Fond Agent Chat sheet wired to Gemini 4 Neon with photo capture and executed action receipts. */
export function renderAgentChatSheet<M>(
  h: ThemedH<M>,
  model: Types.QuickActionsModelType,
  actions: QuickActionsHandlers<M>,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  const { theme } = h.reads;
  const hasMessages = Array.isReadonlyArrayNonEmpty(model.chatMessages);
  const canSend =
    !model.chatSending && (model.chatDraft.trim().length > 0 || model.photoBase64 !== null);

  return h.view.style({ flex: 1 }).children(
    renderChatHeader(h, hasMessages, actions),
    h.scroll
      .prop('keyboardShouldPersistTaps', 'handled')
      .style({ flex: 1 })
      .children(
        h.view.style({ padding: space * 4, gap: space * 3 }).children(
          !hasMessages && renderStarterPrompts(h, actions),
          hasMessages && model.chatMessages.map((entry) => renderChatBubble(h, entry)),
          model.chatSending &&
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: space * 2 })
              .children(
                spinner(h, { size: 'sm', label: 'Neon is thinking' }),
                Typography.muted(h).children('Neon is thinking'),
              ),
          model.chatError !== null &&
            NativeAlert.alert(h, {
              variant: 'destructive',
              size: 'sm',
              icon: CircleAlert,
              title: 'Fond Agent error',
              description: model.chatError,
            }),
        ),
      ),
    h.view
      .style({
        borderTopWidth: NativeTokens.nativeMetrics.hairline,
        borderTopColor: theme.line,
        paddingHorizontal: space * 3,
        paddingVertical: space * 3,
        gap: space * 2,
      })
      .children(
        model.photoBase64 !== null &&
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: space * 2 }).children(
            badge(h, {
              label: model.photoLabel ?? 'Photo attached',
              variant: 'success-light',
              size: 'sm',
              dot: true,
            }),
            button(h, {
              label: 'Clear',
              variant: 'ghost',
              size: 'sm',
              onPress: actions.send(Types.QuickActionsMessage.ClearedPhoto()),
            }),
          ),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: space * 2 }).children(
          button(h, {
            icon: Camera,
            accessibleName: 'Take photo for Fond Agent',
            variant: 'ghost',
            size: 'icon-sm',
            onPress: actions.capturePhoto('chat', 'camera'),
          }),
          button(h, {
            icon: ImagePlus,
            accessibleName: 'Choose photo for Fond Agent',
            variant: 'ghost',
            size: 'icon-sm',
            onPress: actions.capturePhoto('chat', 'library'),
          }),
          h.view.style({ flex: 1, minWidth: 0 }).children(
            textField(h, {
              label: 'Ask Neon or log meals & groceries',
              value: model.chatDraft,
              maxLength: 1000,
              onUpdate: (value) =>
                actions.send(Types.QuickActionsMessage.UpdatedChatDraft({ value })),
            }).on('submit', actions.send(Types.QuickActionsMessage.SubmittedChatMessage())),
          ),
          button(h, {
            label: 'Send',
            icon: Send,
            variant: 'primary',
            size: 'sm',
            loading: model.chatSending,
            loadingLabel: 'Sending',
            disabled: !canSend,
            onPress: actions.send(Types.QuickActionsMessage.SubmittedChatMessage()),
          }),
        ),
      ),
  );
}

function renderActionTile<M>(h: ThemedH<M>, label: string, iconShape: typeof Camera, onPress: M) {
  const space = NativeTokens.nativeMetrics.spacing;
  return h.view
    .style({ flex: 1, alignItems: 'center', gap: space * 2, paddingVertical: space * 2 })
    .children(
      button(h, {
        icon: iconShape,
        accessibleName: label,
        variant: 'secondary',
        size: 'icon',
        onPress,
      }),
      Typography.small(h).children(label),
    );
}

/** Neighborhood-style Quick Actions root menu with Ask Fond Agent pill and 2x2 quick capture tiles. */
export function renderQuickActionsMenu<M>(h: ThemedH<M>, actions: QuickActionsHandlers<M>) {
  const space = NativeTokens.nativeMetrics.spacing;
  const open = (mode: Types.QuickActionSheetModeType) =>
    actions.send(Types.QuickActionsMessage.OpenedSheet({ mode }));
  return h.view.style({ padding: space * 4, gap: space * 4 }).children(
    h.view
      .style({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })
      .children(
        Typography.h4(h).children('Quick actions'),
        button(h, {
          label: 'Close',
          icon: X,
          variant: 'ghost',
          size: 'sm',
          onPress: actions.send(Types.QuickActionsMessage.ClosedSheet()),
        }),
      ),
    h.view.style({ gap: space }).children(
      button(h, {
        label: 'Ask Fond Agent',
        icon: Sparkles,
        variant: 'secondary',
        size: 'lg',
        onPress: open('agent-chat'),
      }),
      Typography.muted(h).children('Gemini 4 Neon · meals, pantry, workouts & photos'),
    ),
    separator(h),
    Typography.small(h).children('Quick capture'),
    h.view
      .style({ gap: space * 2 })
      .children(
        h.view
          .style({ flexDirection: 'row', gap: space * 2 })
          .children(
            renderActionTile(h, 'Track meal', Camera, open('track-meal')),
            renderActionTile(h, 'Add groceries', ShoppingBag, open('add-groceries')),
          ),
        h.view
          .style({ flexDirection: 'row', gap: space * 2 })
          .children(
            renderActionTile(h, 'Agent chat', MessageSquare, open('agent-chat')),
            renderActionTile(
              h,
              'Account',
              UserCircle,
              actions.send(Types.QuickActionsMessage.TappedAccount()),
            ),
          ),
      ),
  );
}
