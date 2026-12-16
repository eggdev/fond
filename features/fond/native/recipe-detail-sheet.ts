import * as CatalogTypes from '@features/fond/model/catalog-types';
import type { RecipeMatch } from '@features/fond/model/catalog-types';
import * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeList from '@repo/design-system/ui/native/list';
import * as NativeSheet from '@repo/design-system/ui/native/sheet';
import { text } from '@repo/design-system/ui/native/text';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Array } from 'effect';
import { Check, Minus, Plus, ShoppingCart } from 'lucide';

function formatIngLine(amount: number, unit: string, ratio: number, name: string): string {
  const scaled = Math.round(amount * ratio * 10) / 10;
  const qty = Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(1);
  return `${qty} ${unit} ${name}`;
}

function nativeIngredientsBlock(
  h: NativeFondH,
  match: RecipeMatch,
  state: FondViewState,
  servings: number,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  const { recipe } = match;
  const ratio = Math.max(servings, 1) / Math.max(recipe.servings, 1);
  const missingSet = new Set(match.missingItems);
  const inPantry = recipe.ingredients.filter((ing) => !missingSet.has(ing.item));
  const missing = recipe.ingredients.filter((ing) => missingSet.has(ing.item));
  const ingName = (id: string) => state.ingredientMap.get(id)?.name ?? id.replaceAll('-', ' ');

  return h.view.style({ gap: space * 2.5 }).children(
    Typography.h4(h).children(`In pantry (${inPantry.length})`),
    Array.isReadonlyArrayEmpty(inPantry)
      ? Typography.muted(h).children('No matched ingredients in pantry yet.')
      : NativeList.list(h).children(
          inPantry.map((ing, idx) =>
            NativeList.listItem(h)
              .key(`native-ing-have-${idx}-${ing.item}`)
              .children(
                text(h).children(formatIngLine(ing.amount, ing.unit, ratio, ingName(ing.item))),
              ),
          ),
        ),
    Array.isReadonlyArrayNonEmpty(missing) &&
      h.view.style({ gap: space * 2 }).children(
        Typography.h4(h).children(`Missing (${missing.length})`),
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
        NativeList.list(h).children(
          missing.map((ing, idx) =>
            NativeList.listItem(h)
              .key(`native-ing-miss-${idx}-${ing.item}`)
              .children(
                text(h).children(formatIngLine(ing.amount, ing.unit, ratio, ingName(ing.item))),
              ),
          ),
        ),
      ),
  );
}

export function nativeRecipeDetailSheet(
  h: NativeFondH,
  model: FondModelType,
  state: FondViewState,
) {
  const space = NativeTokens.nativeMetrics.spacing;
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

  return NativeSheet.sheet(h, {
    key: 'native-recipe-detail-sheet',
    open,
    onOpenChange: (nextOpen) => (nextOpen ? undefined : Messages.FondMessage.ClosedRecipeSheet()),
    view: (parts) =>
      h.view.children(
        parts.content({ side: 'bottom' })?.children(
          match !== null &&
            macros !== null &&
            h.scroll
              .prop('keyboardDismissMode', 'interactive')
              .prop('keyboardShouldPersistTaps', 'handled')
              .children(
                h.view.style({ gap: space * 3, padding: space * 4 }).children(
                  NativeSheet.sheetHeader(h).children(
                    parts.title().children(match.recipe.name),
                    parts
                      .description()
                      .children(
                        `${match.recipe.cuisine} · ${match.recipe.minutes.total} min (${match.recipe.minutes.active} min active)`,
                      ),
                  ),
                  h.view
                    .style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 1.5 })
                    .children(
                      badge(h, { label: `${macros.kcal} kcal / serving`, variant: 'secondary' }),
                      badge(h, {
                        label: `${macros.protein}g P · ${macros.carbs}g C · ${macros.fat}g F`,
                        variant: 'outline',
                      }),
                    ),
                  h.view
                    .style({
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: space * 2,
                    })
                    .children(
                      Confirm.mutedTabular(h, `Servings: ${servings}`),
                      h.view.style({ flexDirection: 'row', gap: space * 1.5 }).children(
                        button(h, {
                          accessibleName: 'Decrease servings',
                          icon: Minus,
                          variant: 'outline',
                          size: 'icon-sm',
                          disabled: servings <= 1,
                          onPress: Messages.FondMessage.AdjustedRecipeServings({ delta: -1 }),
                        }),
                        button(h, {
                          accessibleName: 'Increase servings',
                          icon: Plus,
                          variant: 'outline',
                          size: 'icon-sm',
                          disabled: servings >= 12,
                          onPress: Messages.FondMessage.AdjustedRecipeServings({ delta: 1 }),
                        }),
                      ),
                    ),
                  Typography.muted(h).children('Assign to dinner'),
                  h.view
                    .style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 1.5 })
                    .children(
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
                        });
                      }),
                    ),
                  nativeIngredientsBlock(h, match, state, servings),
                  Array.isReadonlyArrayNonEmpty(match.recipe.steps) &&
                    h.view.style({ gap: space * 2 }).children(
                      Typography.h4(h).children('Steps'),
                      match.recipe.steps.map((stepText, idx) =>
                        Typography.p(h)
                          .key(`native-step-${idx}`)
                          .children(`${idx + 1}. ${stepText}`),
                      ),
                    ),
                  NativeSheet.sheetFooter(h).children(
                    button(h, {
                      label: 'Close',
                      variant: 'ghost',
                      size: 'sm',
                      onPress: Messages.FondMessage.ClosedRecipeSheet(),
                    }),
                    button(h, {
                      label: 'Cooked — Log portion',
                      icon: Check,
                      variant: 'primary',
                      size: 'sm',
                      onPress: Messages.FondMessage.LoggedCookedRecipe({
                        recipeId: match.recipe.id,
                      }),
                    }),
                  ),
                ),
              ),
        ),
      ),
  });
}
