import * as Messages from '@features/fond/model/fond-messages';
import type {
  FondModelType,
  PantryTabType,
  PantryZoneFilter,
} from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as ShoppingPanel from '@features/fond/native/shopping-panel';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import * as NativeList from '@repo/design-system/ui/native/list';
import { swipeRow } from '@repo/design-system/ui/native/swipe-row';
import { text } from '@repo/design-system/ui/native/text';
import { textField } from '@repo/design-system/ui/native/text-field';
import { toggleGroup } from '@repo/design-system/ui/native/toggle-group';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { PantryItem, PantryLevel } from '@repo/fond/contract/fond';
import { Array } from 'effect';
import { AlertTriangle, Check, CircleAlert, PackageX } from 'lucide';

function parseZoneFilter(value: string): PantryZoneFilter {
  const valid: ReadonlyArray<PantryZoneFilter> = [
    'all',
    'review',
    'freezer',
    'fridge',
    'pantry',
    'counter',
  ];
  return valid.find((candidate) => candidate === value) ?? 'all';
}

function parsePantryTab(value: string): PantryTabType {
  return value === 'shopping' ? 'shopping' : 'stock';
}

const LEVEL_BADGE_VARIANT: Readonly<
  globalThis.Record<
    PantryLevel,
    'success-light' | 'secondary' | 'warning-light' | 'destructive-light'
  >
> = {
  full: 'success-light',
  mostly: 'success-light',
  half: 'secondary',
  low: 'warning-light',
  out: 'destructive-light',
};

function reviewCard(h: NativeFondH, items: ReadonlyArray<PantryItem>) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;
  const count = items.length;
  const heading = count === 1 ? 'Confirm 1 uncertain match' : `Confirm ${count} uncertain matches`;

  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap }).children(
      Typography.h4(h).children(heading),
      Typography.muted(h).children(
        'Added without changing names. Keep the original name or use the catalog match.',
      ),
      NativeList.list(h).children(
        items.map((item) => {
          const { suggestedItemId: suggestedId, suggestedName } = item;
          return NativeList.listItem(h)
            .key(`native-review-${item.id}`)
            .children(
              h.view.style({ flex: 1, gap }).children(
                h.view
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap,
                  })
                  .children(
                    h.view
                      .style({ flex: 1, minWidth: 0 })
                      .children(text(h).children(`“${item.rawInput}”`)),
                    badge(h, { label: 'Needs review', variant: 'warning-light' }),
                  ),
                typeof suggestedName === 'string' &&
                  Typography.muted(h).children(`Closest catalog match: ${suggestedName}`),
                h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap }).children(
                  button(h, {
                    label: `Keep as ${item.displayName}`,
                    variant: 'secondary',
                    size: 'sm',
                    onPress: Messages.FondMessage.KeptCustomPantryItem({ id: item.id }),
                  }),
                  typeof suggestedId === 'string' &&
                    typeof suggestedName === 'string' &&
                    button(h, {
                      label: `Match ${suggestedName}`,
                      variant: 'outline',
                      size: 'sm',
                      onPress: Messages.FondMessage.ConfirmedPantryMatch({
                        id: item.id,
                        suggestedItemId: suggestedId,
                        suggestedName,
                      }),
                    }),
                ),
              ),
            );
        }),
      ),
    ),
  );
}

function nextTapLevel(current: PantryLevel): PantryLevel {
  if (current === 'full' || current === 'mostly') {
    return 'half';
  }
  if (current === 'half') {
    return 'low';
  }
  if (current === 'low') {
    return 'out';
  }
  return 'full';
}

function lotSwipeItem(h: NativeFondH, item: PantryItem) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;
  const amount = PantryState.formatLotAmount(item);
  const zone = PantryState.ZONE_LABELS[item.storage];
  const levelLabel = PantryState.LEVEL_LABELS[item.level];
  const nextLevel = nextTapLevel(item.level);

  return swipeRow(h, {
    key: `native-lot-${item.id}`,
    leadingPrimary: {
      label: 'Low',
      icon: AlertTriangle,
      tone: 'warning',
      onTrigger: Messages.FondMessage.SetPantryLevel({ id: item.id, level: 'low' }),
    },
    leadingSecondary: {
      label: 'Out',
      icon: PackageX,
      tone: 'danger',
      onTrigger: Messages.FondMessage.SetPantryLevel({ id: item.id, level: 'out' }),
    },
    trailingPrimary: {
      label: 'Full',
      icon: Check,
      tone: 'success',
      onTrigger: Messages.FondMessage.SetPantryLevel({ id: item.id, level: 'full' }),
    },
    children: NativeList.listItem(h).children(
      h.view.style({ flex: 1, gap }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap,
          })
          .children(
            h.view
              .style({ flex: 1, minWidth: 0 })
              .children(
                text(h).children(item.displayName),
                Typography.muted(h).children(`${amount} · ${zone} · ${levelLabel}`),
              ),
            badge(h, {
              label: levelLabel,
              variant: LEVEL_BADGE_VARIANT[item.level],
            }),
          ),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap }).children(
          button(h, {
            label: `Mark ${PantryState.LEVEL_LABELS[nextLevel]}`,
            variant: 'outline',
            size: 'sm',
            accessibleName: `Mark ${item.displayName} ${PantryState.LEVEL_LABELS[nextLevel]}`,
            onPress: Messages.FondMessage.SetPantryLevel({ id: item.id, level: nextLevel }),
          }),
          Confirm.confirmActionButton(h, {
            key: `confirm-remove-lot-${item.id}`,
            label: 'Remove',
            accessibleName: `Remove ${item.displayName}`,
            variant: 'ghost',
            size: 'sm',
            title: 'Remove pantry item?',
            description: `Remove ${item.displayName} from your pantry?`,
            confirmLabel: 'Remove',
            onConfirm: Messages.FondMessage.RemovedPantryItem({ id: item.id }),
          }),
        ),
      ),
    ),
  });
}

export function nativePantryPanel(h: NativeFondH, model: FondModelType, state: FondViewState) {
  const gap = NativeTokens.nativeMetrics.spacing * 3;
  const smallGap = NativeTokens.nativeMetrics.spacing * 2;
  const tabOptions: ReadonlyArray<readonly [PantryTabType, string]> = [
    ['stock', `In stock (${state.confirmedItems.length})`],
    ['shopping', `Shopping list (${state.uncheckedShoppingCount})`],
  ];
  const zoneOptions: ReadonlyArray<readonly [PantryZoneFilter, string]> = [
    ['all', `All (${state.confirmedItems.length})`],
    ['review', `Review (${state.needsReviewItems.length})`],
    ['freezer', `Freezer (${state.zoneCounts.freezer})`],
    ['fridge', `Fridge (${state.zoneCounts.fridge})`],
    ['pantry', `Pantry (${state.zoneCounts.pantry})`],
    ['counter', `Counter (${state.zoneCounts.counter})`],
  ];

  const tabSwitcher = toggleGroup(h, {
    key: 'native-pantry-tab',
    type: 'single',
    value: model.pantryTab,
    onValueChange: (value) =>
      typeof value === 'string' && value.length > 0
        ? Messages.FondMessage.SelectedPantryTab({ tab: parsePantryTab(value) })
        : undefined,
    attrs: { 'aria-label': 'Switch between pantry stock and shopping list' },
    view: (g) =>
      g.root().children(tabOptions.map(([id, label]) => g.item(id, { label }).children(label))),
  });

  if (model.pantryTab === 'shopping') {
    return h.view
      .style({ gap })
      .children(tabSwitcher, ShoppingPanel.nativeShoppingPanel(h, model, state));
  }

  const inventoryBody = () => {
    if (model.zoneFilter === 'review') {
      return Array.isReadonlyArrayEmpty(state.needsReviewItems)
        ? emptyState(h, {
            title: 'Nothing waiting for review',
            description: 'Uncertain snack or grocery matches will appear here for confirmation.',
          })
        : reviewCard(h, state.needsReviewItems);
    }
    return Array.isReadonlyArrayEmpty(state.visibleItems)
      ? emptyState(h, {
          title: 'Your pantry is empty',
          description: 'Add groceries above. Each batch appends without overwriting prior items.',
        })
      : NativeList.list(h).children(state.visibleItems.map((item) => lotSwipeItem(h, item)));
  };

  return h.view.style({ gap }).children(
    tabSwitcher,
    NativeCard.card(h, { size: 'sm' }).children(
      h.view.style({ gap: smallGap }).children(
        Typography.h4(h).children('Add groceries or receipt lines'),
        textField(h, {
          label: 'Groceries to append',
          value: model.captureText,
          maxLength: 500,
          onUpdate: (value) => Messages.FondMessage.UpdatedCaptureText({ text: value }),
        }).on('submit', Messages.FondMessage.SubmittedPantryLines()),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: smallGap,
          })
          .children(
            Typography.muted(h).children(
              `${PantryState.itemCountLabel(state.pantryItems.length)} · ${state.readyRecipesCount} ready`,
            ),
            button(h, {
              label: 'Add to pantry',
              variant: 'primary',
              size: 'sm',
              loading: model.addingPantry,
              loadingLabel: 'Adding',
              disabled: model.captureText.trim().length === 0,
              onPress: Messages.FondMessage.SubmittedPantryLines(),
            }),
          ),
        model.pantryAddError !== null &&
          NativeAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            icon: CircleAlert,
            title: 'Could not add groceries',
            description: model.pantryAddError,
          }),
      ),
    ),
    model.zoneFilter !== 'review' &&
      Array.isReadonlyArrayNonEmpty(state.needsReviewItems) &&
      reviewCard(h, state.needsReviewItems),
    h.scroll
      .horizontal()
      .prop('showsHorizontalScrollIndicator', false)
      .prop('keyboardShouldPersistTaps', 'handled')
      .children(
        toggleGroup(h, {
          key: 'native-pantry-zones',
          type: 'single',
          variant: 'pill',
          value: model.zoneFilter,
          onValueChange: (value) =>
            typeof value === 'string' && value.length > 0
              ? Messages.FondMessage.SelectedZone({ zone: parseZoneFilter(value) })
              : undefined,
          attrs: { 'aria-label': 'Filter pantry by storage zone' },
          view: (g) =>
            g
              .root()
              .children(zoneOptions.map(([id, label]) => g.item(id, { label }).children(label))),
        }),
      ),
    inventoryBody(),
  );
}
