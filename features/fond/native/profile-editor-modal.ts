import * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType, ProfileEditorDraft } from '@features/fond/model/fond-messages';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { field } from '@repo/design-system/ui/native/field';
import * as NativeSheet from '@repo/design-system/ui/native/sheet';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { BlueprintPhase } from '@repo/fond/contract/fond';
import { CircleAlert } from 'lucide';

const PHASES: ReadonlyArray<readonly [BlueprintPhase, string]> = [
  ['cut', 'Cut'],
  ['recomp', 'Recomp'],
  ['bulk', 'Bulk'],
  ['maintain', 'Maintain'],
];

function profileNumField(
  h: NativeFondH,
  id: string,
  label: string,
  value: string,
  fieldKey: 'trainingKcal' | 'restKcal' | 'protein' | 'carbs' | 'fat' | 'steps',
) {
  return field(h, {
    htmlFor: id,
    label,
    children: textField(h, {
      label,
      keyboardType: 'number-pad',
      value,
      onUpdate: (next) =>
        Messages.FondMessage.UpdatedProfileDraft({ field: fieldKey, value: next }),
    }),
  });
}

export function nativeProfileEditorModal(
  h: NativeFondH,
  model: FondModelType,
  editor: ProfileEditorDraft | null,
  profileCount: number,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  const { programs } = model.catalog;

  return NativeSheet.sheet(h, {
    key: 'native-profile-editor-sheet',
    open: editor !== null,
    onOpenChange: (open) => (open ? undefined : Messages.FondMessage.ClosedProfileEditor()),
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
                    parts.title().children(`Edit ${editor.name}`),
                    parts
                      .description()
                      .children('Customize calories, macros, steps, program, and food avoids.'),
                  ),
                  field(h, {
                    htmlFor: 'native-edit-prof-name',
                    label: 'Display name',
                    children: textField(h, {
                      label: 'Display name',
                      autoCapitalize: 'words',
                      value: editor.name,
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedProfileDraft({ field: 'name', value }),
                    }),
                  }),
                  Typography.muted(h).children('Phase'),
                  h.view
                    .style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 1.5 })
                    .children(
                      PHASES.map(([phase, label]) =>
                        button(h, {
                          label,
                          variant: editor.phase === phase ? 'secondary' : 'outline',
                          size: 'sm',
                          onPress: Messages.FondMessage.UpdatedProfilePhase({ phase }),
                        }),
                      ),
                    ),
                  profileNumField(
                    h,
                    'native-edit-prof-tkcal',
                    'Training kcal',
                    editor.trainingKcal,
                    'trainingKcal',
                  ),
                  profileNumField(
                    h,
                    'native-edit-prof-rkcal',
                    'Rest kcal',
                    editor.restKcal,
                    'restKcal',
                  ),
                  profileNumField(
                    h,
                    'native-edit-prof-steps',
                    'Daily steps',
                    editor.steps,
                    'steps',
                  ),
                  profileNumField(
                    h,
                    'native-edit-prof-p',
                    'Protein (g)',
                    editor.protein,
                    'protein',
                  ),
                  profileNumField(h, 'native-edit-prof-c', 'Carbs (g)', editor.carbs, 'carbs'),
                  profileNumField(h, 'native-edit-prof-f', 'Fat (g)', editor.fat, 'fat'),
                  Typography.muted(h).children('Training program'),
                  h.view
                    .style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 1.5 })
                    .children(
                      programs.map((prog) =>
                        button(h, {
                          label: prog.name,
                          variant: editor.programId === prog.id ? 'secondary' : 'outline',
                          size: 'sm',
                          onPress: Messages.FondMessage.UpdatedProfileDraft({
                            field: 'programId',
                            value: prog.id,
                          }),
                        }),
                      ),
                    ),
                  field(h, {
                    htmlFor: 'native-edit-prof-avoids',
                    label: 'Foods to avoid (comma separated)',
                    children: textField(h, {
                      label: 'e.g. pork, shellfish',
                      value: editor.avoids,
                      returnKeyType: 'done',
                      onSubmit: () => Messages.FondMessage.SavedProfileEditor(),
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedProfileDraft({ field: 'avoids', value }),
                    }),
                  }),
                  editor.error !== null &&
                    NativeAlert.alert(h, {
                      variant: 'destructive',
                      size: 'sm',
                      icon: CircleAlert,
                      title: 'Check profile settings',
                      description: editor.error,
                    }),
                  NativeSheet.sheetFooter(h).children(
                    profileCount > 1 &&
                      Confirm.confirmActionButton(h, {
                        key: `native-confirm-remove-prof-${editor.id}`,
                        label: 'Remove',
                        variant: 'ghost',
                        size: 'sm',
                        title: `Remove ${editor.name}?`,
                        description: 'Past meal logs will remain in your household history.',
                        confirmLabel: 'Remove',
                        onConfirm: Messages.FondMessage.RemovedProfile({ profileId: editor.id }),
                      }),
                    button(h, {
                      label: 'Cancel',
                      variant: 'ghost',
                      size: 'sm',
                      onPress: Messages.FondMessage.ClosedProfileEditor(),
                    }),
                    button(h, {
                      label: 'Save profile',
                      variant: 'primary',
                      size: 'sm',
                      onPress: Messages.FondMessage.SavedProfileEditor(),
                    }),
                  ),
                ),
              ),
        ),
      ),
  });
}
