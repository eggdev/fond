import * as CatalogTypes from '@features/fond/model/catalog-types';
import * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType, MealsFilterType } from '@features/fond/model/fond-messages';
import * as MealsPantryHandlers from '@features/fond/model/meals-pantry-handlers';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import * as NativeList from '@repo/design-system/ui/native/list';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import { text } from '@repo/design-system/ui/native/text';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { MealVoteChoice } from '@repo/fond/contract/fond';
import { Array } from 'effect';
import { Check, X } from 'lucide';

type LoadingFlags = {
  readonly loadingSync: boolean;
  readonly catalogLoading: boolean;
};

const VOTE_LABELS: Readonly<globalThis.Record<MealVoteChoice, string>> = {
  yes: 'In',
  craving: 'Craving',
  no: 'Pass',
};

const FILTER_OPTIONS: ReadonlyArray<readonly [id: MealsFilterType, label: string]> = [
  ['all', 'All'],
  ['ready', 'Ready now'],
  ['close', '1–2 away'],
  ['voted', 'Voted'],
];

function skeletonCards(h: NativeFondH) {
  const gap = NativeTokens.nativeMetrics.spacing * 3;
  const innerGap = NativeTokens.nativeMetrics.spacing * 2;
  return h.view.style({ gap }).children(
    Array.makeBy(3, (index) =>
      NativeCard.card(h, { size: 'sm' })
        .key(`native-meals-skel-${index}`)
        .children(
          h.view
            .style({ gap: innerGap })
            .children(
              skeleton(h, { height: 4, width: 40 }),
              skeleton(h, { height: 6, width: 56 }),
              skeleton(h, { height: 3, width: 72 }),
            ),
        ),
    ),
  );
}

function dinnerPlanStrip(h: NativeFondH, state: FondViewState) {
  const space = NativeTokens.nativeMetrics.spacing;
  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap: space * 2 }).children(
      Typography.h4(h).children(`Dinner plan · Week of ${state.weekOf}`),
      h.scroll
        .horizontal()
        .prop('showsHorizontalScrollIndicator', false)
        .prop('keyboardShouldPersistTaps', 'handled')
        .children(
          h.view.style({ flexDirection: 'row', gap: space * 2 }).children(
            PantryState.WEEKDAY_ORDER.map((dayKey) => {
              const slot = state.weekMealPlan.find((entry) => entry.dayKey === dayKey) ?? null;
              const recipeName = slot
                ? (state.recipeMatches.find((m) => m.recipe.id === slot.recipeId)?.recipe.name ??
                  slot.recipeId)
                : null;
              const dayLabel = PantryState.WEEKDAY_LABELS[dayKey] ?? dayKey;
              return NativeCard.card(h, { size: 'sm' })
                .key(`native-plan-${dayKey}`)
                .children(
                  h.view.style({ gap: space }).children(
                    h.view
                      .style({
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: space,
                      })
                      .children(
                        Typography.muted(h).children(dayLabel),
                        slot !== null &&
                          button(h, {
                            accessibleName: `Clear ${dayLabel} dinner`,
                            icon: X,
                            variant: 'ghost',
                            size: 'icon-sm',
                            onPress: Messages.FondMessage.ClearedMealPlanDay({ id: slot.id }),
                          }),
                      ),
                    slot !== null && recipeName !== null
                      ? button(h, {
                          label: recipeName,
                          variant: 'outline',
                          size: 'sm',
                          onPress: Messages.FondMessage.OpenedRecipeSheet({
                            recipeId: slot.recipeId,
                          }),
                        })
                      : Typography.muted(h).children('Unplanned'),
                  ),
                );
            }),
          ),
        ),
    ),
  );
}

function recipeCardItem(h: NativeFondH, state: FondViewState, match: CatalogTypes.RecipeMatch) {
  const smallGap = NativeTokens.nativeMetrics.spacing * 2;
  const { recipe } = match;
  const macros = CatalogTypes.estimateRecipeMacros(recipe, state.ingredientMap);
  const avoidHit = PantryState.recipeHasAvoid(recipe, state.activeProfile?.avoidList ?? []);
  const recipeVotes = state.weekVotes.filter((vote) => vote.recipeId === recipe.id);
  const myVote = recipeVotes.find((vote) => vote.profileId === state.activeProfileId)?.vote ?? null;
  const otherVotes = recipeVotes
    .filter((vote) => vote.profileId !== state.activeProfileId)
    .map((vote) => {
      const voter = state.profiles.find((p) => p.id === vote.profileId)?.name ?? vote.profileId;
      return `${voter}: ${VOTE_LABELS[vote.vote]}`;
    });

  return NativeList.listItem(h)
    .key(`native-recipe-${recipe.id}`)
    .children(
      h.view.style({ flex: 1, minWidth: 0, gap: smallGap }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: smallGap,
          })
          .children(
            h.view.style({ flex: 1, minWidth: 0 }).children(text(h).children(recipe.name)),
            button(h, {
              label: 'Details',
              accessibleName: `Open ${recipe.name}`,
              variant: 'outline',
              size: 'sm',
              onPress: Messages.FondMessage.OpenedRecipeSheet({ recipeId: recipe.id }),
            }),
          ),
        Confirm.mutedTabular(
          h,
          `${macros.protein}g P · ${macros.carbs}g C · ${macros.fat}g F · ${macros.kcal} kcal · ${recipe.minutes.total} min`,
        ),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: smallGap }).children(
          badge(h, {
            label: match.readyNow ? 'Ready now' : `${match.missingCount} away`,
            variant: match.readyNow ? 'success-light' : 'secondary',
          }),
          avoidHit !== null &&
            badge(h, { label: `Avoid: ${avoidHit}`, variant: 'destructive-light' }),
        ),
        Array.isReadonlyArrayNonEmpty(otherVotes) &&
          Typography.muted(h).children(`Household: ${otherVotes.join(' · ')}`),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: smallGap }).children(
          button(h, {
            label: 'Vote in',
            accessibleName: `Vote in for ${recipe.name}`,
            variant: myVote === 'yes' ? 'secondary' : 'outline',
            size: 'sm',
            onPress: Messages.FondMessage.CastMealVote({ recipeId: recipe.id, vote: 'yes' }),
          }),
          button(h, {
            label: 'Craving',
            accessibleName: `Craving ${recipe.name}`,
            variant: myVote === 'craving' ? 'secondary' : 'outline',
            size: 'sm',
            onPress: Messages.FondMessage.CastMealVote({ recipeId: recipe.id, vote: 'craving' }),
          }),
          button(h, {
            label: 'Pass',
            accessibleName: `Pass on ${recipe.name}`,
            variant: myVote === 'no' ? 'secondary' : 'ghost',
            size: 'sm',
            onPress: Messages.FondMessage.CastMealVote({ recipeId: recipe.id, vote: 'no' }),
          }),
        ),
      ),
    );
}

export function nativeMealsPanel(
  h: NativeFondH,
  model: FondModelType,
  state: FondViewState,
  loading: LoadingFlags,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  if (loading.loadingSync || loading.catalogLoading) {
    return skeletonCards(h);
  }
  const filtered = MealsPantryHandlers.filterRecipeMatches(state, model.mealsUi);
  const activeName = state.activeProfile?.name ?? state.activeProfileId;

  const listBody = () => {
    if (Array.isReadonlyArrayEmpty(state.recipeMatches)) {
      return emptyState(h, {
        title: 'No recipes loaded yet',
        description: 'Reload the Fond catalog to browse recipes and vote for the week.',
        action: button(h, {
          label: 'Reload catalog',
          variant: 'secondary',
          size: 'sm',
          onPress: Messages.FondMessage.RequestedCatalogReload(),
        }),
      });
    }
    if (Array.isReadonlyArrayEmpty(filtered)) {
      return emptyState(h, {
        title: 'No matching recipes',
        description: 'Try clearing the search or showing avoided ingredients.',
      });
    }
    return NativeList.list(h).children(filtered.map((match) => recipeCardItem(h, state, match)));
  };

  return h.view.style({ gap: space * 3 }).children(
    Array.isReadonlyArrayNonEmpty(state.recipeMatches) && dinnerPlanStrip(h, state),
    model.mealsUi.feedback !== null &&
      NativeAlert.alert(h, {
        variant: 'default',
        tone: 'accent',
        size: 'sm',
        icon: Check,
        title: 'Meals updated',
        description: model.mealsUi.feedback,
      }),
    Typography.h3(h).children(`Recipes · ${activeName}`),
    Confirm.mutedTabular(
      h,
      `${filtered.length} shown · ${state.readyRecipesCount} ready from your pantry`,
    ),
    textField(h, {
      label: 'Search recipes, proteins, or ingredients',
      value: model.mealsUi.search,
      maxLength: 80,
      onUpdate: (value) => Messages.FondMessage.UpdatedMealsSearch({ value }),
    }),
    h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 1.5 }).children(
      ...FILTER_OPTIONS.map(([id, label]) =>
        button(h, {
          label,
          variant: model.mealsUi.filter === id ? 'secondary' : 'outline',
          size: 'sm',
          onPress: Messages.FondMessage.SelectedMealsFilter({ filter: id }),
        }),
      ),
      button(h, {
        label: model.mealsUi.hideAvoids ? 'Hiding avoids' : 'Showing avoids',
        variant: model.mealsUi.hideAvoids ? 'secondary' : 'outline',
        size: 'sm',
        onPress: Messages.FondMessage.ToggledHideAvoids(),
      }),
    ),
    listBody(),
  );
}
