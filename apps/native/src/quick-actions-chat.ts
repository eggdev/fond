import * as Types from '@features/fond/model/quick-actions-types';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import * as AlertDialog from '@repo/design-system/ui/native/alert-dialog';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { separator } from '@repo/design-system/ui/native/separator';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { text } from '@repo/design-system/ui/native/text';
import { textarea } from '@repo/design-system/ui/native/textarea';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { IconOptions } from '@repo/design-system/ui/options';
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

const SLOP = NativeTokens.nativeMetrics.spacing * 1.5;
const HIT_SLOP = { top: SLOP, bottom: SLOP, left: SLOP, right: SLOP };

function ghostIcon<M>(
  h: ThemedH<M>,
  icon: IconOptions['icon'],
  ariaLabel: string,
  onPress: M,
  size = 18,
  disabled = false,
) {
  return iconButton(h, {
    variant: 'ghost',
    size: 'sm',
    corners: 'circle',
    ariaLabel,
    disabled,
    onPress,
  })
    .prop('hitSlop', HIT_SLOP)
    .children(uiIcon(h, { icon, size, color: h.reads.theme.fgMuted }));
}

function renderChatUtilityBar<M>(
  h: ThemedH<M>,
  hasMessages: boolean,
  openShoppingCount: number,
  actions: QuickActionsHandlers<M>,
) {
  const s = NativeTokens.nativeMetrics.spacing;
  const openMode = (mode: Types.QuickActionSheetModeType) =>
    actions.send(Types.QuickActionsMessage.OpenedSheet({ mode }));
  return h.view
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: s * 1.5,
      paddingHorizontal: s * 3,
      paddingVertical: s * 2,
      borderBottomWidth: NativeTokens.nativeMetrics.hairline,
      borderBottomColor: h.reads.theme.line,
    })
    .children(
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: s, flex: 1 })
        .children(
          ghostIcon(h, ChevronLeft, 'Back', actions.send(Types.QuickActionsMessage.OpenedMenu())),
          button(h, {
            label: 'Meal',
            accessibleName: 'Track meal',
            variant: 'ghost',
            size: 'sm',
            onPress: openMode('track-meal'),
          }),
          button(h, {
            label: 'Groceries',
            accessibleName: 'Add groceries',
            variant: 'ghost',
            size: 'sm',
            onPress: openMode('add-groceries'),
          }),
          button(h, {
            label: 'Ask Fond',
            variant: 'secondary',
            size: 'sm',
            onPress: openMode('agent-chat'),
          }),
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
          AlertDialog.alertDialog(h, {
            key: 'confirm-new-chat',
            view: (d) =>
              h.view.children(
                d
                  .trigger()
                  .prop('accessibilityLabel', 'New chat')
                  .prop('hitSlop', HIT_SLOP)
                  .style({
                    width: NativeTokens.nativeMetrics.controlHeight - s * 2,
                    height: NativeTokens.nativeMetrics.controlHeight - s * 2,
                    borderRadius: NativeTokens.nativeMetrics.radiusPill,
                    alignItems: 'center',
                    justifyContent: 'center',
                  })
                  .children(uiIcon(h, { icon: SquarePen, size: 18, color: h.reads.theme.fgMuted })),
                d.content()?.children(
                  AlertDialog.alertDialogHeader(h).children(
                    d.title().children('Start a new chat?'),
                    d.description().children('This clears the current conversation.'),
                  ),
                  AlertDialog.alertDialogFooter(h).children(
                    d
                      .cancel()
                      .prop('accessibilityLabel', 'Cancel')
                      .children(text(h).children('Cancel')),
                    button(h, {
                      label: 'New chat',
                      variant: 'destructive',
                      size: 'sm',
                      onPress: actions.send(Types.QuickActionsMessage.ClearedChat()),
                    }),
                  ),
                ),
              ),
          }),
        ghostIcon(h, X, 'Close', actions.send(Types.QuickActionsMessage.ClosedSheet())),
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
  const clearPhoto = actions.send(Types.QuickActionsMessage.ClearedPhoto());
  return h.view
    .style({
      paddingHorizontal: s * 3,
      paddingTop: s * 1.5,
      paddingBottom: s * 2,
      backgroundColor: theme.bg,
    })
    .children(
      h.view
        .style({
          backgroundColor: theme.surfaceRaised,
          borderRadius: s * 6,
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
              ghostIcon(h, X, 'Remove attached photo', clearPhoto, 16, model.chatSending),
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
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: s * 1.5 })
                .children(
                  ghostIcon(
                    h,
                    Camera,
                    'Take photo for Fond',
                    actions.capturePhoto('chat', 'camera'),
                    19,
                    model.chatSending,
                  ),
                  ghostIcon(
                    h,
                    ImagePlus,
                    'Choose photo for Fond',
                    actions.capturePhoto('chat', 'library'),
                    19,
                    model.chatSending,
                  ),
                ),
              iconButton(h, {
                variant: canSend ? 'default' : 'secondary',
                size: 'sm',
                corners: 'circle',
                ariaLabel: 'Send',
                disabled: !canSend,
                onPress: actions.send(Types.QuickActionsMessage.SubmittedChatMessage()),
              })
                .prop('hitSlop', HIT_SLOP)
                .children(
                  model.chatSending
                    ? spinner(h, { size: 'sm', label: 'Sending' })
                    : uiIcon(h, {
                        icon: ArrowUp,
                        size: 17,
                        color: canSend ? theme.onAccent : theme.fgMuted,
                      }),
                ),
            ),
        ),
    );
}

/** Fond chat view with editorial Markdown prose, tappable receipts, and floating composer. */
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
    renderChatUtilityBar(h, hasMessages, openShoppingCount, actions),
    h.scroll
      .prop('keyboardDismissMode', 'interactive')
      .prop('keyboardShouldPersistTaps', 'handled')
      .style({ flex: 1 })
      .children(
        h.view
          .style({
            paddingHorizontal: s * 4,
            paddingTop: s * 3,
            paddingBottom: s * 4,
            gap: s * 3.5,
          })
          .children(
            !hasMessages && QuickActionsMarkdown.renderStarterPrompts(h, actions),
            hasMessages &&
              model.chatMessages.map((entry) =>
                QuickActionsMarkdown.renderChatEntry(h, entry, actions),
              ),
            model.chatSending &&
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: s * 2,
                  paddingVertical: s,
                })
                .children(
                  spinner(h, { size: 'sm', label: 'Thinking' }),
                  Typography.muted(h).children('Thinking'),
                ),
            model.chatError !== null &&
              NativeAlert.alert(h, {
                variant: 'destructive',
                size: 'sm',
                icon: CircleAlert,
                title: 'Could not reach Fond',
                description: model.chatError,
              }),
          ),
      ),
    renderComposerCard(h, model, canSend, actions),
  );
}

/** Quick Actions root menu with prominent Ask Fond trigger and 2x2 quick capture & list tiles. */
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
  const tile = (label: string, name: string, shape: IconOptions['icon'], onPress: M) =>
    button(h, {
      label,
      accessibleName: name,
      icon: shape,
      variant: 'secondary',
      size: 'lg',
      onPress,
    }).style({ flex: 1 });
  const shoppingMsg = actions.send(Types.QuickActionsMessage.TappedOpenShoppingList());
  const accountMsg = actions.send(Types.QuickActionsMessage.TappedAccount());
  return h.view
    .style({ paddingHorizontal: s * 4, paddingTop: s * 4, paddingBottom: s * 6, gap: s * 4 })
    .children(
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })
        .children(
          Typography.h4(h).children('Quick actions'),
          ghostIcon(h, X, 'Close', actions.send(Types.QuickActionsMessage.ClosedSheet())),
        ),
      h.view.style({ gap: s }).children(
        button(h, {
          label: 'Ask Fond',
          icon: Sparkles,
          variant: 'secondary',
          size: 'lg',
          onPress: open('agent-chat'),
        }),
        Typography.muted(h).children('Meals, pantry, shopping lists & photos'),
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
              tile(shoppingLabel, 'Shopping list', ShoppingCart, shoppingMsg),
              tile('Account', 'Account', UserCircle, accountMsg),
            ),
        ),
    );
}
