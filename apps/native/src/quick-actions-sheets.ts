import * as Helpers from '@features/fond/model/quick-actions-helpers';
import type { RecentMealPreset } from '@features/fond/model/quick-actions-helpers';
import * as Types from '@features/fond/model/quick-actions-types';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import { field } from '@repo/design-system/ui/native/field';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { ixBlurUpImage } from '@repo/design-system/ui/native/ix-blur-up-image';
import * as NativeList from '@repo/design-system/ui/native/list';
import { switchControl } from '@repo/design-system/ui/native/switch';
import { textField } from '@repo/design-system/ui/native/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Array } from 'effect';
import { Camera, CheckCircle2, ChevronLeft, CircleAlert, ImagePlus, Sparkles, X } from 'lucide';

export type QuickActionsHandlers<M> = {
  readonly send: (message: Types.QuickActionsMessageType) => M;
  readonly capturePhoto: (target: 'meal' | 'receipt' | 'chat', source: 'camera' | 'library') => M;
};

const MEAL_SLOTS: ReadonlyArray<readonly [Types.MealSlotType, string]> = [
  ['breakfast', 'Breakfast'],
  ['lunch', 'Lunch'],
  ['dinner', 'Dinner'],
  ['snack', 'Snack'],
];

function sheetHeader<M>(h: ThemedH<M>, title: string, actions: QuickActionsHandlers<M>) {
  const space = NativeTokens.nativeMetrics.spacing;
  const slop = space * 1.5;
  const { theme } = h.reads;
  return h.view
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space * 2,
      paddingHorizontal: space * 3,
      paddingVertical: space * 2,
      borderBottomWidth: NativeTokens.nativeMetrics.hairline,
      borderBottomColor: theme.line,
    })
    .children(
      iconButton(h, {
        variant: 'ghost',
        size: 'sm',
        corners: 'circle',
        ariaLabel: 'Back',
        onPress: actions.send(Types.QuickActionsMessage.OpenedMenu()),
      })
        .prop('hitSlop', { top: slop, bottom: slop, left: slop, right: slop })
        .children(uiIcon(h, { icon: ChevronLeft, size: 18, color: theme.fgMuted })),
      Typography.h4(h).children(title),
      iconButton(h, {
        variant: 'ghost',
        size: 'sm',
        corners: 'circle',
        ariaLabel: 'Close',
        onPress: actions.send(Types.QuickActionsMessage.ClosedSheet()),
      })
        .prop('hitSlop', { top: slop, bottom: slop, left: slop, right: slop })
        .children(uiIcon(h, { icon: X, size: 18, color: theme.fgMuted })),
    );
}

function statusAlerts<M>(
  h: ThemedH<M>,
  errorTitle: string,
  error: string | null,
  successTitle: string,
  success: string | null,
) {
  return h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 2 }).children(
    error !== null &&
      NativeAlert.alert(h, {
        variant: 'destructive',
        size: 'sm',
        icon: CircleAlert,
        title: errorTitle,
        description: error,
      }),
    success !== null &&
      NativeAlert.alert(h, {
        variant: 'default',
        tone: 'accent',
        size: 'sm',
        icon: CheckCircle2,
        title: successTitle,
        description: success,
      }),
  );
}

function photoBar<M>(
  h: ThemedH<M>,
  model: Types.QuickActionsModelType,
  target: 'meal' | 'receipt',
  cameraLabel: string,
  disabled: boolean,
  actions: QuickActionsHandlers<M>,
) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;
  return h.view.style({ gap }).children(
    h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap }).children(
      button(h, {
        label: cameraLabel,
        icon: Camera,
        variant: 'secondary',
        size: 'sm',
        disabled,
        onPress: actions.capturePhoto(target, 'camera'),
      }),
      button(h, {
        label: 'Choose photo',
        icon: ImagePlus,
        variant: 'outline',
        size: 'sm',
        disabled,
        onPress: actions.capturePhoto(target, 'library'),
      }),
    ),
    model.photoPreviewUri !== null &&
      ixBlurUpImage(h, {
        key: `qa-photo-${model.photoLabel ?? target}`,
        src: model.photoPreviewUri,
        alt: model.photoLabel ?? 'Selected photo preview',
        width: NativeTokens.nativeMetrics.spacing * 80,
        height: NativeTokens.nativeMetrics.spacing * 40,
      }),
    model.photoBase64 !== null &&
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap }).children(
        badge(h, {
          label: model.photoLabel ?? 'Photo attached',
          variant: 'success-light',
          size: 'sm',
          dot: true,
        }),
        button(h, {
          label: 'Clear',
          variant: 'ghost',
          size: 'sm',
          disabled,
          onPress: actions.send(Types.QuickActionsMessage.ClearedPhoto()),
        }),
      ),
  );
}

function parsedMealCard<M>(
  h: ThemedH<M>,
  model: Types.QuickActionsModelType,
  parsed: Types.ParsedMealDraft,
  actions: QuickActionsHandlers<M>,
) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;
  const macroInput = (id: string, label: string, key: Types.MealMacroFieldType, value: number) =>
    h.view.style({ flex: 1, minWidth: NativeTokens.nativeMetrics.spacing * 24 }).children(
      field(h, {
        htmlFor: id,
        label,
        children: textField(h, {
          label,
          keyboardType: 'number-pad',
          value: String(value),
          maxLength: 5,
          onUpdate: (next) =>
            actions.send(
              Types.QuickActionsMessage.EditedParsedMealMacro({ field: key, value: next }),
            ),
        }),
      }),
    );

  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap }).children(
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap }).children(
        badge(h, { label: 'Kitchen assistant', variant: 'secondary', size: 'sm' }),
        badge(h, {
          label: `${Math.round(parsed.confidence * 100)}% match`,
          variant: 'outline',
          size: 'sm',
        }),
      ),
      Array.isReadonlyArrayNonEmpty(parsed.items) &&
        Typography.muted(h).children(`Detected: ${parsed.items.join(', ')}`),
      field(h, {
        htmlFor: 'qa-meal-title',
        label: 'Meal title',
        children: textField(h, {
          label: 'Meal title',
          value: parsed.title,
          maxLength: 120,
          onUpdate: (value) =>
            actions.send(Types.QuickActionsMessage.EditedParsedMealTitle({ value })),
        }),
      }),
      h.view
        .style({ flexDirection: 'row', gap })
        .children(
          macroInput('qa-meal-kcal', 'Calories', 'kcal', parsed.kcal),
          macroInput('qa-meal-protein', 'Protein (g)', 'proteinG', parsed.proteinG),
        ),
      h.view
        .style({ flexDirection: 'row', gap })
        .children(
          macroInput('qa-meal-carbs', 'Carbs (g)', 'carbsG', parsed.carbsG),
          macroInput('qa-meal-fat', 'Fat (g)', 'fatG', parsed.fatG),
        ),
      h.view.style({ flexDirection: 'row', justifyContent: 'flex-end', gap }).children(
        button(h, {
          label: 'Reset',
          variant: 'ghost',
          size: 'sm',
          onPress: actions.send(Types.QuickActionsMessage.ResetMealDraft()),
        }),
        button(h, {
          label: 'Save meal',
          variant: 'primary',
          size: 'sm',
          loading: model.mealSaving,
          loadingLabel: 'Saving',
          disabled: model.mealSaving,
          onPress: actions.send(Types.QuickActionsMessage.SubmittedSaveMeal()),
        }),
      ),
    ),
  );
}

/** Track Meal sheet with 1-tap recents, manual entry, photo capture, and editable macro review. */
export function renderTrackMealSheet<M>(
  h: ThemedH<M>,
  model: Types.QuickActionsModelType,
  recentMeals: ReadonlyArray<RecentMealPreset>,
  actions: QuickActionsHandlers<M>,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  const parseVariant: 'primary' | 'secondary' = model.parsedMeal === null ? 'primary' : 'secondary';
  return h.view.style({ flex: 1 }).children(
    sheetHeader(h, 'Track meal', actions),
    h.scroll
      .prop('keyboardDismissMode', 'interactive')
      .prop('keyboardShouldPersistTaps', 'handled')
      .style({ flex: 1 })
      .children(
        h.view.style({ padding: space * 4, gap: space * 3 }).children(
          Array.isReadonlyArrayNonEmpty(recentMeals) &&
            h.view.style({ gap: space * 1.5 }).children(
              Typography.muted(h).children('Log a recent meal'),
              h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 1.5 }).children(
                recentMeals.map((recent) =>
                  button(h, {
                    label: `${recent.title} · ${recent.proteinG}g P`,
                    variant: 'outline',
                    size: 'sm',
                    disabled: model.mealSaving,
                    onPress: actions.send(
                      Types.QuickActionsMessage.LoggedRecentMeal({
                        title: recent.title,
                        mealSlot: model.mealSlot,
                        kcal: recent.kcal,
                        proteinG: recent.proteinG,
                        carbsG: recent.carbsG,
                        fatG: recent.fatG,
                      }),
                    ),
                  }),
                ),
              ),
            ),
          photoBar(h, model, 'meal', 'Take photo', model.mealParsing, actions),
          h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 2 }).children(
            MEAL_SLOTS.map(([slot, label]) =>
              button(h, {
                label,
                variant: model.mealSlot === slot ? 'secondary' : 'outline',
                size: 'sm',
                onPress: actions.send(
                  Types.QuickActionsMessage.SelectedMealSlot({ mealSlot: slot }),
                ),
              }),
            ),
          ),
          field(h, {
            htmlFor: 'qa-meal-note',
            label: 'Meal note',
            optional: true,
            children: textField(h, {
              label: 'Half rice, extra chicken, or describe meal',
              value: model.mealNote,
              maxLength: 300,
              onUpdate: (value) =>
                actions.send(Types.QuickActionsMessage.UpdatedMealNote({ value })),
            }),
          }),
          switchControl(h, {
            label: 'Auto-track photo',
            checked: model.mealAutoSave,
            onToggle: (enabled) =>
              actions.send(Types.QuickActionsMessage.ToggledMealAutoSave({ enabled })),
          }),
          h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 2 }).children(
            button(h, {
              label: 'Enter manually',
              variant: 'outline',
              size: 'sm',
              disabled: model.mealParsing || model.mealSaving,
              onPress: actions.send(Types.QuickActionsMessage.StartedManualMeal()),
            }),
            button(h, {
              label: 'Analyze photo',
              icon: Sparkles,
              variant: parseVariant,
              size: 'sm',
              loading: model.mealParsing,
              loadingLabel: 'Analyzing photo…',
              disabled: model.mealParsing,
              onPress: actions.send(Types.QuickActionsMessage.SubmittedMealParse()),
            }),
          ),
          (model.mealError !== null || model.mealSuccess !== null) &&
            statusAlerts(
              h,
              'Could not estimate meal',
              model.mealError,
              'Meal logged',
              model.mealSuccess,
            ),
          model.parsedMeal !== null && parsedMealCard(h, model, model.parsedMeal, actions),
        ),
      ),
  );
}

/** Add Groceries sheet with receipt/haul photo capture, checklist review, and pantry append. */
export function renderAddGroceriesSheet<M>(
  h: ThemedH<M>,
  model: Types.QuickActionsModelType,
  selectedCount: number,
  actions: QuickActionsHandlers<M>,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  const hasItems = Array.isReadonlyArrayNonEmpty(model.parsedReceiptItems);
  const scanVariant: 'primary' | 'secondary' = hasItems ? 'secondary' : 'primary';
  const addVariant: 'primary' | 'secondary' = selectedCount > 0 ? 'primary' : 'secondary';
  return h.view.style({ flex: 1 }).children(
    sheetHeader(h, 'Add groceries', actions),
    h.scroll
      .prop('keyboardDismissMode', 'interactive')
      .prop('keyboardShouldPersistTaps', 'handled')
      .style({ flex: 1 })
      .children(
        h.view.style({ padding: space * 4, gap: space * 3 }).children(
          photoBar(h, model, 'receipt', 'Snap receipt', model.receiptParsing, actions),
          field(h, {
            htmlFor: 'qa-receipt-note',
            label: 'Grocery list or note',
            optional: true,
            children: textField(h, {
              label: '2 lbs chicken, greek yogurt, eggs',
              value: model.receiptNote,
              maxLength: 500,
              onUpdate: (value) =>
                actions.send(Types.QuickActionsMessage.UpdatedReceiptNote({ value })),
            }),
          }),
          button(h, {
            label: 'Scan groceries',
            icon: Sparkles,
            variant: scanVariant,
            size: 'sm',
            loading: model.receiptParsing,
            loadingLabel: 'Reading receipt',
            disabled: model.receiptParsing,
            onPress: actions.send(Types.QuickActionsMessage.SubmittedReceiptParse()),
          }),
          (model.receiptError !== null || model.receiptSuccess !== null) &&
            statusAlerts(
              h,
              'Could not parse groceries',
              model.receiptError,
              'Pantry updated',
              model.receiptSuccess,
            ),
          hasItems &&
            NativeCard.card(h, { size: 'sm' }).children(
              h.view.style({ gap: space * 2 }).children(
                h.view
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: space * 2,
                  })
                  .children(
                    Typography.h4(h).children(model.receiptStore ?? 'Detected groceries'),
                    badge(h, {
                      label: `${selectedCount} of ${model.parsedReceiptItems.length} selected`,
                      variant: 'secondary',
                      size: 'sm',
                    }),
                  ),
                NativeList.list(h).children(
                  model.parsedReceiptItems.map((item, index) => {
                    const status = Helpers.formatReceiptMatchBadge(item.matchStatus);
                    return NativeList.listItem(h)
                      .key(`qa-receipt-${index}-${item.itemId}`)
                      .children(
                        h.view.style({ flex: 1, gap: space }).children(
                          h.view
                            .style({
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: space * 2,
                            })
                            .children(
                              NativeCheckbox.checkbox(h, {
                                key: `qa-check-${index}-${item.itemId}`,
                                label: item.displayName,
                                checked: item.selected,
                                onToggle: () =>
                                  actions.send(
                                    Types.QuickActionsMessage.ToggledReceiptItem({ index }),
                                  ),
                              }),
                              badge(h, {
                                label: status.label,
                                variant: status.variant,
                                size: 'sm',
                              }),
                            ),
                          h.view
                            .style({
                              flexDirection: 'row',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              gap: space * 1.5,
                            })
                            .children(
                              Typography.muted(h).children(`${item.amount} ${item.unit}`),
                              button(h, {
                                label: item.storage,
                                accessibleName: `Change storage for ${item.displayName}`,
                                variant: 'outline',
                                size: 'sm',
                                onPress: actions.send(
                                  Types.QuickActionsMessage.CycledReceiptStorage({ index }),
                                ),
                              }),
                              button(h, {
                                accessibleName: `Remove ${item.displayName}`,
                                icon: X,
                                variant: 'ghost',
                                size: 'icon-sm',
                                onPress: actions.send(
                                  Types.QuickActionsMessage.RemovedReceiptItem({ index }),
                                ),
                              }),
                            ),
                        ),
                      );
                  }),
                ),
                h.view
                  .style({ flexDirection: 'row', justifyContent: 'flex-end', gap: space * 2 })
                  .children(
                    button(h, {
                      label: 'Reset',
                      variant: 'ghost',
                      size: 'sm',
                      onPress: actions.send(Types.QuickActionsMessage.ResetReceiptDraft()),
                    }),
                    button(h, {
                      label: `Add ${selectedCount} to pantry`,
                      variant: addVariant,
                      size: 'sm',
                      loading: model.receiptSaving,
                      loadingLabel: 'Adding',
                      disabled: model.receiptSaving || selectedCount === 0,
                      onPress: actions.send(Types.QuickActionsMessage.SubmittedSaveReceipt()),
                    }),
                  ),
              ),
            ),
        ),
      ),
  );
}
