import * as Fond from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType, FondTab } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as MealsPanel from '@features/fond/web/meals-panel';
import * as PantryPanel from '@features/fond/web/pantry-panel';
import * as TodayPanel from '@features/fond/web/today-panel';
import * as TrainPanel from '@features/fond/web/train-panel';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import { screen } from '@repo/design-system/ui/web/screen';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { tabs } from '@repo/design-system/ui/web/tabs';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Array, Option } from 'effect';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { CircleAlert, Download, UserPlus } from 'lucide';

type FondH = Html.H<FondMessageType>;

function parseFondTab(value: string): FondTab {
  const valid: ReadonlyArray<FondTab> = ['pantry', 'today', 'meals', 'train'];
  return valid.find((tab) => tab === value) ?? 'pantry';
}

function addMemberCard(h: FondH, model: FondModelType) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title: 'Add household member',
        description:
          'Each member gets their own nutrition targets, check-ins, ballot votes and training plan.',
      }),
      h.div.class('grid grid-cols-1 gap-3 @md:grid-cols-3').children(
        field(h, {
          htmlFor: 'fond-member-name',
          label: 'Name',
          error: model.memberFormError ?? undefined,
          children: input(h)
            .id('fond-member-name')
            .attr('type', 'text')
            .attr('placeholder', 'e.g. Alex')
            .value(model.newMemberName)
            .on('input', ({ value }) => Messages.FondMessage.UpdatedNewMemberName({ value })),
        }),
        field(h, {
          htmlFor: 'fond-member-kcal',
          label: 'Daily calories',
          children: input(h)
            .id('fond-member-kcal')
            .attr('type', 'number')
            .value(model.newMemberKcal)
            .on('input', ({ value }) => Messages.FondMessage.UpdatedNewMemberKcal({ value })),
        }),
        field(h, {
          htmlFor: 'fond-member-protein',
          label: 'Daily protein (g)',
          children: input(h)
            .id('fond-member-protein')
            .attr('type', 'number')
            .value(model.newMemberProtein)
            .on('input', ({ value }) => Messages.FondMessage.UpdatedNewMemberProtein({ value })),
        }),
      ),
      h.div.class('flex flex-wrap items-center justify-end gap-2').children(
        button(h, {
          label: 'Cancel',
          variant: 'ghost',
          size: 'sm',
          onPress: Messages.FondMessage.ToggledAddMember({ open: false }),
        }),
        button(h, {
          label: 'Save member',
          variant: 'secondary',
          size: 'sm',
          onPress: Messages.FondMessage.SubmittedNewMember(),
        }),
      ),
    ),
  );
}

function profileBar(h: FondH, model: FondModelType, state: FondViewState) {
  return h.div.class('flex flex-wrap items-center justify-between gap-2').children(
    h.div.class('flex flex-wrap items-center gap-2').children(
      h.span.class('text-caption text-fg-muted').children('Profile'),
      Array.isReadonlyArrayNonEmpty(state.profiles)
        ? state.profiles.map((profile) =>
            button(h, {
              label: profile.name,
              variant: profile.id === state.activeProfileId ? 'secondary' : 'outline',
              size: 'sm',
              onPress: Messages.FondMessage.SelectedProfile({ profileId: profile.id }),
            }),
          )
        : badge(h, { label: 'Household', variant: 'outline' }),
      button(h, {
        label: 'Add member',
        variant: 'ghost',
        size: 'sm',
        icon: UserPlus,
        onPress: Messages.FondMessage.ToggledAddMember({ open: !model.addingMember }),
      }),
    ),
    button(h, {
      label: 'Pantry proposal',
      variant: 'ghost',
      size: 'sm',
      element: h.a.attr('href', '/gallery/proposal-pantry'),
    }),
  );
}

function seedCard(h: FondH, model: FondModelType) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-wrap items-center justify-between gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title: 'Import your household kitchen data',
        description:
          'Load your 8 pantry lots and Brendan & Partner profiles into local-first sync.',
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

export const FondScreen = Html.component(Fond.fondDefinition)
  .make({
    ...Fond.fondLogic,
    view: (h, model) => {
      const { loadingSync, maybeRejection, state } = Fond.fondContent(model, h.queries);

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
                    Typography.h1(h).children('Fond'),
                    Typography.muted(h).children(
                      'Household pantry, 90-day Blueprint, weekly meal ballot and home training.',
                    ),
                  ),
                h.span
                  .class('text-caption text-fg-muted tabular-nums')
                  .children(
                    `${state.pantryItems.length} lots · ${state.recipeMatches.length} recipes`,
                  ),
              ),
            profileBar(h, model, state),
            model.addingMember && addMemberCard(h, model),
            !loadingSync && state.isHouseholdEmpty && seedCard(h, model),
            model.seedError !== null &&
              WebAlert.alert(h, {
                variant: 'destructive',
                size: 'sm',
                icon: CircleAlert,
                title: 'Could not import kitchen data',
                description: model.seedError,
              }),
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
            tabs(h, {
              key: 'fond-workspace-tabs',
              variant: 'underline',
              value: model.activeTab,
              tabs: [
                { value: 'pantry' },
                { value: 'today' },
                { value: 'meals' },
                { value: 'train' },
              ],
              onValueChange: (value) =>
                Messages.FondMessage.SelectedTab({ tab: parseFondTab(value) }),
              view: (p) =>
                p
                  .root()
                  .children(
                    p
                      .list()
                      .children(
                        p.trigger('pantry').children('Pantry'),
                        p.trigger('today').children('Today'),
                        p.trigger('meals').children('Meals'),
                        p.trigger('train').children('Train'),
                      ),
                    p
                      .content('pantry')
                      ?.children(
                        h.div
                          .class('pt-4')
                          .children(PantryPanel.pantryPanel(h, model, state, loadingSync)),
                      ),
                    p
                      .content('today')
                      ?.children(
                        h.div.class('pt-4').children(TodayPanel.todayPanel(h, model, state)),
                      ),
                    p
                      .content('meals')
                      ?.children(h.div.class('pt-4').children(MealsPanel.mealsPanel(h, state))),
                    p
                      .content('train')
                      ?.children(h.div.class('pt-4').children(TrainPanel.trainPanel(h, state))),
                  ),
            }),
          ),
        );
    },
  })
  .pipe(Component.provide(Fond.fondLayers));
