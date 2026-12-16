import * as Fond from '@features/fond/model/fond';
import type { FondSectionType } from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as AccountPanel from '@features/fond/web/account-panel';
import * as MealsPanel from '@features/fond/web/meals-panel';
import * as PantryPanel from '@features/fond/web/pantry-panel';
import * as TodayPanel from '@features/fond/web/today-panel';
import * as TrainPanel from '@features/fond/web/train-panel';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { screen } from '@repo/design-system/ui/web/screen';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Array, Option } from 'effect';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { CircleAlert, Download } from 'lucide';

type FondH = Html.H<FondMessageType>;

const SECTION_META: Readonly<
  globalThis.Record<FondSectionType, { readonly title: string; readonly subtitle: string }>
> = {
  pantry: {
    title: 'Pantry',
    subtitle: 'Household pantry, unlocked recipes and uncertain match review.',
  },
  today: {
    title: 'Today',
    subtitle: 'Daily Blueprint targets, habits and biometrics check-in.',
  },
  meals: {
    title: 'Meals',
    subtitle: 'Weekly meal ballot ranked by what your pantry unlocks right now.',
  },
  train: {
    title: 'Train',
    subtitle: 'Weekly home strength schedule and exercise targets.',
  },
  account: {
    title: 'Account & household',
    subtitle: 'Signed-in session, household invite sharing and Blueprint profiles.',
  },
};

function compactProfilePill(h: FondH, state: FondViewState) {
  const activeName = state.activeProfile?.name ?? 'Household';
  return h.div.class('flex flex-wrap items-center gap-2').children(
    badge(h, { label: activeName, variant: 'secondary', dot: true }),
    state.profiles.length > 1 &&
      state.profiles
        .filter((profile) => profile.id !== state.activeProfileId)
        .map((profile) =>
          button(h, {
            label: profile.name,
            variant: 'ghost',
            size: 'sm',
            onPress: Messages.FondMessage.SelectedProfile({ profileId: profile.id }),
          }),
        ),
  );
}

function seedCard(h: FondH, model: FondModelType) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-wrap items-center justify-between gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title: 'Import your household kitchen data',
        description: 'Load your starter pantry and household profiles into local-first sync.',
      }),
      button(h, {
        label: 'Import kitchen data',
        variant: 'secondary',
        size: 'sm',
        icon: Download,
        loading: model.seeding,
        loadingLabel: 'Importing',
        onPress: Messages.FondMessage.RequestedSeed(),
      }),
    ),
  );
}

function renderSectionPanel(
  h: FondH,
  section: FondSectionType,
  model: FondModelType,
  state: FondViewState,
  loadingSync: boolean,
) {
  const catalogLoading = model.catalogStatus === 'loading';
  if (section === 'today') {
    return TodayPanel.todayPanel(h, model, state, loadingSync);
  }
  if (section === 'meals') {
    return MealsPanel.mealsPanel(h, state, loadingSync || catalogLoading);
  }
  if (section === 'train') {
    return TrainPanel.trainPanel(h, state, loadingSync || catalogLoading);
  }
  if (section === 'account') {
    return AccountPanel.accountPanel(h, model, state);
  }
  return PantryPanel.pantryPanel(h, model, state, loadingSync);
}

export const FondScreen = Html.component(Fond.fondDefinition)
  .make({
    ...Fond.fondLogic,
    view: (h, model) => {
      const section = h.props.section ?? 'pantry';
      const meta = SECTION_META[section];
      const { loadingSync, maybeRejection, state } = Fond.fondContent(model, h.queries);
      const showProfilePill = section === 'today' || section === 'meals' || section === 'train';

      return screen(h)
        .class('@container')
        .children(
          h.div.class('flex flex-col gap-5').children(
            h.header
              .class('flex flex-wrap items-baseline justify-between gap-3')
              .children(
                h.div
                  .class('flex flex-col gap-1')
                  .children(
                    Typography.h1(h).children(meta.title),
                    Typography.muted(h).children(meta.subtitle),
                  ),
                section !== 'account' &&
                  h.span
                    .class('text-caption text-fg-muted tabular-nums')
                    .children(
                      section === 'pantry' && model.pantryTab === 'shopping'
                        ? `${state.uncheckedShoppingCount} to buy · ${state.checkedShoppingCount} in cart`
                        : `${state.pantryItems.length} lots · ${state.recipeMatches.length} recipes`,
                    ),
              ),
            showProfilePill &&
              Array.isReadonlyArrayNonEmpty(state.profiles) &&
              compactProfilePill(h, state),
            section !== 'account' && !loadingSync && state.isHouseholdEmpty && seedCard(h, model),
            model.seedError !== null &&
              WebAlert.alert(h, {
                variant: 'destructive',
                size: 'sm',
                icon: CircleAlert,
                title: 'Could not import kitchen data',
                description: model.seedError,
              }),
            section !== 'account' &&
              model.catalogError !== null &&
              h.div.class('flex flex-col items-start gap-2').children(
                WebAlert.alert(h, {
                  variant: 'destructive',
                  size: 'sm',
                  icon: CircleAlert,
                  title: 'Catalog offline',
                  description: model.catalogError,
                }),
                button(h, {
                  label: 'Retry catalog',
                  variant: 'secondary',
                  size: 'sm',
                  onPress: Messages.FondMessage.RequestedCatalogReload(),
                }),
              ),
            Option.isSome(maybeRejection) &&
              WebAlert.alert(h, {
                variant: 'destructive',
                size: 'sm',
                icon: CircleAlert,
                title: 'Change could not sync',
                description: maybeRejection.value.reason,
              }),
            renderSectionPanel(h, section, model, state, loadingSync),
          ),
        );
    },
  })
  .pipe(Component.provide(Fond.fondLayers));
