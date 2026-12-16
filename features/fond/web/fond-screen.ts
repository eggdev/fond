import * as Fond from '@features/fond/model/fond';
import type { FondSectionType } from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as AccountPanel from '@features/fond/web/account-panel';
import * as MealsPanel from '@features/fond/web/meals-panel';
import * as PantryEditorDialog from '@features/fond/web/pantry-editor-dialog';
import * as PantryPanel from '@features/fond/web/pantry-panel';
import * as RecipeDetailSheet from '@features/fond/web/recipe-detail-sheet';
import * as ShoppingEditorDialog from '@features/fond/web/shopping-editor-dialog';
import * as TodayPanel from '@features/fond/web/today-panel';
import * as TrainPanel from '@features/fond/web/train-panel';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import { screen } from '@repo/design-system/ui/web/screen';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Array, Option } from 'effect';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { CircleAlert, Download, RotateCcw, X } from 'lucide';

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
    subtitle: 'Adaptive calorie budget, private vitals, and daily habits.',
  },
  meals: {
    title: 'Meals',
    subtitle: 'Weekly dinner plan and recipes matched to your pantry.',
  },
  train: {
    title: 'Train',
    subtitle: 'Active training week, progressive sets, and rest timer.',
  },
  account: {
    title: 'Account & household',
    subtitle: 'Apple Health sync, theme preferences, and household targets.',
  },
};

function compactProfilePill(h: FondH, state: FondViewState) {
  return h.div
    .attr('role', 'group')
    .attr('aria-label', 'Switch household member')
    .class('flex flex-wrap items-center gap-1.5')
    .children(
      state.profiles.map((profile) => {
        const isActive = profile.id === state.activeProfileId;
        return button(h, {
          accessibleName: `Switch to ${profile.name}`,
          variant: isActive ? 'secondary' : 'ghost',
          size: 'sm',
          onPress: Messages.FondMessage.SelectedProfile({ profileId: profile.id }),
        })
          .attr('aria-pressed', isActive ? 'true' : 'false')
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(
                isActive
                  ? 'inline-flex size-5 items-center justify-center rounded-pill bg-accent text-caption font-medium text-on-accent'
                  : 'inline-flex size-5 items-center justify-center rounded-pill bg-surface-raised text-caption font-medium text-fg-muted',
              )
              .children(profile.initials),
            h.span.children(profile.name),
          );
      }),
    );
}

function seedCard(h: FondH, model: FondModelType) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-wrap items-center justify-between gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title: 'Import your household kitchen data',
        description: 'Load your starter pantry items and household profiles.',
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

function undoBar(h: FondH, undo: NonNullable<FondModelType['undoBanner']>) {
  return h.div
    .attr('role', 'status')
    .class(
      'flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface px-3 py-2',
    )
    .children(
      h.span.class('text-label text-fg').children(undo.label),
      h.div.class('flex items-center gap-1').children(
        button(h, {
          label: 'Undo',
          icon: RotateCcw,
          variant: 'secondary',
          size: 'sm',
          onPress: Messages.FondMessage.ClickedUndo(),
        }),
        iconButton(h, {
          variant: 'ghost',
          size: 'sm',
          ariaLabel: 'Dismiss undo',
          onPress: Messages.FondMessage.DismissedUndo(),
        }).children(uiIcon(h, { icon: X, size: 16 })),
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
    return MealsPanel.mealsPanel(h, model, state, loadingSync || catalogLoading);
  }
  if (section === 'train') {
    return TrainPanel.trainPanel(h, model, state, loadingSync || catalogLoading);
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
                section === 'pantry' &&
                  h.span
                    .class('text-caption text-fg-muted tabular-nums')
                    .children(
                      model.pantryTab === 'shopping'
                        ? `${state.uncheckedShoppingCount} to buy · ${state.checkedShoppingCount} in cart`
                        : `${state.inStockItems.length} in stock · ${state.readyRecipesCount} ready`,
                    ),
              ),
            showProfilePill &&
              h.div
                .class('flex min-h-9 flex-wrap items-center gap-1.5')
                .children(
                  Array.isReadonlyArrayNonEmpty(state.profiles) && compactProfilePill(h, state),
                ),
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
              model.dismissedRejection !== maybeRejection.value.reason &&
              h.div.class('flex items-start justify-between gap-2').children(
                WebAlert.alert(h, {
                  variant: 'destructive',
                  size: 'sm',
                  icon: CircleAlert,
                  title: 'Change could not sync',
                  description: maybeRejection.value.reason,
                  className: 'min-w-0 flex-1',
                }),
                iconButton(h, {
                  variant: 'ghost',
                  size: 'sm',
                  ariaLabel: 'Dismiss sync alert',
                  onPress: Messages.FondMessage.DismissedRejection({
                    reason: maybeRejection.value.reason,
                  }),
                }).children(uiIcon(h, { icon: X, size: 16 })),
              ),
            model.undoBanner !== null && undoBar(h, model.undoBanner),
            renderSectionPanel(h, section, model, state, loadingSync),
            section !== 'account' && !loadingSync && state.isHouseholdEmpty && seedCard(h, model),
            RecipeDetailSheet.webRecipeDetailSheet(h, model, state),
            PantryEditorDialog.pantryEditorDialog(h, model.pantryEditor),
            ShoppingEditorDialog.shoppingEditorDialog(h, model.shoppingEditor),
          ),
        );
    },
  })
  .pipe(Component.provide(Fond.fondLayers));
