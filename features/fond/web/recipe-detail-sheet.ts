import * as CatalogTypes from '@features/fond/model/catalog-types';
import type { RecipeMatch } from '@features/fond/model/catalog-types';
import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebList from '@repo/design-system/ui/web/list';
import * as WebSheet from '@repo/design-system/ui/web/sheet';
import { Array } from 'effect';
import type { Html } from 'effect/ui/html';
import { Check, Minus, Plus, ShoppingCart } from 'lucide';

type FondH = Html.H<FondMessageType>;

function formatScaledAmount(
  amount: number,
  unit: string,
  ratio: number,
  ingredientName: string,
): string {
  const scaled = Math.round(amount * ratio * 10) / 10;
  const qty = Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(1);
  return `${qty} ${unit} ${ingredientName}`;
}

function ingredientSection(h: FondH, match: RecipeMatch, state: FondViewState, servings: number) {
  const { recipe } = match;
  const ratio = Math.max(servings, 1) / Math.max(recipe.servings, 1);
  const missingSet = new Set(match.missingItems);
  const inPantry = recipe.ingredients.filter((ing) => !missingSet.has(ing.item));
  const missing = recipe.ingredients.filter((ing) => missingSet.has(ing.item));
  const ingLabel = (id: string) => state.ingredientMap.get(id)?.name ?? id.replaceAll('-', ' ');

  return h.div.class('flex flex-col gap-3').children(
    h.div.class('flex flex-col gap-1.5').children(
      h.span
        .class('text-caption font-medium text-fg-muted')
        .children(`In pantry (${inPantry.length})`),
      Array.isReadonlyArrayEmpty(inPantry)
        ? h.span.class('text-caption text-fg-muted').children('None matched in pantry yet.')
        : WebList.list(h)
            .attr('aria-label', 'Ingredients in pantry')
            .children(
              inPantry.map((ing, idx) =>
                WebList.listItem(h)
                  .key(`ing-have-${idx}-${ing.item}`)
                  .children(
                    h.span
                      .class('py-1.5 text-label text-fg tabular-nums')
                      .children(
                        formatScaledAmount(ing.amount, ing.unit, ratio, ingLabel(ing.item)),
                      ),
                  ),
              ),
            ),
    ),
    Array.isReadonlyArrayNonEmpty(missing) &&
      h.div.class('flex flex-col gap-2').children(
        h.div.class('flex flex-wrap items-center justify-between gap-2').children(
          h.span
            .class('text-caption font-medium text-fg-muted')
            .children(`Missing (${missing.length})`),
          button(h, {
            label: `Add ${missing.length} missing to shopping list`,
            icon: ShoppingCart,
            variant: 'secondary',
            size: 'sm',
            onPress: Messages.FondMessage.AddedRecipeMissingToShopping({
              recipeId: recipe.id,
              servings,
            }),
          }),
        ),
        WebList.list(h)
          .attr('aria-label', 'Missing ingredients')
          .children(
            missing.map((ing, idx) =>
              WebList.listItem(h)
                .key(`ing-miss-${idx}-${ing.item}`)
                .children(
                  h.span
                    .class('py-1.5 text-label text-fg tabular-nums')
                    .children(formatScaledAmount(ing.amount, ing.unit, ratio, ingLabel(ing.item))),
                ),
            ),
          ),
      ),
  );
}

export function webRecipeDetailSheet(h: FondH, model: FondModelType, state: FondViewState) {
  const sheet = model.recipeSheet;
  const match =
    sheet === null
      ? null
      : (state.recipeMatches.find((entry) => entry.recipe.id === sheet.recipeId) ?? null);
  const open = sheet !== null && match !== null;
  const servings = sheet?.servings ?? match?.recipe.servings ?? 2;
  const macros = match
    ? CatalogTypes.estimateRecipeMacros(match.recipe, state.ingredientMap)
    : null;

  return WebSheet.sheet(h, {
    key: 'web-recipe-detail-sheet',
    open,
    onOpenChange: (nextOpen) => (nextOpen ? undefined : Messages.FondMessage.ClosedRecipeSheet()),
    view: (parts) =>
      h.div.children(
        parts.content({ side: 'right', size: 'lg' })?.children(
          match !== null &&
            macros !== null &&
            WebSheet.sheetHeader(h).children(
              parts.title().children(match.recipe.name),
              parts
                .description()
                .children(
                  `${match.recipe.cuisine} · ${match.recipe.minutes.total} min (${match.recipe.minutes.active} min active) · keeps ${match.recipe.keeps_days}d`,
                ),
            ),
          match !== null &&
            macros !== null &&
            h.div.class('flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4').children(
              h.div.class('flex flex-wrap items-center gap-1.5').children(
                badge(h, {
                  label: `${macros.kcal} kcal / serving`,
                  variant: 'secondary',
                }),
                badge(h, {
                  label: `${macros.protein}g P · ${macros.carbs}g C · ${macros.fat}g F`,
                  variant: 'outline',
                }),
                ...match.recipe.equipment.map((eq) => badge(h, { label: eq, variant: 'outline' })),
              ),
              h.div
                .class(
                  'flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface p-3',
                )
                .children(
                  h.span
                    .class('text-label font-medium text-fg tabular-nums')
                    .children(`Servings: ${servings}`),
                  h.div.class('flex items-center gap-1.5').children(
                    button(h, {
                      accessibleName: 'Decrease servings',
                      icon: Minus,
                      variant: 'outline',
                      size: 'sm',
                      disabled: servings <= 1,
                      onPress: Messages.FondMessage.AdjustedRecipeServings({ delta: -1 }),
                    }),
                    button(h, {
                      accessibleName: 'Increase servings',
                      icon: Plus,
                      variant: 'outline',
                      size: 'sm',
                      disabled: servings >= 12,
                      onPress: Messages.FondMessage.AdjustedRecipeServings({ delta: 1 }),
                    }),
                  ),
                ),
              h.div.class('flex flex-col gap-2').children(
                h.span.class('text-caption font-medium text-fg-muted').children('Assign to dinner'),
                h.div.class('flex flex-wrap gap-1.5').children(
                  PantryState.WEEKDAY_ORDER.map((dayKey) => {
                    const isPlanned = state.weekMealPlan.some(
                      (slot) => slot.dayKey === dayKey && slot.recipeId === match.recipe.id,
                    );
                    return button(h, {
                      label: PantryState.WEEKDAY_LABELS[dayKey] ?? dayKey,
                      variant: isPlanned ? 'secondary' : 'outline',
                      size: 'sm',
                      onPress: Messages.FondMessage.AssignedMealPlanDay({
                        recipeId: match.recipe.id,
                        dayKey,
                        servings,
                      }),
                    }).attr('aria-pressed', isPlanned ? 'true' : 'false');
                  }),
                ),
              ),
              ingredientSection(h, match, state, servings),
              Array.isReadonlyArrayNonEmpty(match.recipe.steps) &&
                h.div.class('flex flex-col gap-2').children(
                  h.span.class('text-caption font-medium text-fg-muted').children('Steps'),
                  WebList.list(h)
                    .attr('aria-label', 'Cooking steps')
                    .children(
                      match.recipe.steps.map((stepText, idx) =>
                        WebList.listItem(h)
                          .key(`step-${idx}`)
                          .children(
                            h.span
                              .class('py-1.5 text-label text-fg')
                              .children(`${idx + 1}. ${stepText}`),
                          ),
                      ),
                    ),
                ),
            ),
          match !== null &&
            WebSheet.sheetFooter(h).children(
              button(h, {
                label: 'Close',
                variant: 'ghost',
                size: 'sm',
                onPress: Messages.FondMessage.ClosedRecipeSheet(),
              }),
              button(h, {
                label: 'Cooked — Log portion to Today',
                icon: Check,
                variant: 'primary',
                size: 'sm',
                onPress: Messages.FondMessage.LoggedCookedRecipe({ recipeId: match.recipe.id }),
              }),
            ),
        ),
      ),
  });
}
