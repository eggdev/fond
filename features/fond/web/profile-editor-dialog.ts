import * as Messages from '@features/fond/model/fond-messages';
import type {
  FondMessageType,
  FondModelType,
  ProfileEditorDraft,
} from '@features/fond/model/fond-messages';
import * as ConfirmAction from '@features/fond/web/confirm-action';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import * as WebDialog from '@repo/design-system/ui/web/dialog';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import type { BlueprintPhase } from '@repo/fond/contract/fond';
import type { Html } from 'effect/ui/html';
import { CircleAlert } from 'lucide';

type FondH = Html.H<FondMessageType>;

const PHASES: ReadonlyArray<readonly [BlueprintPhase, string]> = [
  ['cut', 'Cut'],
  ['recomp', 'Recomp'],
  ['bulk', 'Bulk'],
  ['maintain', 'Maintain'],
];

function profileNumberField(
  h: FondH,
  id: string,
  label: string,
  value: string,
  fieldKey: 'trainingKcal' | 'restKcal' | 'protein' | 'carbs' | 'fat' | 'steps',
) {
  return field(h, {
    htmlFor: id,
    label,
    children: input(h)
      .id(id)
      .attrs({ type: 'number', min: '0', inputmode: 'numeric' })
      .value(value)
      .on('input', ({ value: next }) =>
        Messages.FondMessage.UpdatedProfileDraft({ field: fieldKey, value: next }),
      ),
  });
}

export function profileEditorDialog(
  h: FondH,
  model: FondModelType,
  editor: ProfileEditorDraft | null,
  profileCount: number,
) {
  const { programs } = model.catalog;
  return WebDialog.dialog(h, {
    key: 'web-profile-editor-dialog',
    size: 'lg',
    open: editor !== null,
    title: editor ? `Edit ${editor.name}` : 'Edit profile',
    description: 'Configure training/rest calorie targets, macros, program, and food avoids.',
    onClose: Messages.FondMessage.ClosedProfileEditor(),
    content:
      editor === null
        ? h.div.class('sr-only').children('')
        : h.form
            .class('flex flex-col gap-3')
            .on('submit', Messages.FondMessage.SavedProfileEditor(), { preventDefault: true })
            .children(
              field(h, {
                htmlFor: 'fond-edit-prof-name',
                label: 'Display name',
                children: input(h)
                  .id('fond-edit-prof-name')
                  .attr('type', 'text')
                  .value(editor.name)
                  .on('input', ({ value }) =>
                    Messages.FondMessage.UpdatedProfileDraft({ field: 'name', value }),
                  ),
              }),
              h.div.class('flex flex-col gap-1.5').children(
                h.span.class('text-caption font-medium text-fg-muted').children('Phase'),
                h.div.class('flex flex-wrap gap-1.5').children(
                  PHASES.map(([phase, label]) =>
                    button(h, {
                      label,
                      variant: editor.phase === phase ? 'secondary' : 'outline',
                      type: 'button',
                      size: 'sm',
                      onPress: Messages.FondMessage.UpdatedProfilePhase({ phase }),
                    }),
                  ),
                ),
              ),
              h.div
                .class('grid grid-cols-2 gap-2 @sm:grid-cols-3')
                .children(
                  profileNumberField(
                    h,
                    'fond-edit-prof-tkcal',
                    'Training kcal',
                    editor.trainingKcal,
                    'trainingKcal',
                  ),
                  profileNumberField(
                    h,
                    'fond-edit-prof-rkcal',
                    'Rest kcal',
                    editor.restKcal,
                    'restKcal',
                  ),
                  profileNumberField(
                    h,
                    'fond-edit-prof-steps',
                    'Daily steps',
                    editor.steps,
                    'steps',
                  ),
                  profileNumberField(
                    h,
                    'fond-edit-prof-p',
                    'Protein (g)',
                    editor.protein,
                    'protein',
                  ),
                  profileNumberField(h, 'fond-edit-prof-c', 'Carbs (g)', editor.carbs, 'carbs'),
                  profileNumberField(h, 'fond-edit-prof-f', 'Fat (g)', editor.fat, 'fat'),
                ),
              h.div.class('flex flex-col gap-1.5').children(
                h.span.class('text-caption font-medium text-fg-muted').children('Training program'),
                h.div.class('flex flex-wrap gap-1.5').children(
                  programs.map((prog) =>
                    button(h, {
                      label: prog.name,
                      variant: editor.programId === prog.id ? 'secondary' : 'outline',
                      type: 'button',
                      size: 'sm',
                      onPress: Messages.FondMessage.UpdatedProfileDraft({
                        field: 'programId',
                        value: prog.id,
                      }),
                    }),
                  ),
                ),
              ),
              field(h, {
                htmlFor: 'fond-edit-prof-avoids',
                label: 'Foods to avoid (comma separated)',
                description: 'Highlighted or hidden when browsing recipes.',
                children: input(h)
                  .id('fond-edit-prof-avoids')
                  .attrs({ type: 'text', placeholder: 'e.g. pork, shellfish, peanuts' })
                  .value(editor.avoids)
                  .on('input', ({ value }) =>
                    Messages.FondMessage.UpdatedProfileDraft({ field: 'avoids', value }),
                  ),
              }),
              editor.error !== null &&
                WebAlert.alert(h, {
                  variant: 'destructive',
                  size: 'sm',
                  icon: CircleAlert,
                  title: 'Check profile settings',
                  description: editor.error,
                }),
              h.div.class('flex flex-wrap items-center justify-between gap-2 pt-2').children(
                profileCount > 1
                  ? ConfirmAction.confirmActionButton(h, {
                      key: `confirm-remove-prof-${editor.id}`,
                      label: 'Remove profile',
                      confirmLabel: 'Remove',
                      accessibleName: `Remove ${editor.name}`,
                      confirmAccessibleName: `Remove ${editor.name}`,
                      onConfirm: Messages.FondMessage.RemovedProfile({ profileId: editor.id }),
                    })
                  : h.span.class('text-caption text-fg-muted').children('Last profile is kept'),
                h.div.class('flex items-center gap-2').children(
                  button(h, {
                    label: 'Cancel',
                    variant: 'ghost',
                    type: 'button',
                    size: 'sm',
                    onPress: Messages.FondMessage.ClosedProfileEditor(),
                  }),
                  button(h, {
                    label: 'Save profile',
                    variant: 'primary',
                    type: 'submit',
                    size: 'sm',
                  }),
                ),
              ),
            ),
    footer: h.span.class('sr-only').children('Profile editor'),
  });
}
