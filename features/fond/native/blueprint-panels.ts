import * as CatalogTypes from '@features/fond/model/catalog-types';
import * as Messages from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as ProgramDetails from '@features/fond/model/program-details';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import * as NativeList from '@repo/design-system/ui/native/list';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import { statCard } from '@repo/design-system/ui/native/stat-card';
import { text } from '@repo/design-system/ui/native/text';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Array } from 'effect';
import { Dumbbell } from 'lucide';

type LoadingFlags = {
  readonly loadingSync: boolean;
  readonly catalogLoading: boolean;
};

function skeletonCards(h: NativeFondH, count: number) {
  const gap = NativeTokens.nativeMetrics.spacing * 3;
  const innerGap = NativeTokens.nativeMetrics.spacing * 2;
  return h.view.style({ gap }).children(
    Array.makeBy(count, (index) =>
      NativeCard.card(h, { size: 'sm' })
        .key(`native-skeleton-${index}`)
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

export function nativeMealsPanel(h: NativeFondH, state: FondViewState, loading: LoadingFlags) {
  const gap = NativeTokens.nativeMetrics.spacing * 3;
  const smallGap = NativeTokens.nativeMetrics.spacing * 2;
  const activeName = state.activeProfile?.name ?? state.activeProfileId;

  if (loading.loadingSync || loading.catalogLoading) {
    return skeletonCards(h, 3);
  }

  return h.view.style({ gap }).children(
    Typography.h3(h).children(`Meal ballot · Week of ${state.weekOf}`),
    Confirm.mutedTabular(
      h,
      `Voting as ${activeName} · ${state.recipeMatches.length} recipes (${state.readyRecipesCount} ready now)`,
    ),
    Array.isReadonlyArrayEmpty(state.recipeMatches)
      ? emptyState(h, {
          title: 'No recipes loaded yet',
          description: 'Reload the Fond catalog to browse recipes and vote for the week.',
          action: button(h, {
            label: 'Reload catalog',
            variant: 'secondary',
            size: 'sm',
            onPress: Messages.FondMessage.RequestedCatalogReload(),
          }),
        })
      : NativeList.list(h).children(
          state.recipeMatches.map((match) => {
            const { recipe } = match;
            const macros = CatalogTypes.estimateRecipeMacros(recipe, state.ingredientMap);
            const avoidHit = PantryState.recipeHasAvoid(
              recipe,
              state.activeProfile?.avoidList ?? [],
            );
            const myVote =
              state.weekVotes.find(
                (vote) => vote.recipeId === recipe.id && vote.profileId === state.activeProfileId,
              )?.vote ?? null;

            return NativeList.listItem(h)
              .key(`native-recipe-${recipe.id}`)
              .children(
                h.view.style({ flex: 1, minWidth: 0, gap: smallGap }).children(
                  text(h).children(recipe.name),
                  Confirm.mutedTabular(
                    h,
                    `${macros.protein} g P · ${macros.kcal} kcal · ${recipe.minutes.total} min`,
                  ),
                  h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: smallGap }).children(
                    badge(h, {
                      label: match.readyNow ? 'Ready now' : `${match.missingCount} away`,
                      variant: match.readyNow ? 'success-light' : 'secondary',
                    }),
                    avoidHit !== null &&
                      badge(h, { label: `Avoid: ${avoidHit}`, variant: 'destructive-light' }),
                  ),
                  h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: smallGap }).children(
                    button(h, {
                      label: 'Vote in',
                      variant: myVote === 'yes' ? 'secondary' : 'outline',
                      size: 'sm',
                      onPress: Messages.FondMessage.CastMealVote({
                        recipeId: recipe.id,
                        vote: 'yes',
                      }),
                    }),
                    button(h, {
                      label: 'Craving',
                      variant: myVote === 'craving' ? 'secondary' : 'outline',
                      size: 'sm',
                      onPress: Messages.FondMessage.CastMealVote({
                        recipeId: recipe.id,
                        vote: 'craving',
                      }),
                    }),
                    button(h, {
                      label: 'Pass',
                      variant: myVote === 'no' ? 'destructive' : 'ghost',
                      size: 'sm',
                      onPress: Messages.FondMessage.CastMealVote({
                        recipeId: recipe.id,
                        vote: 'no',
                      }),
                    }),
                  ),
                ),
              );
          }),
        ),
  );
}

export function nativeTrainPanel(h: NativeFondH, state: FondViewState, loading: LoadingFlags) {
  const gap = NativeTokens.nativeMetrics.spacing * 3;
  const smallGap = NativeTokens.nativeMetrics.spacing * 2;
  if (loading.loadingSync || loading.catalogLoading) {
    return skeletonCards(h, 3);
  }
  const program = state.activeProgram;

  if (!program) {
    return emptyState(h, {
      title: 'No training program loaded yet',
      description: 'Reload the Fond catalog to view your assigned 4-day home program.',
      action: button(h, {
        label: 'Reload catalog',
        variant: 'secondary',
        size: 'sm',
        onPress: Messages.FondMessage.RequestedCatalogReload(),
      }),
    });
  }

  const days = PantryState.WEEKDAY_ORDER.flatMap((weekday) => {
    const key = program.schedule[weekday];
    if (!key || key === 'rest') {
      return [];
    }
    const day = program.days[key];
    return day ? [{ weekday, day }] : [];
  });

  return h.view.style({ gap }).children(
    statCard(h, {
      label: `${state.activeProfile?.name ?? state.activeProfileId} program`,
      value: program.name,
      description: program.description,
      icon: Dumbbell,
    }),
    days.map(({ weekday, day }) => {
      const detail = ProgramDetails.PROGRAM_DAY_DETAILS[day.id];
      return NativeCard.card(h, { size: 'sm' })
        .key(`native-train-${weekday}-${day.id}`)
        .children(
          h.view.style({ gap: smallGap }).children(
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: smallGap,
              })
              .children(
                h.view
                  .style({ flex: 1, minWidth: 0 })
                  .children(
                    Typography.h4(h).children(
                      `${PantryState.WEEKDAY_LABELS[weekday] ?? weekday} · ${day.name}`,
                    ),
                  ),
                badge(h, {
                  label: day.optional === true ? 'Optional' : day.kind,
                  variant: day.optional === true ? 'outline' : 'secondary',
                }),
              ),
            detail !== undefined && Typography.muted(h).children(`Muscles: ${detail.muscles}`),
            detail !== undefined &&
              NativeList.list(h).children(
                detail.exercises.map((ex) =>
                  NativeList.listItem(h)
                    .key(`${day.id}-${ex.name}`)
                    .children(
                      h.view
                        .style({
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: smallGap,
                        })
                        .children(
                          h.view
                            .style({ flex: 1, minWidth: 0 })
                            .children(text(h).children(ex.name)),
                          Confirm.mutedTabular(h, ex.setsReps),
                        ),
                    ),
                ),
              ),
          ),
        );
    }),
  );
}
