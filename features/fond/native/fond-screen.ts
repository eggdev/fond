import * as Native from '@effect/ui-native/Native';
import * as Fond from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType, FondTab } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as BlueprintPanels from '@features/fond/native/blueprint-panels';
import * as NativePantryPanel from '@features/fond/native/pantry-panel';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { heading } from '@repo/design-system/ui/native/heading';
import { screen } from '@repo/design-system/ui/native/screen';
import { tabs } from '@repo/design-system/ui/native/tabs';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { ClientSync } from '@repo/sync/ui/client';
import { Array, Option } from 'effect';
import { Component } from 'effect/ui';
import { CircleAlert } from 'lucide';

type NativeFondH = ThemedH<FondMessageType>;

function parseFondTab(value: string): FondTab {
  const valid: ReadonlyArray<FondTab> = ['pantry', 'today', 'meals', 'train'];
  return valid.find((tab) => tab === value) ?? 'pantry';
}

function profileRow(h: NativeFondH, model: FondModelType, state: FondViewState) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;
  return h.view
    .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap })
    .children(
      Array.isReadonlyArrayNonEmpty(state.profiles) &&
        state.profiles.map((profile) =>
          button(h, {
            label: profile.name,
            variant: profile.id === state.activeProfileId ? 'secondary' : 'outline',
            size: 'sm',
            onPress: Messages.FondMessage.SelectedProfile({ profileId: profile.id }),
          }),
        ),
      button(h, {
        label: 'Add member',
        variant: 'ghost',
        size: 'sm',
        onPress: Messages.FondMessage.ToggledAddMember({ open: !model.addingMember }),
      }),
    );
}

function addMemberNativeCard(h: NativeFondH, model: FondModelType) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;
  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap }).children(
      Typography.h4(h).children('Add household member'),
      textField(h, {
        label: 'Member name',
        value: model.newMemberName,
        onUpdate: (value) => Messages.FondMessage.UpdatedNewMemberName({ value }),
      }),
      textField(h, {
        label: 'Daily calories',
        value: model.newMemberKcal,
        onUpdate: (value) => Messages.FondMessage.UpdatedNewMemberKcal({ value }),
      }),
      textField(h, {
        label: 'Daily protein (g)',
        value: model.newMemberProtein,
        onUpdate: (value) => Messages.FondMessage.UpdatedNewMemberProtein({ value }),
      }),
      model.memberFormError !== null &&
        NativeAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          icon: CircleAlert,
          description: model.memberFormError,
        }),
      h.view.style({ flexDirection: 'row', gap }).children(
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

export const FondScreen = Native.component({
  ...Fond.fondDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...Fond.fondLogic,
    view: (
      h,
      model,
    ): Native.ViewElement<
      FondMessageType,
      ClientSync | Component.Shared<'NativeThemeProvider'>,
      Native.ViewEvents,
      'safeArea'
    > => {
      const { loadingSync, maybeRejection, state } = Fond.fondContent(model, h.queries);
      const pad = NativeTokens.nativeMetrics.spacing * 4;
      const gap = NativeTokens.nativeMetrics.spacing * 3;

      return screen(h).children(
        h.scroll
          .prop('keyboardShouldPersistTaps', 'handled')
          .style({ flex: 1 })
          .children(
            h.view.style({ padding: pad, gap }).children(
              heading(h).children('Fond'),
              Typography.muted(h).children(
                `${state.pantryItems.length} lots · ${state.recipeMatches.length} recipes`,
              ),
              profileRow(h, model, state),
              model.addingMember && addMemberNativeCard(h, model),
              !loadingSync &&
                state.isHouseholdEmpty &&
                NativeCard.card(h, { size: 'sm' }).children(
                  h.view.style({ gap }).children(
                    Typography.p(h).children(
                      'Load your 8 pantry lots and Brendan & Partner profiles into local-first sync.',
                    ),
                    button(h, {
                      label: 'Import kitchen data',
                      variant: 'secondary',
                      size: 'sm',
                      loading: model.seeding,
                      loadingLabel: 'Importing',
                      onPress: Messages.FondMessage.RequestedSeed(),
                    }),
                  ),
                ),
              model.seedError !== null &&
                NativeAlert.alert(h, {
                  variant: 'destructive',
                  size: 'sm',
                  icon: CircleAlert,
                  title: 'Could not import kitchen data',
                  description: model.seedError,
                }),
              Option.isSome(maybeRejection) &&
                NativeAlert.alert(h, {
                  variant: 'destructive',
                  size: 'sm',
                  icon: CircleAlert,
                  title: 'Change could not sync',
                  description: maybeRejection.value.reason,
                }),
              tabs(h, {
                key: 'native-fond-tabs',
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
                        ?.children(NativePantryPanel.nativePantryPanel(h, model, state)),
                      p
                        .content('today')
                        ?.children(BlueprintPanels.nativeTodayPanel(h, model, state)),
                      p.content('meals')?.children(BlueprintPanels.nativeMealsPanel(h, state)),
                      p.content('train')?.children(BlueprintPanels.nativeTrainPanel(h, state)),
                    ),
              }),
            ),
          ),
      );
    },
  })
  .pipe(Component.provide(Fond.fondLayers));
