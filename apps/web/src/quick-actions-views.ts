import * as Helpers from '@features/fond/model/quick-actions-helpers';
import type { RecentMealPreset } from '@features/fond/model/quick-actions-helpers';
import * as Types from '@features/fond/model/quick-actions-types';
import type { IconOptions } from '@repo/design-system/ui/options';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import { input } from '@repo/design-system/ui/web/input';
import * as WebList from '@repo/design-system/ui/web/list';
import { switchControl } from '@repo/design-system/ui/web/switch';
import { textarea } from '@repo/design-system/ui/web/textarea';
import { Array } from 'effect';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Check, CircleAlert, Sparkles, X } from 'lucide';

type QaH = Html.H<Types.QuickActionsMessageType>;
type QaNode = View.Content<Types.QuickActionsMessageType, never>;

const MEAL_SLOTS: ReadonlyArray<readonly [slot: Types.MealSlotType, label: string]> = [
  ['breakfast', 'Breakfast'],
  ['lunch', 'Lunch'],
  ['dinner', 'Dinner'],
  ['snack', 'Snack'],
];

const MACRO_FIELDS: ReadonlyArray<readonly [field: Types.MealMacroFieldType, label: string]> = [
  ['kcal', 'Calories (kcal)'],
  ['proteinG', 'Protein (g)'],
  ['carbsG', 'Carbs (g)'],
  ['fatG', 'Fat (g)'],
];

function commitActionButton(
  h: QaH,
  opts: {
    readonly label: string;
    readonly icon: IconOptions['icon'];
    readonly primary: boolean;
    readonly disabled?: boolean;
    readonly loading: boolean;
    readonly loadingLabel: string;
    readonly type?: 'button' | 'submit';
    readonly onPress?: Types.QuickActionsMessageType;
  },
) {
  return button(h, {
    label: opts.label,
    icon: opts.icon,
    variant: opts.primary ? 'primary' : 'secondary',
    size: 'sm',
    type: opts.type,
    disabled: opts.disabled,
    loading: opts.loading,
    loadingLabel: opts.loadingLabel,
    onPress: opts.type === 'submit' ? undefined : opts.onPress,
  });
}

function photoUploadSection(
  h: QaH,
  model: Types.QuickActionsModelType,
  busy: boolean,
  photoButton: QaNode,
) {
  return h.div.class('flex flex-col gap-2').children(
    h.div.class('flex flex-wrap items-center gap-2').children(
      photoButton,
      model.photoBase64 !== null &&
        button(h, {
          label: 'Clear',
          icon: X,
          variant: 'ghost',
          size: 'sm',
          disabled: busy,
          onPress: Types.QuickActionsMessage.ClearedPhoto(),
        }),
    ),
    model.photoPreviewUri !== null &&
      h.div.class('flex flex-col gap-1').children(
        h.img
          .attrs({
            src: model.photoPreviewUri,
            alt: model.photoLabel ?? 'Selected photo preview',
          })
          .class('aspect-video max-h-44 w-full rounded-surface border border-line object-cover'),
        model.photoLabel !== null &&
          h.span.class('truncate text-caption text-fg-muted').children(model.photoLabel),
      ),
  );
}

function statusAlerts(
  h: QaH,
  error: string | null,
  errorTitle: string,
  success: string | null,
  successTitle: string,
) {
  return [
    error !== null &&
      WebAlert.alert(h, {
        variant: 'destructive',
        size: 'sm',
        icon: CircleAlert,
        title: errorTitle,
        description: error,
      }),
    success !== null &&
      WebAlert.alert(h, {
        tone: 'accent',
        size: 'sm',
        icon: Check,
        title: successTitle,
        description: success,
      }),
  ];
}

function parsedMealPreviewCard(
  h: QaH,
  model: Types.QuickActionsModelType,
  meal: Types.ParsedMealDraft,
) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.form
      .class('flex flex-col gap-3')
      .on('submit', Types.QuickActionsMessage.SubmittedSaveMeal(), { preventDefault: true })
      .children(
        h.div.class('flex flex-wrap items-center justify-between gap-2').children(
          h.span.class('text-label font-semibold text-fg').children('Estimated meal'),
          badge(h, {
            label: `${Math.round(meal.confidence * 100)}% confidence`,
            variant: 'secondary',
            size: 'sm',
          }),
        ),
        field(h, {
          htmlFor: 'qa-meal-title',
          label: 'Meal title',
          children: input(h)
            .id('qa-meal-title')
            .attr('type', 'text')
            .value(meal.title)
            .on('input', ({ value }) => Types.QuickActionsMessage.EditedParsedMealTitle({ value })),
        }),
        h.div.class('grid grid-cols-2 gap-2.5').children(
          ...MACRO_FIELDS.map(([macroField, macroLabel]) =>
            field(h, {
              htmlFor: `qa-meal-${macroField}`,
              label: macroLabel,
              children: input(h, { size: 'sm', className: 'tabular-nums' })
                .id(`qa-meal-${macroField}`)
                .attrs({ type: 'number', inputmode: 'numeric', min: '0' })
                .value(String(meal[macroField]))
                .on('input', ({ value }) =>
                  Types.QuickActionsMessage.EditedParsedMealMacro({ field: macroField, value }),
                ),
            }),
          ),
        ),
        Array.isReadonlyArrayNonEmpty(meal.items) &&
          h.div
            .class('flex flex-wrap gap-1.5')
            .children(
              ...meal.items.map((item, index) =>
                h.span
                  .key(`meal-item-${index}`)
                  .children(badge(h, { label: item, variant: 'secondary', size: 'sm' })),
              ),
            ),
        meal.notes.trim().length > 0 &&
          h.span.class('text-caption text-fg-muted').children(meal.notes),
        h.div.class('flex items-center justify-end gap-2').children(
          button(h, {
            label: 'Reset',
            variant: 'ghost',
            size: 'sm',
            disabled: model.mealSaving,
            onPress: Types.QuickActionsMessage.ResetMealDraft(),
          }),
          commitActionButton(h, {
            label: 'Save meal',
            icon: Check,
            primary: true,
            type: 'submit',
            loading: model.mealSaving,
            loadingLabel: 'Saving',
          }),
        ),
      ),
  );
}

export function renderTrackMealView(
  h: QaH,
  model: Types.QuickActionsModelType,
  recentMeals: ReadonlyArray<RecentMealPreset>,
  photoButton: QaNode,
) {
  return h.div.class('flex flex-col gap-3.5').children(
    Array.isReadonlyArrayNonEmpty(recentMeals) &&
      h.div.class('flex flex-col gap-1.5').children(
        h.span.class('text-caption font-medium text-fg-muted').children('Log a recent meal'),
        h.div.class('flex flex-wrap gap-1.5').children(
          recentMeals.map((recent) =>
            button(h, {
              label: `${recent.title} · ${recent.proteinG}g P`,
              variant: 'outline',
              size: 'sm',
              disabled: model.mealSaving,
              onPress: Types.QuickActionsMessage.LoggedRecentMeal({
                title: recent.title,
                mealSlot: model.mealSlot,
                kcal: recent.kcal,
                proteinG: recent.proteinG,
                carbsG: recent.carbsG,
                fatG: recent.fatG,
              }),
            }),
          ),
        ),
      ),
    h.form
      .class('flex flex-col gap-3.5')
      .on('submit', Types.QuickActionsMessage.SubmittedMealParse(), { preventDefault: true })
      .children(
        photoUploadSection(h, model, model.mealParsing, photoButton),
        h.div.class('flex flex-wrap gap-1.5').children(
          ...MEAL_SLOTS.map(([slot, slotLabel]) =>
            button(h, {
              label: slotLabel,
              variant: model.mealSlot === slot ? 'secondary' : 'ghost',
              size: 'sm',
              onPress: Types.QuickActionsMessage.SelectedMealSlot({ mealSlot: slot }),
            }).attr('aria-pressed', model.mealSlot === slot ? 'true' : 'false'),
          ),
        ),
        field(h, {
          htmlFor: 'qa-meal-note',
          label: 'Note (optional)',
          children: input(h)
            .id('qa-meal-note')
            .attr('type', 'text')
            .attr('placeholder', 'e.g. grilled chicken bowl with rice and avocado')
            .value(model.mealNote)
            .on('input', ({ value }) => Types.QuickActionsMessage.UpdatedMealNote({ value })),
        }),
        switchControl(h, {
          label: 'Auto-track photo',
          checked: model.mealAutoSave,
          onToggle: (enabled) => Types.QuickActionsMessage.ToggledMealAutoSave({ enabled }),
        }),
        h.div.class('flex flex-wrap items-center justify-end gap-2').children(
          button(h, {
            label: 'Enter manually',
            variant: 'outline',
            size: 'sm',
            disabled: model.mealParsing || model.mealSaving,
            onPress: Types.QuickActionsMessage.StartedManualMeal(),
          }),
          commitActionButton(h, {
            label: 'Analyze photo',
            icon: Sparkles,
            primary: model.parsedMeal === null,
            type: 'submit',
            loading: model.mealParsing,
            loadingLabel: 'Analyzing photo...',
          }),
        ),
      ),
    ...statusAlerts(
      h,
      model.mealError,
      'Could not estimate meal',
      model.mealSuccess,
      'Meal logged',
    ),
    model.parsedMeal !== null && parsedMealPreviewCard(h, model, model.parsedMeal),
  );
}

export function renderAddGroceriesView(
  h: QaH,
  model: Types.QuickActionsModelType,
  selectedCount: number,
  photoButton: QaNode,
) {
  const hasItems = Array.isReadonlyArrayNonEmpty(model.parsedReceiptItems);
  const saveLabel = selectedCount === 1 ? 'Add 1 to pantry' : `Add ${selectedCount} to pantry`;

  return h.div.class('flex flex-col gap-3.5').children(
    h.form
      .class('flex flex-col gap-3.5')
      .on('submit', Types.QuickActionsMessage.SubmittedReceiptParse(), { preventDefault: true })
      .children(
        photoUploadSection(h, model, model.receiptParsing, photoButton),
        field(h, {
          htmlFor: 'qa-receipt-note',
          label: 'Grocery lines or note (optional)',
          children: textarea(h)
            .id('qa-receipt-note')
            .attr('rows', '3')
            .attr('placeholder', 'e.g. 2 lb chicken breast, Greek yogurt, jasmine rice')
            .value(model.receiptNote)
            .on('input', ({ value }) => Types.QuickActionsMessage.UpdatedReceiptNote({ value })),
        }),
        h.div.class('flex justify-end').children(
          commitActionButton(h, {
            label: 'Scan groceries',
            icon: Sparkles,
            primary: !hasItems,
            type: 'submit',
            loading: model.receiptParsing,
            loadingLabel: 'Scanning',
          }),
        ),
      ),
    ...statusAlerts(
      h,
      model.receiptError,
      'Could not scan groceries',
      model.receiptSuccess,
      'Pantry updated',
    ),
    hasItems &&
      WebCard.card(h, { size: 'sm' }).children(
        h.form
          .class('flex flex-col gap-3')
          .on('submit', Types.QuickActionsMessage.SubmittedSaveReceipt(), { preventDefault: true })
          .children(
            h.div
              .class('flex flex-wrap items-center justify-between gap-2')
              .children(
                h.span
                  .class('text-label font-semibold text-fg')
                  .children(model.receiptStore ?? 'Detected groceries'),
                h.span
                  .class('text-caption text-fg-muted tabular-nums')
                  .children(`${selectedCount}/${model.parsedReceiptItems.length} selected`),
              ),
            WebList.list(h).children(
              ...model.parsedReceiptItems.map((item, index) => {
                const matchBadge = Helpers.formatReceiptMatchBadge(item.matchStatus);
                return WebList.listItem(h)
                  .key(`receipt-item-${index}`)
                  .children(
                    h.div
                      .class(
                        'flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 py-2',
                      )
                      .children(
                        WebCheckbox.checkbox(h, {
                          key: `receipt-check-${index}`,
                          label: item.displayName,
                          checked: item.selected,
                          onToggle: () => Types.QuickActionsMessage.ToggledReceiptItem({ index }),
                        }),
                        h.div.class('flex flex-wrap items-center gap-1.5').children(
                          badge(h, {
                            label: matchBadge.label,
                            variant: matchBadge.variant,
                            size: 'sm',
                          }),
                          button(h, {
                            label: item.storage,
                            accessibleName: `Change storage for ${item.displayName}`,
                            variant: 'outline',
                            size: 'sm',
                            onPress: Types.QuickActionsMessage.CycledReceiptStorage({ index }),
                          }),
                          h.span
                            .class('text-caption text-fg-muted tabular-nums')
                            .children(`${item.amount} ${item.unit}`),
                          iconButton(h, {
                            variant: 'ghost',
                            size: 'sm',
                            ariaLabel: `Remove ${item.displayName}`,
                            onPress: Types.QuickActionsMessage.RemovedReceiptItem({ index }),
                          }).children(icon(h, { icon: X, size: 14 })),
                        ),
                      ),
                  );
              }),
            ),
            h.div.class('flex items-center justify-end gap-2').children(
              button(h, {
                label: 'Reset',
                variant: 'ghost',
                size: 'sm',
                disabled: model.receiptSaving,
                onPress: Types.QuickActionsMessage.ResetReceiptDraft(),
              }),
              commitActionButton(h, {
                label: saveLabel,
                icon: Check,
                primary: true,
                type: 'submit',
                disabled: selectedCount === 0,
                loading: model.receiptSaving,
                loadingLabel: 'Adding',
              }),
            ),
          ),
      ),
  );
}
