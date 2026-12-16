import * as CatalogTypes from '@features/fond/model/catalog-types';
import type { RecipeMatch } from '@features/fond/model/catalog-types';
import * as Messages from '@features/fond/model/fond-messages';
import type {
  FondMessageType,
  FondModelType,
  MealsFilterType,
} from '@features/fond/model/fond-messages';
import * as MealsPantryHandlers from '@features/fond/model/meals-pantry-handlers';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import { input } from '@repo/design-system/ui/web/input';
import * as WebList from '@repo/design-system/ui/web/list';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import type { MealVoteChoice } from '@repo/fond/contract/fond';
import { Array } from 'effect';
import type { Html } from 'effect/ui/html';
import { Check, Utensils, X } from 'lucide';

type FondH = Html.H<FondMessageType>;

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

function readinessBadge(h: FondH, match: RecipeMatch) {
  if (match.readyNow) {
    return badge(h, { label: 'Ready now', variant: 'success-light' });
  }
  if (match.almostReady) {
    return badge(h, { label: `${match.missingCount} away`, variant: 'warning-light' });
  }
  return badge(h, { label: `${match.missingCount} missing`, variant: 'outline' });
}

function weekPlanStrip(h: FondH, state: FondViewState) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title: `This week’s dinner plan · Week of ${state.weekOf}`,
        description: 'Tap any planned dinner for ingredients & steps, or open a recipe to assign.',
      }),
      h.div.class('grid grid-cols-2 gap-2 @md:grid-cols-4').children(
        PantryState.WEEKDAY_ORDER.map((dayKey) => {
          const slot = state.weekMealPlan.find((entry) => entry.dayKey === dayKey) ?? null;
          const recipeName = slot
            ? (state.recipeMatches.find((m) => m.recipe.id === slot.recipeId)?.recipe.name ??
              slot.recipeId)
            : null;
          const dayLabel = PantryState.WEEKDAY_LABELS[dayKey] ?? dayKey;
          return h.div
            .key(`plan-${dayKey}`)
            .class(
              'flex min-w-0 flex-col gap-1 rounded-control border border-line bg-surface p-2.5',
            )
            .children(
              h.div.class('flex items-center justify-between gap-1').children(
                h.span.class('text-caption font-medium text-fg-muted').children(dayLabel),
                slot !== null &&
                  iconButton(h, {
                    variant: 'ghost',
                    size: 'sm',
                    ariaLabel: `Clear ${dayLabel} dinner`,
                    onPress: Messages.FondMessage.ClearedMealPlanDay({ id: slot.id }),
                  }).children(icon(h, { icon: X, size: 14 })),
              ),
              slot !== null && recipeName !== null
                ? button(h, {
                    label: recipeName,
                    variant: 'ghost',
                    size: 'sm',
                    onPress: Messages.FondMessage.OpenedRecipeSheet({ recipeId: slot.recipeId }),
                  })
                : h.span.class('text-caption text-fg-muted').children('Unplanned'),
            );
        }),
      ),
    ),
  );
}

function recipeRow(h: FondH, match: RecipeMatch, state: FondViewState) {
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

  return WebList.listItem(h)
    .key(`recipe-${recipe.id}`)
    .children(
      h.div.class('flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 py-3').children(
        h.div.class('flex min-w-0 flex-1 flex-col items-start gap-1').children(
          h.div.class('flex flex-wrap items-center gap-2').children(
            button(h, {
              label: recipe.name,
              variant: 'ghost',
              size: 'sm',
              onPress: Messages.FondMessage.OpenedRecipeSheet({ recipeId: recipe.id }),
            }),
            readinessBadge(h, match),
            avoidHit !== null &&
              badge(h, { label: `Avoid: ${avoidHit}`, variant: 'destructive-light' }),
          ),
          h.span
            .class('text-caption text-fg-muted tabular-nums')
            .children(
              `${macros.protein}g P · ${macros.carbs}g C · ${macros.fat}g F · ${macros.kcal} kcal · ${recipe.minutes.total} min · ${recipe.cuisine}`,
            ),
          Array.isReadonlyArrayNonEmpty(otherVotes) &&
            h.span
              .class('text-caption text-fg-muted')
              .children(`Household votes: ${otherVotes.join(' · ')}`),
        ),
        h.div.class('flex flex-wrap items-center gap-1.5').children(
          button(h, {
            label: 'Vote in',
            accessibleName: `Vote in for ${recipe.name}`,
            variant: myVote === 'yes' ? 'secondary' : 'outline',
            size: 'sm',
            onPress: Messages.FondMessage.CastMealVote({ recipeId: recipe.id, vote: 'yes' }),
          }).attr('aria-pressed', myVote === 'yes' ? 'true' : 'false'),
          button(h, {
            label: 'Craving',
            accessibleName: `Craving ${recipe.name}`,
            variant: myVote === 'craving' ? 'secondary' : 'outline',
            size: 'sm',
            onPress: Messages.FondMessage.CastMealVote({
              recipeId: recipe.id,
              vote: 'craving',
            }),
          }).attr('aria-pressed', myVote === 'craving' ? 'true' : 'false'),
          button(h, {
            label: 'Pass',
            accessibleName: `Pass on ${recipe.name}`,
            variant: myVote === 'no' ? 'secondary' : 'ghost',
            size: 'sm',
            onPress: Messages.FondMessage.CastMealVote({ recipeId: recipe.id, vote: 'no' }),
          }).attr('aria-pressed', myVote === 'no' ? 'true' : 'false'),
        ),
      ),
    );
}

function mealsLoadingRows(h: FondH) {
  return WebList.list(h)
    .attr('aria-busy', 'true')
    .attr('aria-label', 'Household meal ballot recipes')
    .children(
      ['w-2/3', 'w-1/2', 'w-3/4', 'w-3/5'].map((width) =>
        WebList.listItem(h)
          .key(`meals-skel-${width}`)
          .children(
            h.div
              .class('flex flex-1 flex-col gap-2 py-3')
              .children(
                skeleton(h, { height: 4, className: width }),
                skeleton(h, { height: 3, width: 40 }),
              ),
          ),
      ),
    );
}

export function mealsPanel(h: FondH, model: FondModelType, state: FondViewState, loading = false) {
  const filtered = MealsPantryHandlers.filterRecipeMatches(state, model.mealsUi);
  const activeName = state.activeProfile?.name ?? state.activeProfileId;

  const listBody = () => {
    if (loading) {
      return mealsLoadingRows(h);
    }
    if (Array.isReadonlyArrayEmpty(state.recipeMatches)) {
      return emptyState(h, {
        icon: icon(h, { icon: Utensils, size: 24 }),
        title: 'No recipes loaded yet',
        description: 'Reload the Fond catalog to browse household recipes and cast votes.',
      });
    }
    if (Array.isReadonlyArrayEmpty(filtered)) {
      return emptyState(h, {
        icon: icon(h, { icon: Utensils, size: 24 }),
        title: 'No matching recipes',
        description: 'Try clearing the search or showing avoided ingredients.',
      });
    }
    return WebList.list(h)
      .attr('aria-label', 'Household meal ballot recipes')
      .children(filtered.map((match) => recipeRow(h, match, state)));
  };

  return h.section
    .attr('aria-label', 'Weekly meal ballot')
    .class('flex flex-col gap-4')
    .children(
      !loading && Array.isReadonlyArrayNonEmpty(state.recipeMatches) && weekPlanStrip(h, state),
      model.mealsUi.feedback !== null &&
        WebAlert.alert(h, {
          tone: 'accent',
          size: 'sm',
          icon: Check,
          title: 'Meals updated',
          description: model.mealsUi.feedback,
        }),
      h.div.class('flex flex-wrap items-center justify-between gap-2').children(
        sectionHeader(h, {
          size: 'sm',
          title: `Recipes · ${activeName}`,
          description: 'Ranked by what your in-stock pantry unlocks right now.',
        }),
        !loading &&
          h.span
            .class('text-caption text-fg-muted tabular-nums')
            .children(`${filtered.length} shown · ${state.readyRecipesCount} ready now`),
      ),
      h.div.class('flex flex-wrap items-center gap-2').children(
        input(h, { className: 'min-w-0 flex-1' })
          .id('fond-meals-search')
          .attrs({
            type: 'search',
            placeholder: 'Search recipes, proteins, or ingredients',
            'aria-label': 'Search recipes',
          })
          .value(model.mealsUi.search)
          .on('input', ({ value }) => Messages.FondMessage.UpdatedMealsSearch({ value })),
        button(h, {
          label: model.mealsUi.hideAvoids ? 'Hiding avoids' : 'Showing avoids',
          variant: model.mealsUi.hideAvoids ? 'secondary' : 'outline',
          size: 'sm',
          onPress: Messages.FondMessage.ToggledHideAvoids(),
        }).attr('aria-pressed', model.mealsUi.hideAvoids ? 'true' : 'false'),
      ),
      h.div.class('flex flex-wrap items-center gap-1.5').children(
        FILTER_OPTIONS.map(([id, label]) =>
          button(h, {
            label,
            variant: model.mealsUi.filter === id ? 'secondary' : 'outline',
            size: 'sm',
            onPress: Messages.FondMessage.SelectedMealsFilter({ filter: id }),
          }).attr('aria-pressed', model.mealsUi.filter === id ? 'true' : 'false'),
        ),
      ),
      listBody(),
    );
}
