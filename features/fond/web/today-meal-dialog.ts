import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, MealEditorDraft } from '@features/fond/model/fond-messages';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import * as WebDialog from '@repo/design-system/ui/web/dialog';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import type { MealSlot } from '@repo/fond/contract/fond';
import type { Html } from 'effect/ui/html';
import { CircleAlert } from 'lucide';

type FondH = Html.H<FondMessageType>;

const MEAL_SLOTS: ReadonlyArray<readonly [MealSlot, string]> = [
  ['breakfast', 'Breakfast'],
  ['lunch', 'Lunch'],
  ['dinner', 'Dinner'],
  ['snack', 'Snack'],
];

export function todayMealDialog(h: FondH, editor: MealEditorDraft | null) {
  return WebDialog.dialog(h, {
    key: 'web-edit-meal-dialog',
    open: editor !== null,
    title: 'Edit logged meal',
    description: 'Adjust meal slot, title, or macro estimates.',
    onClose: Messages.FondMessage.ClosedEditMeal(),
    content:
      editor === null
        ? h.div.class('sr-only').children('')
        : h.form
            .class('flex flex-col gap-3')
            .on('submit', Messages.FondMessage.SavedEditMeal(), { preventDefault: true })
            .children(
              h.div.class('flex flex-wrap gap-1.5').children(
                MEAL_SLOTS.map(([slot, label]) =>
                  button(h, {
                    label,
                    variant: editor.slot === slot ? 'secondary' : 'outline',
                    type: 'button',
                    size: 'sm',
                    onPress: Messages.FondMessage.UpdatedMealSlot({ slot }),
                  }),
                ),
              ),
              field(h, {
                htmlFor: 'fond-edit-meal-title',
                label: 'Meal title',
                children: input(h)
                  .id('fond-edit-meal-title')
                  .attr('type', 'text')
                  .value(editor.title)
                  .on('input', ({ value }) =>
                    Messages.FondMessage.UpdatedMealDraft({ field: 'title', value }),
                  ),
              }),
              h.div.class('grid grid-cols-2 gap-2 @sm:grid-cols-4').children(
                field(h, {
                  htmlFor: 'fond-edit-meal-kcal',
                  label: 'Calories',
                  children: input(h)
                    .id('fond-edit-meal-kcal')
                    .attrs({ type: 'number', min: '0', inputmode: 'numeric' })
                    .value(editor.kcal)
                    .on('input', ({ value }) =>
                      Messages.FondMessage.UpdatedMealDraft({ field: 'kcal', value }),
                    ),
                }),
                field(h, {
                  htmlFor: 'fond-edit-meal-p',
                  label: 'Protein (g)',
                  children: input(h)
                    .id('fond-edit-meal-p')
                    .attrs({ type: 'number', min: '0', inputmode: 'numeric' })
                    .value(editor.protein)
                    .on('input', ({ value }) =>
                      Messages.FondMessage.UpdatedMealDraft({ field: 'protein', value }),
                    ),
                }),
                field(h, {
                  htmlFor: 'fond-edit-meal-c',
                  label: 'Carbs (g)',
                  children: input(h)
                    .id('fond-edit-meal-c')
                    .attrs({ type: 'number', min: '0', inputmode: 'numeric' })
                    .value(editor.carbs)
                    .on('input', ({ value }) =>
                      Messages.FondMessage.UpdatedMealDraft({ field: 'carbs', value }),
                    ),
                }),
                field(h, {
                  htmlFor: 'fond-edit-meal-f',
                  label: 'Fat (g)',
                  children: input(h)
                    .id('fond-edit-meal-f')
                    .attrs({ type: 'number', min: '0', inputmode: 'numeric' })
                    .value(editor.fat)
                    .on('input', ({ value }) =>
                      Messages.FondMessage.UpdatedMealDraft({ field: 'fat', value }),
                    ),
                }),
              ),
              field(h, {
                htmlFor: 'fond-edit-meal-notes',
                label: 'Notes',
                children: input(h)
                  .id('fond-edit-meal-notes')
                  .attr('type', 'text')
                  .value(editor.notes)
                  .on('input', ({ value }) =>
                    Messages.FondMessage.UpdatedMealDraft({ field: 'notes', value }),
                  ),
              }),
              editor.error !== null &&
                WebAlert.alert(h, {
                  variant: 'destructive',
                  size: 'sm',
                  icon: CircleAlert,
                  title: 'Check meal fields',
                  description: editor.error,
                }),
              h.div.class('flex justify-end gap-2 pt-2').children(
                button(h, {
                  label: 'Cancel',
                  variant: 'ghost',
                  type: 'button',
                  size: 'sm',
                  onPress: Messages.FondMessage.ClosedEditMeal(),
                }),
                button(h, {
                  label: 'Save meal',
                  variant: 'primary',
                  type: 'submit',
                  size: 'sm',
                }),
              ),
            ),
    footer: h.span.class('sr-only').children('Meal dialog'),
  });
}
