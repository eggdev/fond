import * as Messages from '@features/fond/model/fond-messages';
import type { MealEditorDraft } from '@features/fond/model/fond-messages';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { field } from '@repo/design-system/ui/native/field';
import * as NativeSheet from '@repo/design-system/ui/native/sheet';
import { textField } from '@repo/design-system/ui/native/text-field';
import type { MealSlot } from '@repo/fond/contract/fond';
import { CircleAlert } from 'lucide';

const MEAL_SLOTS: ReadonlyArray<readonly [MealSlot, string]> = [
  ['breakfast', 'Breakfast'],
  ['lunch', 'Lunch'],
  ['dinner', 'Dinner'],
  ['snack', 'Snack'],
];

export function nativeTodayMealModal(h: NativeFondH, editor: MealEditorDraft | null) {
  const space = NativeTokens.nativeMetrics.spacing;

  return NativeSheet.sheet(h, {
    key: 'native-edit-meal-sheet',
    open: editor !== null,
    onOpenChange: (open) => (open ? undefined : Messages.FondMessage.ClosedEditMeal()),
    view: (parts) =>
      h.view.children(
        parts.content({ side: 'bottom' })?.children(
          editor !== null &&
            h.scroll
              .prop('keyboardDismissMode', 'interactive')
              .prop('keyboardShouldPersistTaps', 'handled')
              .children(
                h.view.style({ gap: space * 3, padding: space * 4 }).children(
                  NativeSheet.sheetHeader(h).children(
                    parts.title().children('Edit logged meal'),
                    parts.description().children('Adjust meal slot, title, or macro estimates.'),
                  ),
                  h.view
                    .style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 1.5 })
                    .children(
                      MEAL_SLOTS.map(([slot, label]) =>
                        button(h, {
                          label,
                          variant: editor.slot === slot ? 'secondary' : 'outline',
                          size: 'sm',
                          onPress: Messages.FondMessage.UpdatedMealSlot({ slot }),
                        }),
                      ),
                    ),
                  field(h, {
                    htmlFor: 'native-edit-meal-title',
                    label: 'Meal title',
                    children: textField(h, {
                      label: 'Meal title',
                      value: editor.title,
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedMealDraft({ field: 'title', value }),
                    }),
                  }),
                  field(h, {
                    htmlFor: 'native-edit-meal-kcal',
                    label: 'Calories',
                    children: textField(h, {
                      label: 'Calories',
                      keyboardType: 'number-pad',
                      value: editor.kcal,
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedMealDraft({ field: 'kcal', value }),
                    }),
                  }),
                  field(h, {
                    htmlFor: 'native-edit-meal-protein',
                    label: 'Protein (g)',
                    children: textField(h, {
                      label: 'Protein (g)',
                      keyboardType: 'number-pad',
                      value: editor.protein,
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedMealDraft({ field: 'protein', value }),
                    }),
                  }),
                  field(h, {
                    htmlFor: 'native-edit-meal-carbs',
                    label: 'Carbs (g)',
                    children: textField(h, {
                      label: 'Carbs (g)',
                      keyboardType: 'number-pad',
                      value: editor.carbs,
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedMealDraft({ field: 'carbs', value }),
                    }),
                  }),
                  field(h, {
                    htmlFor: 'native-edit-meal-fat',
                    label: 'Fat (g)',
                    children: textField(h, {
                      label: 'Fat (g)',
                      keyboardType: 'number-pad',
                      value: editor.fat,
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedMealDraft({ field: 'fat', value }),
                    }),
                  }),
                  field(h, {
                    htmlFor: 'native-edit-meal-notes',
                    label: 'Notes',
                    children: textField(h, {
                      label: 'Notes',
                      value: editor.notes,
                      returnKeyType: 'done',
                      onSubmit: () => Messages.FondMessage.SavedEditMeal(),
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedMealDraft({ field: 'notes', value }),
                    }),
                  }),
                  editor.error !== null &&
                    NativeAlert.alert(h, {
                      variant: 'destructive',
                      size: 'sm',
                      icon: CircleAlert,
                      title: 'Check meal fields',
                      description: editor.error,
                    }),
                  NativeSheet.sheetFooter(h).children(
                    button(h, {
                      label: 'Cancel',
                      variant: 'ghost',
                      size: 'sm',
                      onPress: Messages.FondMessage.ClosedEditMeal(),
                    }),
                    button(h, {
                      label: 'Save meal',
                      variant: 'primary',
                      size: 'sm',
                      onPress: Messages.FondMessage.SavedEditMeal(),
                    }),
                  ),
                ),
              ),
        ),
      ),
  });
}
