import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState, ShoppingGroup } from '@features/fond/model/pantry-state';
import * as ConfirmAction from '@features/fond/web/confirm-action';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import { input } from '@repo/design-system/ui/web/input';
import { label as formLabel } from '@repo/design-system/ui/web/label';
import * as WebList from '@repo/design-system/ui/web/list';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import type { ShoppingListItem } from '@repo/fond/contract/fond';
import { Array } from 'effect';
import type { Html } from 'effect/ui/html';
import { Check, CircleAlert, Pencil, Plus, ShoppingCart, Sparkles, Trash2 } from 'lucide';

type FondH = Html.H<FondMessageType>;

function itemCaption(item: ShoppingListItem): string {
  return [item.quantity.trim(), item.note.trim()].filter((part) => part.length > 0).join(' · ');
}

function shoppingRow(h: FondH, item: ShoppingListItem) {
  const caption = itemCaption(item);
  const checkboxId = `fond-shopping-check-${item.id}`;
  const toggleAction = (checked: boolean) =>
    Messages.FondMessage.ToggledShoppingItem({ id: item.id, checked });

  return WebList.listItem(h)
    .key(`shopping-${item.id}`)
    .children(
      h.div.class('flex min-w-0 flex-1 items-center justify-between gap-3 py-2.5').children(
        h.div.class('flex min-w-0 flex-1 items-center gap-3').children(
          WebCheckbox.checkbox(h, {
            key: checkboxId,
            id: checkboxId,
            checked: item.checked,
            attrs: {
              'aria-label': item.checked ? `Uncheck ${item.name}` : `Check off ${item.name}`,
            },
            onToggle: toggleAction,
          }),
          formLabel(h, {
            htmlFor: checkboxId,
            className: 'min-w-0 flex-1',
          }).children(
            h.span
              .class('flex min-w-0 flex-col gap-0.5')
              .children(
                h.span
                  .class(
                    item.checked
                      ? 'break-words text-label font-normal text-fg-muted line-through'
                      : 'break-words text-label font-medium text-fg',
                  )
                  .children(item.name),
                caption.length > 0 &&
                  h.span
                    .class('break-words text-caption font-normal text-fg-muted')
                    .children(caption),
              ),
          ),
        ),
        h.div.class('flex items-center gap-1').children(
          iconButton(h, {
            variant: 'ghost',
            size: 'sm',
            ariaLabel: `Edit ${item.name}`,
            onPress: Messages.FondMessage.OpenedShoppingEditor({ id: item.id }),
          }).children(icon(h, { icon: Pencil, size: 16 })),
          iconButton(h, {
            variant: 'ghost',
            size: 'sm',
            ariaLabel: `Remove ${item.name}`,
            onPress: Messages.FondMessage.RemovedShoppingItem({ id: item.id }),
          }).children(icon(h, { icon: Trash2, size: 16 })),
        ),
      ),
    );
}

function openAisleSection(h: FondH, group: ShoppingGroup) {
  return h.div
    .key(`shopping-aisle-${group.aisle}`)
    .class('flex flex-col gap-2')
    .children(
      h.div
        .class('flex items-center justify-between gap-2 px-1')
        .children(
          WebSidebar.sidebarGroupLabel(h).children(group.label),
          h.span
            .class('text-caption text-fg-muted tabular-nums')
            .children(PantryState.itemCountLabel(group.items.length)),
        ),
      WebList.list(h)
        .attr('aria-label', `${group.label} shopping items`)
        .children(group.items.map((item) => shoppingRow(h, item))),
    );
}

function checkedCartSection(h: FondH, model: FondModelType, state: FondViewState) {
  return h.div.class('flex flex-col gap-2').children(
    h.div.class('flex flex-wrap items-center justify-between gap-2 px-1').children(
      WebSidebar.sidebarGroupLabel(h).children(`In cart (${state.checkedShoppingCount})`),
      h.div.class('flex flex-wrap items-center gap-2').children(
        button(h, {
          label: `Move ${state.checkedShoppingCount} to pantry`,
          variant: 'primary',
          size: 'sm',
          loading: model.movingShopping,
          loadingLabel: 'Moving',
          onPress: Messages.FondMessage.ClickedMoveCheckedToPantry(),
        }),
        ConfirmAction.confirmActionButton(h, {
          key: 'clear-checked-shopping',
          label: 'Clear checked',
          confirmLabel: 'Clear all',
          accessibleName: `Clear ${state.checkedShoppingCount} checked items`,
          confirmAccessibleName: `Clear ${state.checkedShoppingCount} checked items permanently`,
          disabled: model.movingShopping,
          onConfirm: Messages.FondMessage.ClickedClearCheckedShopping(),
        }),
      ),
    ),
    WebList.list(h)
      .attr('aria-label', 'In cart shopping items')
      .children(state.checkedShoppingItems.map((item) => shoppingRow(h, item))),
  );
}

export function webShoppingPanel(h: FondH, model: FondModelType, state: FondViewState) {
  const hasOpen = Array.isReadonlyArrayNonEmpty(state.openShoppingGroups);
  const hasChecked = Array.isReadonlyArrayNonEmpty(state.checkedShoppingItems);
  const addVariant = hasChecked ? 'secondary' : 'primary';

  return h.div.class('flex flex-col gap-4').children(
    WebCard.card(h, { size: 'sm' }).children(
      h.div.class('flex flex-col gap-3').children(
        h.form
          .class('flex items-end gap-2')
          .on('submit', Messages.FondMessage.SubmittedShoppingLines(), { preventDefault: true })
          .children(
            field(h, {
              htmlFor: 'fond-shopping-add',
              label: 'Add to shopping list',
              className: 'min-w-0 flex-1',
              children: input(h)
                .id('fond-shopping-add')
                .attrs({
                  type: 'text',
                  placeholder: 'Add items (e.g. shaved steak, limes, Greek yogurt)',
                })
                .value(model.shoppingDraft)
                .on('input', ({ value }) => Messages.FondMessage.UpdatedShoppingDraft({ value }))
                .on(
                  'keydown',
                  ({ key, shift, composing }) =>
                    key === 'Enter' && !shift && !composing
                      ? Messages.FondMessage.SubmittedShoppingLines()
                      : undefined,
                  { preventDefault: true },
                ),
            }),
            button(h, {
              label: 'Add',
              icon: Plus,
              variant: addVariant,
              type: 'submit',
              size: 'sm',
              loading: model.addingShopping,
              loadingLabel: 'Adding',
              disabled: model.shoppingDraft.trim().length === 0,
            }),
          ),
        h.div.class('flex flex-wrap items-center justify-between gap-2').children(
          h.span
            .class('text-caption text-fg-muted tabular-nums')
            .children(
              `${state.uncheckedShoppingCount} to buy · ${state.checkedShoppingCount} in cart`,
            ),
          button(h, {
            label: 'Fill missing from planned meals',
            icon: Sparkles,
            variant: 'outline',
            size: 'sm',
            disabled: model.addingShopping,
            onPress: Messages.FondMessage.AddedPlannedMissingToShopping(),
          }),
        ),
        model.shoppingError !== null &&
          WebAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            icon: CircleAlert,
            title: 'Could not update shopping list',
            description: model.shoppingError,
          }),
        model.shoppingBanner !== null &&
          WebAlert.alert(h, {
            tone: 'accent',
            size: 'sm',
            icon: Check,
            title: 'Shopping list updated',
            description: model.shoppingBanner,
          }),
      ),
    ),
    !hasOpen &&
      !hasChecked &&
      emptyState(h, {
        icon: icon(h, { icon: ShoppingCart, size: 24 }),
        title: 'Shopping list is empty',
        description: "Add items above or ask Fond Agent to build one from this week's meals.",
      }),
    hasOpen &&
      h.div
        .class('flex flex-col gap-4')
        .children(state.openShoppingGroups.map((group) => openAisleSection(h, group))),
    hasChecked && checkedCartSection(h, model, state),
  );
}
