import * as Messages from '@features/fond/model/fond-messages';
import type {
  FondModelType,
  PantryStockFilterType,
  PantryTabType,
  PantryZoneFilter,
} from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as PantryRows from '@features/fond/native/pantry-rows';
import * as ShoppingPanel from '@features/fond/native/shopping-panel';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import * as NativeList from '@repo/design-system/ui/native/list';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import { textField } from '@repo/design-system/ui/native/text-field';
import { toggleGroup } from '@repo/design-system/ui/native/toggle-group';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Array } from 'effect';
import { CircleAlert, Clock } from 'lucide';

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

function loadingSkeletons(h: NativeFondH) {
  const space = NativeTokens.nativeMetrics.spacing;
  return NativeList.list(h).children(
    [60, 48, 64, 52].map((width, index) =>
      NativeList.listItem(h)
        .key(`native-pantry-skel-${index}`)
        .children(
          h.view
            .style({ flex: 1, gap: space * 1.5, paddingVertical: space * 2 })
            .children(skeleton(h, { height: 4, width }), skeleton(h, { height: 3, width: 32 })),
        ),
    ),
  );
}

function unlockedRecipesCard(h: NativeFondH, state: FondViewState) {
  const space = NativeTokens.nativeMetrics.spacing;
  const topReady = state.recipeMatches.filter((m) => m.readyNow || m.almostReady).slice(0, 4);
  if (Array.isReadonlyArrayEmpty(state.recipeMatches)) {
    return null;
  }
  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap: space * 2 }).children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: space * 2,
        })
        .children(
          Typography.h4(h).children('Unlocked recipes'),
          Typography.muted(h).children(`${state.readyRecipesCount} ready now`),
        ),
      Array.isReadonlyArrayNonEmpty(topReady) &&
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 1.5 }).children(
          topReady.map((match) =>
            button(h, {
              label: match.readyNow
                ? match.recipe.name
                : `${match.recipe.name} (${match.missingCount} away)`,
              variant: match.readyNow ? 'secondary' : 'outline',
              size: 'sm',
              onPress: Messages.FondMessage.OpenedRecipeSheet({ recipeId: match.recipe.id }),
            }),
          ),
        ),
    ),
  );
}

function useSoonAlert(h: NativeFondH, state: FondViewState) {
  if (Array.isReadonlyArrayEmpty(state.expiringSoonItems)) {
    return null;
  }
  const summary = state.expiringSoonItems
    .slice(0, 4)
    .map((item) => `${item.displayName} (${item.useBy ?? 'soon'})`)
    .join(' · ');
  return NativeAlert.alert(h, {
    variant: 'default',
    tone: 'accent',
    size: 'sm',
    icon: Clock,
    title: `Use soon (${state.expiringSoonItems.length})`,
    description: summary,
  });
}

export function nativePantryPanel(
  h: NativeFondH,
  model: FondModelType,
  state: FondViewState,
  loadingSync = false,
) {
  const gap = NativeTokens.nativeMetrics.spacing * 3;
  const smallGap = NativeTokens.nativeMetrics.spacing * 2;
  const tabOptions: ReadonlyArray<readonly [PantryTabType, string]> = [
    ['stock', `In stock (${state.inStockItems.length})`],
    ['shopping', `Shopping list (${state.uncheckedShoppingCount})`],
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

  let stockBaseCount = state.inStockItems.length;
  if (model.pantryUi.stockFilter === 'low-out') {
    stockBaseCount = state.lowOrOutItems.length;
  } else if (model.pantryUi.stockFilter === 'all') {
    stockBaseCount = state.confirmedItems.length;
  }

  const zoneOptions: ReadonlyArray<readonly [PantryZoneFilter, string]> = [
    ['all', `All (${stockBaseCount})`],
    ['review', `Review (${state.needsReviewItems.length})`],
    ['freezer', `Freezer (${state.zoneCounts.freezer})`],
    ['fridge', `Fridge (${state.zoneCounts.fridge})`],
    ['pantry', `Pantry (${state.zoneCounts.pantry})`],
    ['counter', `Counter (${state.zoneCounts.counter})`],
  ];

  const stockFilters: ReadonlyArray<readonly [id: PantryStockFilterType, label: string]> = [
    ['in-stock', `In stock (${state.inStockItems.length})`],
    ['low-out', `Low & Out (${state.lowOrOutItems.length})`],
    ['all', `All (${state.confirmedItems.length})`],
  ];

  const inventoryBody = () => {
    if (loadingSync) {
      return loadingSkeletons(h);
    }
    if (model.zoneFilter === 'review') {
      return Array.isReadonlyArrayEmpty(state.needsReviewItems)
        ? emptyState(h, {
            title: 'Nothing waiting for review',
            description: 'Uncertain snack or grocery matches will appear here for confirmation.',
          })
        : PantryRows.reviewCard(h, state.needsReviewItems);
    }
    if (Array.isReadonlyArrayEmpty(state.visibleItems)) {
      return emptyState(h, {
        title: 'Your pantry is empty',
        description: 'Add groceries above. Each batch appends without overwriting prior items.',
      });
    }
    if (model.zoneFilter === 'all') {
      return h.view.style({ gap }).children(
        PantryState.ZONE_ORDER.map((storage) => {
          const items = state.visibleItems.filter((item) => item.storage === storage);
          return Array.isReadonlyArrayNonEmpty(items)
            ? PantryRows.nativeZoneSection(h, storage, items)
            : false;
        }),
      );
    }
    return NativeList.list(h).children(
      state.visibleItems.map((item) => PantryRows.lotSwipeItem(h, item, true)),
    );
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
              `${PantryState.itemCountLabel(state.inStockItems.length)} · ${state.readyRecipesCount} ready`,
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
    useSoonAlert(h, state),
    unlockedRecipesCard(h, state),
    model.zoneFilter !== 'review' &&
      Array.isReadonlyArrayNonEmpty(state.needsReviewItems) &&
      PantryRows.reviewCard(h, state.needsReviewItems),
    textField(h, {
      label: 'Search pantry items',
      value: model.pantryUi.search,
      maxLength: 80,
      onUpdate: (value) => Messages.FondMessage.UpdatedPantrySearch({ value }),
    }),
    h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: smallGap * 0.75 }).children(
      stockFilters.map(([id, label]) =>
        button(h, {
          label,
          variant: model.pantryUi.stockFilter === id ? 'secondary' : 'outline',
          size: 'sm',
          onPress: Messages.FondMessage.SelectedPantryStockFilter({ filter: id }),
        }),
      ),
    ),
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
