import * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType } from '@features/fond/model/fond-messages';
import type { FondViewState, ShoppingGroup } from '@features/fond/model/pantry-state';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import * as NativeList from '@repo/design-system/ui/native/list';
import { swipeRow } from '@repo/design-system/ui/native/swipe-row';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { ShoppingListItem } from '@repo/fond/contract/fond';
import { Array } from 'effect';
import { Check, CheckCircle2, CircleAlert, Pencil, ShoppingCart, Sparkles, Trash2 } from 'lucide';

function itemSubtitle(item: ShoppingListItem): string {
  return [item.quantity.trim(), item.note.trim()].filter(Boolean).join(' · ');
}

function shoppingItemRow(h: NativeFondH, item: ShoppingListItem, checked: boolean) {
  const space = NativeTokens.nativeMetrics.spacing;
  const subtitle = itemSubtitle(item);
  const toggleKey = checked ? `shop-checked-${item.id}` : `shop-open-${item.id}`;

  return swipeRow(h, {
    key: `native-shopping-swipe-${item.id}`,
    leadingPrimary: {
      label: checked ? 'Undo' : 'Got it',
      icon: Check,
      tone: checked ? 'warning' : 'success',
      onTrigger: Messages.FondMessage.ToggledShoppingItem({ id: item.id, checked: !checked }),
    },
    trailingPrimary: {
      label: 'Remove',
      icon: Trash2,
      tone: 'danger',
      onTrigger: Messages.FondMessage.RemovedShoppingItem({ id: item.id }),
    },
    children: NativeList.listItem(h)
      .key(`native-shopping-row-${item.id}`)
      .children(
        h.view
          .style({
            flex: 1,
            minWidth: 0,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: space * 2,
            paddingVertical: space * 2,
            ...(checked ? { opacity: 0.65 } : {}),
          })
          .children(
            h.view.style({ flex: 1, minWidth: 0, gap: space * 0.5 }).children(
              NativeCheckbox.checkbox(h, {
                key: toggleKey,
                label: item.name,
                checked,
                onToggle: (next) =>
                  Messages.FondMessage.ToggledShoppingItem({ id: item.id, checked: next }),
              }),
              subtitle.length > 0 &&
                h.view
                  .style({ paddingLeft: space * 7 })
                  .children(Typography.muted(h).children(subtitle)),
            ),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: space * 0.5 }).children(
              button(h, {
                accessibleName: `Edit ${item.name}`,
                icon: Pencil,
                variant: 'ghost',
                size: 'icon-sm',
                onPress: Messages.FondMessage.OpenedShoppingEditor({ id: item.id }),
              }),
              button(h, {
                accessibleName: `Remove ${item.name}`,
                icon: Trash2,
                variant: 'ghost',
                size: 'icon-sm',
                onPress: Messages.FondMessage.RemovedShoppingItem({ id: item.id }),
              }),
            ),
          ),
      ),
  });
}

function aisleGroupSection(h: NativeFondH, group: ShoppingGroup) {
  const space = NativeTokens.nativeMetrics.spacing;
  return h.view
    .key(`native-shopping-group-${group.aisle}`)
    .style({ gap: space * 1.5 })
    .children(
      h.view
        .style({ paddingHorizontal: space })
        .children(Typography.muted(h).children(group.label)),
      NativeList.list(h).children(group.items.map((item) => shoppingItemRow(h, item, false))),
    );
}

function checkedCartSection(h: NativeFondH, model: FondModelType, state: FondViewState) {
  const space = NativeTokens.nativeMetrics.spacing;
  return h.view.style({ gap: space * 2 }).children(
    h.view
      .style({
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space * 2,
      })
      .children(
        Typography.h4(h).children(`In cart (${state.checkedShoppingCount})`),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: space * 2 }).children(
          Confirm.confirmActionButton(h, {
            key: 'confirm-clear-checked-shopping',
            label: 'Clear checked',
            variant: 'ghost',
            size: 'sm',
            disabled: model.movingShopping,
            title: 'Clear checked items?',
            description:
              state.checkedShoppingCount === 1
                ? 'Remove 1 checked item from your shopping list?'
                : `Remove ${state.checkedShoppingCount} checked items from your shopping list?`,
            confirmLabel: 'Clear checked',
            onConfirm: Messages.FondMessage.ClickedClearCheckedShopping(),
          }),
          button(h, {
            label: `Move ${state.checkedShoppingCount} to pantry`,
            variant: 'primary',
            size: 'sm',
            loading: model.movingShopping,
            loadingLabel: 'Moving',
            disabled: model.movingShopping,
            onPress: Messages.FondMessage.ClickedMoveCheckedToPantry(),
          }),
        ),
      ),
    NativeList.list(h).children(
      state.checkedShoppingItems.map((item) => shoppingItemRow(h, item, true)),
    ),
  );
}

/** Native Shopping List panel inside Pantry with swipe rows, edit sheet, and in-cart pantry transfer. */
export function nativeShoppingPanel(h: NativeFondH, model: FondModelType, state: FondViewState) {
  const space = NativeTokens.nativeMetrics.spacing;
  const { theme } = h.reads;
  const hasChecked = state.checkedShoppingCount > 0;
  const addVariant: 'primary' | 'secondary' = hasChecked ? 'secondary' : 'primary';

  return h.view.style({ gap: space * 3 }).children(
    NativeCard.card(h, { size: 'sm' }).children(
      h.view.style({ gap: space * 2 }).children(
        Typography.h4(h).children('Add to shopping list'),
        textField(h, {
          label: 'Add to shopping list',
          value: model.shoppingDraft,
          maxLength: 500,
          onUpdate: (value) => Messages.FondMessage.UpdatedShoppingDraft({ value }),
        })
          .placeholder('shaved steak, limes, Greek yogurt')
          .on('submit', Messages.FondMessage.SubmittedShoppingLines()),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: space * 2,
          })
          .children(
            Confirm.mutedTabular(
              h,
              `${state.uncheckedShoppingCount} to buy · ${state.checkedShoppingCount} in cart`,
            ),
            button(h, {
              label: 'Add',
              variant: addVariant,
              size: 'sm',
              loading: model.addingShopping,
              loadingLabel: 'Adding',
              disabled: model.shoppingDraft.trim().length === 0,
              onPress: Messages.FondMessage.SubmittedShoppingLines(),
            }),
          ),
        button(h, {
          label: 'Fill missing from planned meals',
          icon: Sparkles,
          variant: 'outline',
          size: 'sm',
          disabled: model.addingShopping,
          onPress: Messages.FondMessage.AddedPlannedMissingToShopping(),
        }),
        model.shoppingError !== null &&
          NativeAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            icon: CircleAlert,
            title: 'Could not update shopping list',
            description: model.shoppingError,
          }),
        model.shoppingBanner !== null &&
          NativeAlert.alert(h, {
            variant: 'default',
            tone: 'accent',
            size: 'sm',
            icon: CheckCircle2,
            title: 'Shopping list updated',
            description: model.shoppingBanner,
          }),
      ),
    ),
    Array.isReadonlyArrayEmpty(state.shoppingItems) &&
      emptyState(h, {
        icon: uiIcon(h, { icon: ShoppingCart, size: 24, color: theme.fgMuted }),
        title: 'Shopping list is empty',
        description: "Add items above or ask Fond Agent to build a list from this week's meals.",
      }),
    Array.isReadonlyArrayNonEmpty(state.openShoppingGroups) &&
      h.view
        .style({ gap: space * 3 })
        .children(state.openShoppingGroups.map((group) => aisleGroupSection(h, group))),
    Array.isReadonlyArrayNonEmpty(state.checkedShoppingItems) &&
      checkedCartSection(h, model, state),
  );
}
