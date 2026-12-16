import * as Native from '@effect/ui-native/Native';
import * as Fond from '@features/fond/model/fond';
import type { FondSectionType } from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as NativeAccountPanel from '@features/fond/native/account-panel';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeMealsPanel from '@features/fond/native/meals-panel';
import * as NativePantryEditorModal from '@features/fond/native/pantry-editor-modal';
import * as NativePantryPanel from '@features/fond/native/pantry-panel';
import * as NativeRecipeDetailSheet from '@features/fond/native/recipe-detail-sheet';
import * as NativeShoppingEditorModal from '@features/fond/native/shopping-editor-modal';
import * as NativeTodayPanel from '@features/fond/native/today-panel';
import * as NativeTrainPanel from '@features/fond/native/train-panel';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { screen } from '@repo/design-system/ui/native/screen';
import { text } from '@repo/design-system/ui/native/text';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Array, Option } from 'effect';
import { Component } from 'effect/ui';
import { Check, CircleAlert, RotateCcw, X } from 'lucide';

function compactNativeProfileRow(h: NativeFondH, state: FondViewState) {
  const space = NativeTokens.nativeMetrics.spacing;
  return h.view
    .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space * 1.5 })
    .children(
      state.profiles.map((profile) => {
        const isActive = profile.id === state.activeProfileId;
        return button(h, {
          label: `${profile.initials} · ${profile.name}`,
          accessibleName: `Switch to ${profile.name}`,
          icon: isActive ? Check : undefined,
          variant: isActive ? 'secondary' : 'ghost',
          size: 'sm',
          onPress: Messages.FondMessage.SelectedProfile({ profileId: profile.id }),
        }).prop('accessibilityState', { selected: isActive });
      }),
    );
}

function nativeUndoBanner(h: NativeFondH, undo: NonNullable<FondModelType['undoBanner']>) {
  const space = NativeTokens.nativeMetrics.spacing;
  return NativeCard.card(h, { size: 'sm' }).children(
    h.view
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space * 2,
      })
      .children(
        h.view.style({ flex: 1, minWidth: 0 }).children(text(h).children(undo.label)),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: space }).children(
          button(h, {
            label: 'Undo',
            icon: RotateCcw,
            variant: 'outline',
            size: 'sm',
            onPress: Messages.FondMessage.ClickedUndo(),
          }),
          button(h, {
            accessibleName: 'Dismiss undo',
            icon: X,
            variant: 'ghost',
            size: 'icon-sm',
            onPress: Messages.FondMessage.DismissedUndo(),
          }),
        ),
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
    return NativeTodayPanel.nativeTodayPanel(h, model, state, loading);
  }
  if (section === 'meals') {
    return NativeMealsPanel.nativeMealsPanel(h, model, state, loading);
  }
  if (section === 'train') {
    return NativeTrainPanel.nativeTrainPanel(h, model, state, loading);
  }
  if (section === 'account') {
    return NativeAccountPanel.nativeAccountPanel(h, model, state);
  }
  return NativePantryPanel.nativePantryPanel(h, model, state, loading.loadingSync);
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
              section === 'pantry' &&
                Confirm.mutedTabular(
                  h,
                  model.pantryTab === 'shopping'
                    ? `${state.uncheckedShoppingCount} to buy · ${state.checkedShoppingCount} in cart`
                    : `${state.inStockItems.length} in stock · ${state.readyRecipesCount} ready`,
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
                      'Load your starter pantry items and household profiles.',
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
                model.dismissedRejection !== maybeRejection.value.reason &&
                h.view.style({ gap: smallGap }).children(
                  NativeAlert.alert(h, {
                    variant: 'destructive',
                    size: 'sm',
                    icon: CircleAlert,
                    title: 'Change could not sync',
                    description: maybeRejection.value.reason,
                  }),
                  button(h, {
                    label: 'Dismiss alert',
                    variant: 'ghost',
                    size: 'sm',
                    onPress: Messages.FondMessage.DismissedRejection({
                      reason: maybeRejection.value.reason,
                    }),
                  }),
                ),
              model.undoBanner !== null && nativeUndoBanner(h, model.undoBanner),
              renderNativeSection(h, section, model, state, { loadingSync, catalogLoading }),
            ),
          ),
        NativeRecipeDetailSheet.nativeRecipeDetailSheet(h, model, state),
        NativePantryEditorModal.nativePantryEditorModal(h, model.pantryEditor),
        NativeShoppingEditorModal.nativeShoppingEditorModal(h, model.shoppingEditor),
      );
    },
  })
  .pipe(Component.provide(Fond.fondLayers));
