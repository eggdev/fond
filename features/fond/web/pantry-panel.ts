import * as Messages from '@features/fond/model/fond-messages';
import type {
  FondMessageType,
  FondModelType,
  PantryStockFilterType,
  PantryZoneFilter,
} from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as PantryRows from '@features/fond/web/pantry-rows';
import * as ShoppingPanel from '@features/fond/web/shopping-panel';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import * as WebList from '@repo/design-system/ui/web/list';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import { textArea } from '@repo/design-system/ui/web/text-area';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import { Array } from 'effect';
import type { Html } from 'effect/ui/html';
import { CircleAlert, Clock, PackageOpen } from 'lucide';

type FondH = Html.H<FondMessageType>;

const SKELETON_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-2/5'] as const;

function parsePantryTab(value: string): Messages.PantryTabType {
  return value === 'shopping' ? 'shopping' : 'stock';
}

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

function loadingRows(h: FondH) {
  return WebList.list(h)
    .attr('aria-busy', 'true')
    .attr('aria-label', 'Pantry inventory')
    .children(
      SKELETON_WIDTHS.map((width) =>
        WebList.listItem(h)
          .key(width)
          .children(
            h.div
              .class('flex flex-1 flex-col items-start gap-2 py-3')
              .children(
                skeleton(h, { height: 4, className: width }),
                skeleton(h, { height: 3, width: 24 }),
              ),
          ),
      ),
    );
}

function unlockedSummary(h: FondH, state: FondViewState) {
  const topReady = state.recipeMatches.filter((m) => m.readyNow || m.almostReady).slice(0, 4);
  if (Array.isReadonlyArrayEmpty(state.recipeMatches)) {
    return null;
  }
  const summaryLabel = `${state.readyRecipesCount} ready now · ${state.almostReadyCount} almost ready`;
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-2').children(
      h.div
        .class('flex flex-wrap items-center justify-between gap-2')
        .children(
          h.span.class('text-label font-medium text-fg').children('Unlocked recipes'),
          h.span.class('text-caption text-fg-muted tabular-nums').children(summaryLabel),
        ),
      Array.isReadonlyArrayNonEmpty(topReady) &&
        h.div.class('flex flex-wrap items-center gap-1.5').children(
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

function useSoonBanner(h: FondH, state: FondViewState) {
  if (Array.isReadonlyArrayEmpty(state.expiringSoonItems)) {
    return null;
  }
  const summary = state.expiringSoonItems
    .slice(0, 4)
    .map((item) => `${item.displayName} (${item.useBy ?? 'soon'})`)
    .join(' · ');
  return WebAlert.alert(h, {
    variant: 'default',
    tone: 'accent',
    size: 'sm',
    icon: Clock,
    title: `Use soon (${state.expiringSoonItems.length})`,
    description: summary,
  });
}

function quickAddCard(h: FondH, model: FondModelType, state: FondViewState) {
  const footerMeta = `${PantryState.itemCountLabel(state.inStockItems.length)} · ${state.readyRecipesCount} recipes ready`;
  return WebCard.card(h, { size: 'sm' }).children(
    h.form
      .class('flex flex-col gap-3')
      .on('submit', Messages.FondMessage.SubmittedPantryLines(), { preventDefault: true })
      .children(
        model.pantryUi.bulkOpen
          ? textArea(h, {
              id: 'fond-pantry-capture',
              label: 'Add groceries or receipt lines',
              value: model.captureText,
              rows: 3,
              placeholder: 'e.g. chicken breast, tortilla chips, popcorn, 2 lb ground turkey',
              description: 'Appends immediately without overwriting prior entries.',
              onUpdate: (text) => Messages.FondMessage.UpdatedCaptureText({ text }),
              submitShortcut: { key: 'Enter', mod: true, display: 'Mod+Enter' },
              onSubmit: Messages.FondMessage.SubmittedPantryLines(),
            })
          : field(h, {
              htmlFor: 'fond-pantry-capture',
              label: 'Quick add groceries',
              className: 'min-w-0 flex-1',
              children: input(h)
                .id('fond-pantry-capture')
                .attrs({
                  type: 'text',
                  placeholder: 'e.g. 2 lb chicken breast, spinach, jasmine rice',
                })
                .value(model.captureText)
                .on('input', ({ value }) =>
                  Messages.FondMessage.UpdatedCaptureText({ text: value }),
                ),
            }),
        h.div.class('flex flex-wrap items-center justify-between gap-2').children(
          h.span.class('text-caption text-fg-muted tabular-nums').children(footerMeta),
          h.div.class('flex items-center gap-2').children(
            button(h, {
              label: model.pantryUi.bulkOpen ? 'Single line' : 'Bulk paste',
              variant: 'ghost',
              size: 'sm',
              onPress: Messages.FondMessage.ToggledPantryBulk(),
            }),
            button(h, {
              label: 'Add to pantry',
              variant: 'primary',
              size: 'sm',
              type: 'submit',
              loading: model.addingPantry,
              loadingLabel: 'Adding',
              disabled: model.captureText.trim().length === 0,
            }),
          ),
        ),
        model.pantryAddError !== null &&
          WebAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            icon: CircleAlert,
            title: 'Could not add groceries',
            description: model.pantryAddError,
          }),
      ),
  );
}

export function pantryPanel(
  h: FondH,
  model: FondModelType,
  state: FondViewState,
  loadingSync: boolean,
) {
  const tabOptions: ReadonlyArray<readonly [Messages.PantryTabType, string]> = [
    ['stock', `In stock (${state.inStockItems.length})`],
    ['shopping', `Shopping list (${state.uncheckedShoppingCount})`],
  ];

  const pantryTabSwitcher = h.div.class('max-w-full overflow-x-auto').children(
    toggleGroup(h, {
      key: 'fond-pantry-tabs',
      type: 'single',
      variant: 'pill',
      value: model.pantryTab,
      onValueChange: (value) =>
        typeof value === 'string' && value.length > 0
          ? Messages.FondMessage.SelectedPantryTab({ tab: parsePantryTab(value) })
          : undefined,
      attrs: { 'aria-label': 'Pantry view' },
      view: (g) =>
        g.root().children(tabOptions.map(([id, label]) => g.item(id, { label }).children(label))),
    }),
  );

  if (model.pantryTab === 'shopping') {
    return h.section
      .attr('aria-label', 'Pantry')
      .class('flex flex-col gap-4')
      .children(pantryTabSwitcher, ShoppingPanel.webShoppingPanel(h, model, state));
  }

  let stockBaseCount = state.inStockItems.length;
  if (model.pantryUi.stockFilter === 'low-out') {
    stockBaseCount = state.lowOrOutItems.length;
  } else if (model.pantryUi.stockFilter === 'all') {
    stockBaseCount = state.confirmedItems.length;
  }

  const zoneOptions: ReadonlyArray<readonly [PantryZoneFilter, string]> = [
    ['all', `All (${stockBaseCount})`],
    ['review', `Needs review (${state.needsReviewItems.length})`],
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
      return loadingRows(h);
    }
    if (model.zoneFilter === 'review') {
      if (Array.isReadonlyArrayEmpty(state.needsReviewItems)) {
        return emptyState(h, {
          icon: icon(h, { icon: PackageOpen, size: 24 }),
          title: 'Nothing waiting for review',
          description: 'Uncertain snack or grocery matches will appear here for confirmation.',
        });
      }
      return PantryRows.reviewStrip(h, state.needsReviewItems);
    }
    if (Array.isReadonlyArrayEmpty(state.visibleItems)) {
      const zoneName =
        model.zoneFilter === 'all' ? undefined : PantryState.ZONE_LABELS[model.zoneFilter];
      return emptyState(h, {
        icon: icon(h, { icon: PackageOpen, size: 24 }),
        title: zoneName ? `Nothing in ${zoneName} yet` : 'Your pantry is empty',
        description: zoneName
          ? `Add groceries above to stock ${zoneName} and unlock matching Fond recipes.`
          : 'Add groceries above as bags come in. Each entry appends to your household pantry.',
      });
    }
    if (model.zoneFilter === 'all') {
      return h.div.class('flex flex-col gap-4').children(
        PantryState.ZONE_ORDER.map((storage) => {
          const items = state.visibleItems.filter((item) => item.storage === storage);
          return Array.isReadonlyArrayNonEmpty(items)
            ? PantryRows.zoneSection(h, storage, items)
            : false;
        }),
      );
    }
    return WebList.list(h)
      .attr('aria-label', `${PantryState.ZONE_LABELS[model.zoneFilter]} pantry items`)
      .children(state.visibleItems.map((item) => PantryRows.lotRow(h, item, true)));
  };

  return h.section
    .attr('aria-label', 'Pantry')
    .class('flex flex-col gap-4')
    .children(
      pantryTabSwitcher,
      quickAddCard(h, model, state),
      useSoonBanner(h, state),
      unlockedSummary(h, state),
      model.zoneFilter !== 'review' &&
        Array.isReadonlyArrayNonEmpty(state.needsReviewItems) &&
        PantryRows.reviewStrip(h, state.needsReviewItems),
      h.div.class('flex flex-wrap items-center gap-2').children(
        input(h, { className: 'min-w-0 flex-1' })
          .id('fond-pantry-search')
          .attrs({
            type: 'search',
            placeholder: 'Search pantry items',
            'aria-label': 'Search pantry items',
          })
          .value(model.pantryUi.search)
          .on('input', ({ value }) => Messages.FondMessage.UpdatedPantrySearch({ value })),
        h.div.class('flex flex-wrap items-center gap-1.5').children(
          stockFilters.map(([id, label]) =>
            button(h, {
              label,
              variant: model.pantryUi.stockFilter === id ? 'secondary' : 'outline',
              size: 'sm',
              onPress: Messages.FondMessage.SelectedPantryStockFilter({ filter: id }),
            }).attr('aria-pressed', model.pantryUi.stockFilter === id ? 'true' : 'false'),
          ),
        ),
      ),
      h.div.class('max-w-full overflow-x-auto').children(
        toggleGroup(h, {
          key: 'fond-pantry-zones',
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
              .class('w-max')
              .children(
                zoneOptions.map(([id, label]) =>
                  g.item(id, { label }).class('whitespace-nowrap').children(label),
                ),
              ),
        }),
      ),
      inventoryBody(),
    );
}
