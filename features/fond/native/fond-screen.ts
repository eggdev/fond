import * as Native from '@effect/ui-native/Native';
import * as Fond from '@features/fond/model/fond';
import type { FondSectionType } from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as NativeAccountPanel from '@features/fond/native/account-panel';
import * as BlueprintPanels from '@features/fond/native/blueprint-panels';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativePantryPanel from '@features/fond/native/pantry-panel';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { screen } from '@repo/design-system/ui/native/screen';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Array, Option } from 'effect';
import { Component } from 'effect/ui';
import { CircleAlert } from 'lucide';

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
  loading: { readonly loadingSync: boolean; readonly catalogLoading: boolean },
) {
  if (section === 'today') {
    return BlueprintPanels.nativeTodayPanel(h, model, state, loading);
  }
  if (section === 'meals') {
    return BlueprintPanels.nativeMealsPanel(h, state, loading);
  }
  if (section === 'train') {
    return BlueprintPanels.nativeTrainPanel(h, state, loading);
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
      const catalogLoading = model.catalogStatus === 'loading';
      const pad = NativeTokens.nativeMetrics.spacing * 4;
      const gap = NativeTokens.nativeMetrics.spacing * 3;
      const smallGap = NativeTokens.nativeMetrics.spacing * 2;
      const showProfilePill = section === 'today' || section === 'meals' || section === 'train';

      return screen(h, { insetBottom: false }).children(
        h.scroll
          .prop('keyboardDismissMode', 'interactive')
          .prop('keyboardShouldPersistTaps', 'handled')
          .style({ flex: 1 })
          .children(
            h.view.style({ padding: pad, gap }).children(
              section !== 'account' &&
                Confirm.mutedTabular(
                  h,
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
                      'Load starter pantry lots and household profiles into local-first sync.',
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
              model.catalogError !== null &&
                NativeCard.card(h, { size: 'sm' }).children(
                  h.view.style({ gap: smallGap }).children(
                    NativeAlert.alert(h, {
                      variant: 'destructive',
                      size: 'sm',
                      icon: CircleAlert,
                      title: 'Could not load catalog',
                      description: model.catalogError,
                    }),
                    button(h, {
                      label: 'Reload catalog',
                      variant: 'secondary',
                      size: 'sm',
                      onPress: Messages.FondMessage.RequestedCatalogReload(),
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
              renderNativeSection(h, section, model, state, { loadingSync, catalogLoading }),
            ),
          ),
      );
    },
  })
  .pipe(Component.provide(Fond.fondLayers));
