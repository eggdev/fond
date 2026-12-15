import * as Types from '@features/fond/model/quick-actions-types';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { separator } from '@repo/design-system/ui/native/separator';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { textarea } from '@repo/design-system/ui/native/textarea';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Array } from 'effect';
import {
  ArrowUp,
  Camera,
  ChevronLeft,
  CircleAlert,
  ImagePlus,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  SquarePen,
  UserCircle,
  X,
} from 'lucide';

import * as QuickActionsMarkdown from '@/src/quick-actions-markdown';
import type { QuickActionsHandlers } from '@/src/quick-actions-sheets';

function renderChatHeader<M>(
  h: ThemedH<M>,
  hasMessages: boolean,
  openShoppingCount: number,
  actions: QuickActionsHandlers<M>,
) {
  const s = NativeTokens.nativeMetrics.spacing;
  return h.view
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: s * 2,
      paddingHorizontal: s * 3,
      paddingVertical: s * 2,
      borderBottomWidth: NativeTokens.nativeMetrics.hairline,
      borderBottomColor: h.reads.theme.line,
    })
    .children(
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: s * 1.5 }).children(
        button(h, {
          icon: ChevronLeft,
          accessibleName: 'Back',
          variant: 'ghost',
          size: 'icon-sm',
          onPress: actions.send(Types.QuickActionsMessage.OpenedMenu()),
        }),
        Typography.h4(h).children('Fond'),
        Typography.muted(h).children('· Neon'),
      ),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: s }).children(
        openShoppingCount > 0 &&
          button(h, {
            icon: ShoppingCart,
            label: String(openShoppingCount),
            accessibleName: `Shopping list (${openShoppingCount})`,
            variant: 'secondary',
            size: 'sm',
            onPress: actions.send(Types.QuickActionsMessage.TappedOpenShoppingList()),
          }),
        hasMessages &&
          button(h, {
            icon: SquarePen,
            accessibleName: 'New chat',
            variant: 'ghost',
            size: 'icon-sm',
            onPress: actions.send(Types.QuickActionsMessage.ClearedChat()),
          }),
        button(h, {
          icon: X,
          accessibleName: 'Close',
          variant: 'ghost',
          size: 'icon-sm',
          onPress: actions.send(Types.QuickActionsMessage.ClosedSheet()),
        }),
      ),
    );
}

function renderComposerCard<M>(
  h: ThemedH<M>,
  model: Types.QuickActionsModelType,
  canSend: boolean,
  actions: QuickActionsHandlers<M>,
) {
  const s = NativeTokens.nativeMetrics.spacing;
  const { theme } = h.reads;
  return h.view
    .style({ paddingHorizontal: s * 3, paddingTop: s * 2, paddingBottom: s * 2.5 })
    .children(
      h.view
        .style({
          backgroundColor: theme.surfaceRaised,
          borderRadius: s * 5.5,
          borderWidth: NativeTokens.nativeMetrics.hairline,
          borderColor: theme.line,
          paddingHorizontal: s * 3.5,
          paddingTop: s * 3,
          paddingBottom: s * 2.5,
          gap: s * 2,
        })
        .children(
          model.photoBase64 !== null &&
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: s * 2 }).children(
              badge(h, {
                label: model.photoLabel ?? 'Photo attached',
                variant: 'success-light',
                size: 'sm',
                dot: true,
              }),
              button(h, {
                icon: X,
                accessibleName: 'Remove attached photo',
                variant: 'ghost',
                size: 'icon-sm',
                onPress: actions.send(Types.QuickActionsMessage.ClearedPhoto()),
              }),
            ),
          textarea(h, { disabled: model.chatSending, borderless: true })
            .value(model.chatDraft)
            .placeholder('Ask Fond anything…')
            .prop('accessibilityLabel', 'Message Fond')
            .prop('nativeID', 'agent-chat-input')
            .prop('maxLength', 1500)
            .prop('returnKeyType', 'default')
            .on('input', ({ value }) =>
              actions.send(Types.QuickActionsMessage.UpdatedChatDraft({ value })),
            ),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })
            .children(
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: s }).children(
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
                Typography.muted(h).children('Neon'),
              ),
              iconButton(h, {
                variant: canSend ? 'default' : 'secondary',
                size: 'sm',
                corners: 'circle',
                ariaLabel: 'Send',
                disabled: !canSend,
                onPress: actions.send(Types.QuickActionsMessage.SubmittedChatMessage()),
              }).children(
                model.chatSending
                  ? spinner(h, { size: 'sm', label: 'Sending' })
                  : uiIcon(h, {
                      icon: ArrowUp,
                      size: 16,
                      color: canSend ? theme.onAccent : theme.fgMuted,
                    }),
              ),
            ),
        ),
    );
}

/** Fond Agent Chat sheet with editorial Markdown prose, tappable receipts, and floating composer. */
export function renderAgentChatSheet<M>(
  h: ThemedH<M>,
  model: Types.QuickActionsModelType,
  openShoppingCount: number,
  actions: QuickActionsHandlers<M>,
) {
  const s = NativeTokens.nativeMetrics.spacing;
  const hasMessages = Array.isReadonlyArrayNonEmpty(model.chatMessages);
  const canSend =
    !model.chatSending && (model.chatDraft.trim().length > 0 || model.photoBase64 !== null);
  return h.view.style({ flex: 1 }).children(
    renderChatHeader(h, hasMessages, openShoppingCount, actions),
    h.scroll
      .prop('keyboardShouldPersistTaps', 'handled')
      .style({ flex: 1 })
      .children(
        h.view.style({ padding: s * 4, gap: s * 3 }).children(
          !hasMessages && QuickActionsMarkdown.renderStarterPrompts(h, actions),
          hasMessages &&
            model.chatMessages.map((entry) =>
              QuickActionsMarkdown.renderChatEntry(h, entry, actions),
            ),
          model.chatSending &&
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: s * 2, paddingVertical: s })
              .children(
                spinner(h, { size: 'sm', label: 'Thinking' }),
                Typography.muted(h).children('Thinking'),
              ),
          model.chatError !== null &&
            NativeAlert.alert(h, {
              variant: 'destructive',
              size: 'sm',
              icon: CircleAlert,
              title: 'Could not reach Fond Agent',
              description: model.chatError,
            }),
        ),
      ),
    renderComposerCard(h, model, canSend, actions),
  );
}

/** Quick Actions root menu with prominent Ask Fond Agent pill and 2x2 quick capture & list tiles. */
export function renderQuickActionsMenu<M>(
  h: ThemedH<M>,
  openShoppingCount: number,
  actions: QuickActionsHandlers<M>,
) {
  const s = NativeTokens.nativeMetrics.spacing;
  const open = (mode: Types.QuickActionSheetModeType) =>
    actions.send(Types.QuickActionsMessage.OpenedSheet({ mode }));
  const shoppingLabel =
    openShoppingCount > 0 ? `Shopping list (${openShoppingCount})` : 'Shopping list';
  const tile = (label: string, name: string, shape: typeof Camera, onPress: M) =>
    h.view.style({ flex: 1, alignItems: 'center', gap: s * 2, paddingVertical: s * 2 }).children(
      button(h, {
        icon: shape,
        accessibleName: name,
        variant: 'secondary',
        size: 'icon',
        onPress,
      }),
      Typography.small(h).children(label),
    );
  return h.view.style({ padding: s * 4, gap: s * 4 }).children(
    h.view
      .style({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })
      .children(
        Typography.h4(h).children('Quick actions'),
        button(h, {
          icon: X,
          accessibleName: 'Close',
          variant: 'ghost',
          size: 'icon-sm',
          onPress: actions.send(Types.QuickActionsMessage.ClosedSheet()),
        }),
      ),
    h.view.style({ gap: s }).children(
      button(h, {
        label: 'Ask Fond Agent',
        icon: Sparkles,
        variant: 'secondary',
        size: 'lg',
        onPress: open('agent-chat'),
      }),
      Typography.muted(h).children('Neon · meals, pantry, shopping lists & photos'),
    ),
    separator(h),
    Typography.small(h).children('Quick capture'),
    h.view
      .style({ gap: s * 2 })
      .children(
        h.view
          .style({ flexDirection: 'row', gap: s * 2 })
          .children(
            tile('Track meal', 'Track meal', Camera, open('track-meal')),
            tile('Add groceries', 'Add groceries', ShoppingBag, open('add-groceries')),
          ),
        h.view
          .style({ flexDirection: 'row', gap: s * 2 })
          .children(
            tile(
              shoppingLabel,
              'Shopping list',
              ShoppingCart,
              actions.send(Types.QuickActionsMessage.TappedOpenShoppingList()),
            ),
            tile(
              'Account',
              'Account',
              UserCircle,
              actions.send(Types.QuickActionsMessage.TappedAccount()),
            ),
          ),
      ),
  );
}
