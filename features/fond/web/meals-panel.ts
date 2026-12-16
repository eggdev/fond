import * as CatalogTypes from '@features/fond/model/catalog-types';
import type { RecipeMatch } from '@features/fond/model/catalog-types';
import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import * as WebList from '@repo/design-system/ui/web/list';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import type { MealVoteChoice } from '@repo/fond/contract/fond';
import { Array } from 'effect';
import type { Html } from 'effect/ui/html';
import { Utensils } from 'lucide';

type FondH = Html.H<FondMessageType>;

const VOTE_LABELS: Readonly<globalThis.Record<MealVoteChoice, string>> = {
  yes: 'In',
  craving: 'Craving',
  no: 'Pass',
};

function readinessBadge(h: FondH, match: RecipeMatch) {
  if (match.readyNow) {
    return badge(h, { label: 'Ready now', variant: 'success-light' });
  }
  if (match.almostReady) {
    return badge(h, { label: `${match.missingCount} away`, variant: 'warning-light' });
  }
  return badge(h, { label: `${match.missingCount} missing`, variant: 'outline' });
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
        h.div
          .class('flex min-w-0 flex-1 flex-col gap-1')
          .children(
            h.div
              .class('flex flex-wrap items-center gap-2')
              .children(
                h.span.class('break-words text-label font-medium text-fg').children(recipe.name),
                readinessBadge(h, match),
                avoidHit !== null &&
                  badge(h, { label: `Avoid: ${avoidHit}`, variant: 'destructive-light' }),
              ),
            h.span
              .class('text-caption text-fg-muted tabular-nums')
              .children(
                `${macros.protein} g P · ${macros.kcal} kcal · ${recipe.minutes.total} min · ${recipe.cuisine}`,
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
            variant: myVote === 'no' ? 'destructive' : 'ghost',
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

export function mealsPanel(h: FondH, state: FondViewState, loading = false) {
  const total = state.recipeMatches.length;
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
    return WebList.list(h)
      .attr('aria-label', 'Household meal ballot recipes')
      .children(state.recipeMatches.map((match) => recipeRow(h, match, state)));
  };

  return h.section
    .attr('aria-label', 'Weekly meal ballot')
    .class('flex flex-col gap-4')
    .children(
      h.div.class('flex flex-wrap items-center justify-between gap-2').children(
        sectionHeader(h, {
          size: 'sm',
          title: `Weekly meal ballot · Week of ${state.weekOf}`,
          description: `Voting as ${activeName}. Ranked by what your pantry unlocks right now.`,
        }),
        !loading &&
          h.span
            .class('text-caption text-fg-muted tabular-nums')
            .children(`${total} recipes · ${state.readyRecipesCount} ready now`),
      ),
      listBody(),
    );
}
