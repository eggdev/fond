import * as Native from '@effect/ui-native/Native';
import * as Fond from '@features/fond/model/fond';
import type { FondSectionType } from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as NativeAccountPanel from '@features/fond/native/account-panel';
import * as BlueprintPanels from '@features/fond/native/blueprint-panels';
import * as NativePantryPanel from '@features/fond/native/pantry-panel';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { heading } from '@repo/design-system/ui/native/heading';
import { screen } from '@repo/design-system/ui/native/screen';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Array, Option } from 'effect';
import { Component } from 'effect/ui';
import { CircleAlert } from 'lucide';

type NativeFondH = ThemedH<FondMessageType>;

const SECTION_HEADINGS: Readonly<globalThis.Record<FondSectionType, string>> = {
  pantry: 'Fond',
  today: 'Today',
  meals: 'Meals',
  train: 'Train',
  account: 'Account & household',
};

function compactNativeProfileRow(h: NativeFondH, state: FondViewState) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;
  const activeName = state.activeProfile?.name ?? 'Household';
  return h.view
    .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap })
    .children(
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

function renderNativeSection(
  h: NativeFondH,
  section: FondSectionType,
  model: FondModelType,
  state: FondViewState,
) {
  if (section === 'today') {
    return BlueprintPanels.nativeTodayPanel(h, model, state);
  }
  if (section === 'meals') {
    return BlueprintPanels.nativeMealsPanel(h, state);
  }
  if (section === 'train') {
    return BlueprintPanels.nativeTrainPanel(h, state);
  }
  if (section === 'account') {
    return NativeAccountPanel.nativeAccountPanel(h, model, state);
  }
  return NativePantryPanel.nativePantryPanel(h, model, state);
}

export const FondScreen = Native.component({
  ...Fond.fondDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...Fond.fondLogic,
    view: (h, model) => {
      const section = h.props.section ?? 'pantry';
      const { loadingSync, maybeRejection, state } = Fond.fondContent(model, h.queries);
      const pad = NativeTokens.nativeMetrics.spacing * 4;
      const gap = NativeTokens.nativeMetrics.spacing * 3;
      const showProfilePill = section === 'today' || section === 'meals' || section === 'train';

      return screen(h, { insetBottom: false }).children(
        h.scroll
          .prop('keyboardShouldPersistTaps', 'handled')
          .style({ flex: 1 })
          .children(
            h.view.style({ padding: pad, gap }).children(
              heading(h).children(SECTION_HEADINGS[section]),
              section !== 'account' &&
                Typography.muted(h).children(
                  section === 'pantry' && model.pantryTab === 'shopping'
                    ? `${state.uncheckedShoppingCount} to buy · ${state.checkedShoppingCount} in cart`
                    : `${state.pantryItems.length} lots · ${state.recipeMatches.length} recipes`,
                ),
              showProfilePill &&
                Array.isReadonlyArrayNonEmpty(state.profiles) &&
                compactNativeProfileRow(h, state),
              section !== 'account' &&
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
              renderNativeSection(h, section, model, state),
            ),
          ),
      );
    },
  })
  .pipe(Component.provide(Fond.fondLayers));
