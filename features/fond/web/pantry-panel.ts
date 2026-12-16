import * as Messages from '@features/fond/model/fond-messages';
import type {
  FondMessageType,
  FondModelType,
  PantryZoneFilter,
} from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as PantryRows from '@features/fond/web/pantry-rows';
import * as ShoppingPanel from '@features/fond/web/shopping-panel';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import * as WebList from '@repo/design-system/ui/web/list';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import { textArea } from '@repo/design-system/ui/web/text-area';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import { Array } from 'effect';
import type { Html } from 'effect/ui/html';
import { CircleAlert, PackageOpen } from 'lucide';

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
  const topReady = state.recipeMatches.filter((m) => m.readyNow || m.almostReady).slice(0, 3);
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
        h.div.class('flex flex-wrap items-center gap-2').children(
          topReady.map((match) =>
            badge(h, {
              label: match.readyNow
                ? match.recipe.name
                : `${match.recipe.name} (${match.missingCount} away)`,
              variant: match.readyNow ? 'success-light' : 'secondary',
            }),
          ),
        ),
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
    ['stock', `In stock (${state.confirmedItems.length})`],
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

  const zoneOptions: ReadonlyArray<readonly [PantryZoneFilter, string]> = [
    ['all', `All (${state.confirmedItems.length})`],
    ['review', `Needs review (${state.needsReviewItems.length})`],
    ['freezer', `Freezer (${state.zoneCounts.freezer})`],
    ['fridge', `Fridge (${state.zoneCounts.fridge})`],
    ['pantry', `Pantry (${state.zoneCounts.pantry})`],
    ['counter', `Counter (${state.zoneCounts.counter})`],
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
          const items = state.confirmedItems.filter((item) => item.storage === storage);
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
      WebCard.card(h, { size: 'sm' }).children(
        h.div.class('flex flex-col gap-3').children(
          textArea(h, {
            id: 'fond-pantry-capture',
            label: 'Add groceries or receipt lines',
            value: model.captureText,
            rows: 3,
            placeholder: 'e.g. chicken breast, tortilla chips, popcorn, 2 lb ground turkey',
            description: 'Appends immediately without overwriting prior entries.',
            onUpdate: (text) => Messages.FondMessage.UpdatedCaptureText({ text }),
            submitShortcut: { key: 'Enter', mod: true, display: 'Mod+Enter' },
            onSubmit: Messages.FondMessage.SubmittedPantryLines(),
          }),
          h.div.class('flex flex-wrap items-center justify-between gap-2').children(
            h.span
              .class('text-caption text-fg-muted tabular-nums')
              .children(
                `${PantryState.itemCountLabel(state.pantryItems.length)} · ${state.readyRecipesCount} recipes ready`,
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
            WebAlert.alert(h, {
              variant: 'destructive',
              size: 'sm',
              icon: CircleAlert,
              title: 'Could not add groceries',
              description: model.pantryAddError,
            }),
        ),
      ),
      unlockedSummary(h, state),
      model.zoneFilter !== 'review' &&
        Array.isReadonlyArrayNonEmpty(state.needsReviewItems) &&
        PantryRows.reviewStrip(h, state.needsReviewItems),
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
